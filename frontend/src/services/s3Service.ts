import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import type { 
  UploadResult, 
  UploadProgress, 
  ValidationResult, 
  S3Service as IS3Service,
  UploadError 
} from '../types';
import { AWS_CONFIG, UPLOAD_CONFIG } from '../utils/constants';

/**
 * AWS S3上传服务实现
 * 处理文件上传到S3私有存储桶，生成CloudFront URL，文件验证等
 */
export class S3Service implements IS3Service {
  private s3Client: S3Client;
  private bucket: string;
  private cloudFrontDomain: string;

  constructor() {
    // 初始化S3客户端
    this.s3Client = new S3Client({
      region: AWS_CONFIG.REGION,
      credentials: {
        accessKeyId: AWS_CONFIG.ACCESS_KEY_ID,
        secretAccessKey: AWS_CONFIG.SECRET_ACCESS_KEY,
      },
    });

    this.bucket = AWS_CONFIG.S3_BUCKET;
    this.cloudFrontDomain = AWS_CONFIG.CLOUDFRONT_DOMAIN;
  }

  /**
   * 上传图片到S3
   */
  async uploadImage(
    file: File, 
    onProgress?: (progress: UploadProgress) => void
  ): Promise<UploadResult> {
    // 验证文件
    const validation = this.validateFile(file);
    if (!validation.isValid) {
      throw new UploadError(
        validation.errors.join('; '),
        'INVALID_TYPE',
        file
      );
    }

    try {
      // 生成唯一的文件名
      const fileName = this.generateFileName(file);
      const key = `uploads/${fileName}`;

      // 准备上传参数 - 移除 Metadata 避免中文字符问题
      const uploadParams = {
        Bucket: this.bucket,
        Key: key,
        Body: file,
        ContentType: file.type,
        // 移除 Metadata 以避免 Headers 中的非 ASCII 字符问题
        // 文件名信息已经包含在 S3 Key 中
      };

      // 模拟上传进度（AWS SDK v3不直接支持进度回调）
      if (onProgress) {
        this.simulateUploadProgress(file.size, onProgress);
      }

      // 执行上传
      const command = new PutObjectCommand(uploadParams);
      await this.s3Client.send(command);

      // 生成S3路径和CloudFront URL
      const s3Path = `s3://${this.bucket}/${key}`;
      const cloudFrontUrl = this.generatePreviewUrl(s3Path);

      const result: UploadResult = {
        s3Path,
        cloudFrontUrl,
        size: file.size,
        contentType: file.type,
      };

      console.log('File uploaded successfully:', result);
      return result;

    } catch (error) {
      console.error('Upload failed:', error);
      throw new UploadError(
        `上传失败: ${error instanceof Error ? error.message : '未知错误'}`,
        'UPLOAD_FAILED',
        file
      );
    }
  }

  /**
   * 生成CloudFront预览URL
   */
  generatePreviewUrl(s3Path: string): string {
    // 从S3路径提取key
    const key = this.extractKeyFromS3Path(s3Path);
    
    // 生成CloudFront URL
    const cloudFrontUrl = `https://${this.cloudFrontDomain}/${key}`;
    
    return cloudFrontUrl;
  }

  /**
   * 删除S3中的图片
   */
  async deleteImage(s3Path: string): Promise<void> {
    try {
      const key = this.extractKeyFromS3Path(s3Path);
      
      const deleteParams = {
        Bucket: this.bucket,
        Key: key,
      };

      const command = new DeleteObjectCommand(deleteParams);
      await this.s3Client.send(command);

      console.log('File deleted successfully:', s3Path);
    } catch (error) {
      console.error('Delete failed:', error);
      throw new Error(`删除文件失败: ${error instanceof Error ? error.message : '未知错误'}`);
    }
  }

  /**
   * 验证文件
   */
  validateFile(file: File): ValidationResult {
    const errors: string[] = [];

    // 检查文件大小
    if (file.size > UPLOAD_CONFIG.MAX_SIZE) {
      errors.push(`文件大小不能超过 ${this.formatFileSize(UPLOAD_CONFIG.MAX_SIZE)}`);
    }

    if (file.size < UPLOAD_CONFIG.MIN_SIZE) {
      errors.push(`文件大小不能小于 ${this.formatFileSize(UPLOAD_CONFIG.MIN_SIZE)}`);
    }

    // 检查文件类型
    if (!UPLOAD_CONFIG.ALLOWED_TYPES.includes(file.type)) {
      errors.push(`不支持的文件类型: ${file.type}。支持的类型: ${UPLOAD_CONFIG.ALLOWED_TYPES.join(', ')}`);
    }

    // 检查文件扩展名
    const extension = this.getFileExtension(file.name);
    if (!UPLOAD_CONFIG.ALLOWED_EXTENSIONS.includes(extension)) {
      errors.push(`不支持的文件扩展名: ${extension}。支持的扩展名: ${UPLOAD_CONFIG.ALLOWED_EXTENSIONS.join(', ')}`);
    }

    // 检查文件名
    if (!this.isValidFileName(file.name)) {
      errors.push('文件名包含非法字符');
    }

    return {
      isValid: errors.length === 0,
      errors: errors.length > 0 ? { file: errors.join('; ') } : {},
    };
  }

  /**
   * 批量上传文件
   */
  async uploadMultipleImages(
    files: File[],
    onProgress?: (fileIndex: number, progress: UploadProgress) => void,
    onFileComplete?: (fileIndex: number, result: UploadResult) => void,
    onFileError?: (fileIndex: number, error: UploadError) => void
  ): Promise<UploadResult[]> {
    const results: UploadResult[] = [];
    
    for (let i = 0; i < files.length; i++) {
      try {
        const result = await this.uploadImage(files[i], (progress) => {
          onProgress?.(i, progress);
        });
        
        results.push(result);
        onFileComplete?.(i, result);
      } catch (error) {
        const uploadError = error as UploadError;
        onFileError?.(i, uploadError);
        throw uploadError; // 如果需要继续上传其他文件，可以注释这行
      }
    }

    return results;
  }

  /**
   * 压缩图片（可选功能）
   */
  async compressImage(file: File, quality: number = UPLOAD_CONFIG.QUALITY): Promise<File> {
    return new Promise((resolve, reject) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        // 计算压缩后的尺寸
        const { width, height } = this.calculateCompressedSize(
          img.width,
          img.height,
          UPLOAD_CONFIG.MAX_WIDTH,
          UPLOAD_CONFIG.MAX_HEIGHT
        );

        canvas.width = width;
        canvas.height = height;

        // 绘制压缩后的图片
        ctx?.drawImage(img, 0, 0, width, height);

        // 转换为Blob
        canvas.toBlob(
          (blob) => {
            if (blob) {
              const compressedFile = new File([blob], file.name, {
                type: file.type,
                lastModified: Date.now(),
              });
              resolve(compressedFile);
            } else {
              reject(new Error('图片压缩失败'));
            }
          },
          file.type,
          quality
        );
      };

      img.onerror = () => reject(new Error('图片加载失败'));
      img.src = URL.createObjectURL(file);
    });
  }

  /**
   * 获取上传进度（用于大文件分块上传）
   */
  async uploadWithChunks(
    file: File,
    onProgress?: (progress: UploadProgress) => void
  ): Promise<UploadResult> {
    // 如果文件小于分块大小，直接上传
    if (file.size <= UPLOAD_CONFIG.CHUNK_SIZE) {
      return this.uploadImage(file, onProgress);
    }

    // TODO: 实现分块上传逻辑
    // 这里可以实现S3的多部分上传功能
    throw new Error('大文件分块上传功能待实现');
  }

  // 私有方法

  /**
   * 生成唯一文件名
   */
  private generateFileName(file: File): string {
    const timestamp = Date.now();
    const randomString = Math.random().toString(36).substring(2, 15);
    const extension = this.getFileExtension(file.name);
    
    return `${timestamp}_${randomString}${extension}`;
  }

  /**
   * 获取文件扩展名
   */
  private getFileExtension(fileName: string): string {
    const lastDotIndex = fileName.lastIndexOf('.');
    return lastDotIndex !== -1 ? fileName.substring(lastDotIndex).toLowerCase() : '';
  }

  /**
   * 验证文件名是否合法
   */
  private isValidFileName(fileName: string): boolean {
    // 检查是否包含非法字符
    const illegalChars = /[<>:"/\\|?*\x00-\x1f]/;
    return !illegalChars.test(fileName) && fileName.length > 0 && fileName.length <= 255;
  }

  /**
   * 从S3路径提取key
   */
  private extractKeyFromS3Path(s3Path: string): string {
    // s3://bucket-name/path/to/file.jpg -> path/to/file.jpg
    const match = s3Path.match(/^s3:\/\/[^\/]+\/(.+)$/);
    if (!match) {
      throw new Error(`Invalid S3 path format: ${s3Path}`);
    }
    return match[1];
  }

  /**
   * 格式化文件大小
   */
  private formatFileSize(bytes: number): string {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(1)} ${units[unitIndex]}`;
  }

  /**
   * 计算压缩后的尺寸
   */
  private calculateCompressedSize(
    originalWidth: number,
    originalHeight: number,
    maxWidth: number,
    maxHeight: number
  ): { width: number; height: number } {
    let { width, height } = { width: originalWidth, height: originalHeight };

    // 如果图片尺寸超过最大限制，按比例缩放
    if (width > maxWidth || height > maxHeight) {
      const widthRatio = maxWidth / width;
      const heightRatio = maxHeight / height;
      const ratio = Math.min(widthRatio, heightRatio);

      width = Math.round(width * ratio);
      height = Math.round(height * ratio);
    }

    return { width, height };
  }

  /**
   * 模拟上传进度
   */
  private simulateUploadProgress(
    fileSize: number,
    onProgress: (progress: UploadProgress) => void
  ): void {
    let loaded = 0;
    const total = fileSize;
    const interval = 100; // 100ms间隔

    const timer = setInterval(() => {
      loaded += Math.min(fileSize / 20, total - loaded); // 每次增加5%或剩余部分
      const percentage = Math.round((loaded / total) * 100);

      onProgress({
        loaded,
        total,
        percentage,
      });

      if (loaded >= total) {
        clearInterval(timer);
      }
    }, interval);
  }

  /**
   * 检查S3连接状态
   */
  async checkConnection(): Promise<boolean> {
    try {
      // 尝试列出存储桶（不需要实际权限，只是测试连接）
      await this.s3Client.send(new PutObjectCommand({
        Bucket: this.bucket,
        Key: 'connection-test',
        Body: 'test',
      }));
      
      // 立即删除测试文件
      await this.s3Client.send(new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: 'connection-test',
      }));

      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取文件信息（不下载文件内容）
   */
  async getFileInfo(s3Path: string): Promise<{
    size: number;
    lastModified: Date;
    contentType: string;
  } | null> {
    try {
      const key = this.extractKeyFromS3Path(s3Path);
      
      // 使用HeadObject获取文件元数据
      const { HeadObjectCommand } = await import('@aws-sdk/client-s3');
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });

      const response = await this.s3Client.send(command);

      return {
        size: response.ContentLength || 0,
        lastModified: response.LastModified || new Date(),
        contentType: response.ContentType || 'application/octet-stream',
      };
    } catch {
      return null;
    }
  }
}

/**
 * 自定义上传错误类
 */
class UploadError extends Error implements UploadError {
  public code: 'FILE_TOO_LARGE' | 'INVALID_TYPE' | 'UPLOAD_FAILED' | 'NETWORK_ERROR';
  public file?: File;
  public progress?: number;

  constructor(
    message: string,
    code: 'FILE_TOO_LARGE' | 'INVALID_TYPE' | 'UPLOAD_FAILED' | 'NETWORK_ERROR',
    file?: File,
    progress?: number
  ) {
    super(message);
    this.name = 'UploadError';
    this.code = code;
    this.file = file;
    this.progress = progress;
  }
}

// 创建并导出S3服务实例
export const s3Service = new S3Service();
export default s3Service;