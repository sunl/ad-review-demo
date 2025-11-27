import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { stsService } from './stsService';
import type { S3UploadTokenResponse, S3UploadPolicy } from './stsService';
import type { UploadResult, UploadProgress, ValidationResult } from '../types';

/**
 * S3直接上传服务 - 使用STS临时凭证直接上传到S3
 */
export class S3DirectUploadService {
  private currentCredentials: S3UploadTokenResponse | null = null;
  private uploadPolicy: S3UploadPolicy | null = null;

  /**
   * 获取或刷新上传策略
   */
  async getUploadPolicy(): Promise<S3UploadPolicy> {
    if (!this.uploadPolicy) {
      this.uploadPolicy = await stsService.getUploadPolicy();
    }
    return this.uploadPolicy;
  }

  /**
   * 获取或刷新STS临时凭证
   */
  async getCredentials(options: {
    objectPrefix?: string;
    durationSeconds?: number;
    forceRefresh?: boolean;
  } = {}): Promise<S3UploadTokenResponse> {
    const { objectPrefix = 'ad-images/', durationSeconds = 3600, forceRefresh = false } = options;

    // 检查是否需要刷新凭证
    if (
      !this.currentCredentials ||
      forceRefresh ||
      stsService.isCredentialsExpired(this.currentCredentials.expires_at)
    ) {
      console.log('🔄 刷新STS临时凭证...');
      this.currentCredentials = await stsService.getUploadToken({
        object_prefix: objectPrefix,
        duration_seconds: durationSeconds,
      });
    }

    return this.currentCredentials;
  }

  /**
   * 验证文件
   */
  async validateFile(file: File): Promise<ValidationResult> {
    const policy = await this.getUploadPolicy();
    const errors: string[] = [];

    // 检查文件大小
    if (file.size > policy.max_file_size) {
      errors.push(`文件大小不能超过 ${this.formatFileSize(policy.max_file_size)}`);
    }

    if (file.size === 0) {
      errors.push('文件不能为空');
    }

    // 检查文件类型
    if (!policy.allowed_file_types.includes(file.type)) {
      errors.push(`不支持的文件类型: ${file.type}。支持的类型: ${policy.allowed_file_types.join(', ')}`);
    }

    // 检查文件扩展名
    const extension = this.getFileExtension(file.name);
    if (!policy.allowed_extensions.includes(extension)) {
      errors.push(`不支持的文件扩展名: ${extension}。支持的扩展名: ${policy.allowed_extensions.join(', ')}`);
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
   * 直接上传文件到S3 - 使用STS临时凭证
   */
  async uploadFile(
    file: File,
    options: {
      objectPrefix?: string;
      onProgress?: (progress: UploadProgress) => void;
      customFileName?: string;
    } = {}
  ): Promise<UploadResult> {
    const { objectPrefix = 'ad-images/', onProgress, customFileName } = options;

    // 验证文件
    const validation = await this.validateFile(file);
    if (!validation.isValid) {
      throw new Error(Object.values(validation.errors).join('; '));
    }

    try {
      // 获取STS临时凭证
      const credentials = await this.getCredentials({ objectPrefix });

      // 创建S3客户端，使用后端返回的 upload_url 作为终端节点
      // 如果配置了 S3 传输加速，upload_url 将是加速终端节点
      const s3Client = new S3Client({
        region: credentials.region,
        endpoint: credentials.upload_url, // 使用后端返回的终端节点（可能是加速终端节点）
        credentials: {
          accessKeyId: credentials.credentials.access_key_id,
          secretAccessKey: credentials.credentials.secret_access_key,
          sessionToken: credentials.credentials.session_token,
        },
      });

      // 生成用户隔离的文件路径，保持原文件名
      const s3Key = customFileName 
        ? `${credentials.object_prefix}${customFileName}`
        : this.generateUserFilePath(file, credentials.object_prefix);

      // 检查是否使用了 S3 传输加速终端节点
      const isAccelerateEndpoint = credentials.upload_url.includes('s3-accelerate');
      
      console.log('📤 开始上传到S3...', {
        bucket: credentials.bucket_name,
        key: s3Key,
        size: this.formatFileSize(file.size),
        type: file.type,
        endpoint: credentials.upload_url,
        accelerated: isAccelerateEndpoint ? '🚀 使用传输加速' : '📡 使用标准终端节点',
      });

      // 模拟上传进度
      if (onProgress) {
        this.simulateUploadProgress(file.size, onProgress);
      }

      // 将 File 转换为 ArrayBuffer 以避免 readableStream 问题
      const fileBuffer = await file.arrayBuffer();

      // 创建上传命令 - 移除 Metadata 避免中文字符问题
      const uploadCommand = new PutObjectCommand({
        Bucket: credentials.bucket_name,
        Key: s3Key,
        Body: new Uint8Array(fileBuffer),
        ContentType: file.type,
        // 移除 Metadata 以避免 Headers 中的非 ASCII 字符问题
        // 文件名信息已经包含在 S3 Key 中
      });

      // 执行上传
      const result = await s3Client.send(uploadCommand);

      // 生成S3路径和CloudFront访问URL
      const s3Path = `s3://${credentials.bucket_name}/${s3Key}`;
      const cloudFrontUrl = this.generateCloudFrontUrl(s3Key);

      const uploadResult: UploadResult = {
        s3Path,
        cloudFrontUrl,
        size: file.size,
        contentType: file.type,
      };

      console.log('✅ 文件上传成功!', {
        s3Path,
        cloudFrontUrl,
        etag: result.ETag,
        size: this.formatFileSize(file.size),
        endpoint: credentials.upload_url,
        accelerated: isAccelerateEndpoint ? '🚀 已使用传输加速' : '📡 已使用标准终端节点',
      });

      return uploadResult;
    } catch (error) {
      console.error('❌ S3上传失败:', error);
      
      if (error instanceof Error) {
        // 处理特定的AWS错误
        if (error.message.includes('ExpiredToken')) {
          this.currentCredentials = null;
          throw new Error('上传凭证已过期，请重试');
        }
        
        if (error.message.includes('AccessDenied')) {
          throw new Error('没有上传权限，请联系管理员');
        }
        
        if (error.message.includes('NoSuchBucket')) {
          throw new Error('存储桶不存在，请检查配置');
        }
        
        throw new Error(`上传失败: ${error.message}`);
      }
      
      throw new Error('上传失败，请重试');
    }
  }

  /**
   * 备用上传方法 - 使用 AWS SDK 但转换为 ArrayBuffer
   */
  async uploadFileWithSDK(
    file: File,
    options: {
      objectPrefix?: string;
      onProgress?: (progress: UploadProgress) => void;
      customFileName?: string;
    } = {}
  ): Promise<UploadResult> {
    const { objectPrefix = 'ad-images/', onProgress, customFileName } = options;

    // 验证文件
    const validation = await this.validateFile(file);
    if (!validation.isValid) {
      throw new Error(Object.values(validation.errors).join('; '));
    }

    try {
      // 获取STS临时凭证
      const credentials = await this.getCredentials({ objectPrefix });

      // 创建S3客户端，使用后端返回的 upload_url 作为终端节点
      // 如果配置了 S3 传输加速，upload_url 将是加速终端节点
      const s3Client = new S3Client({
        region: credentials.region,
        endpoint: credentials.upload_url, // 使用后端返回的终端节点（可能是加速终端节点）
        credentials: {
          accessKeyId: credentials.credentials.access_key_id,
          secretAccessKey: credentials.credentials.secret_access_key,
          sessionToken: credentials.credentials.session_token,
        },
      });

      // 生成用户隔离的文件路径，保持原文件名
      const s3Key = customFileName 
        ? `${credentials.object_prefix}${customFileName}`
        : this.generateUserFilePath(file, credentials.object_prefix);

      // 检查是否使用了 S3 传输加速终端节点
      const isAccelerateEndpoint = credentials.upload_url.includes('s3-accelerate');
      
      console.log('📤 开始上传到S3 (SDK方式)...', {
        bucket: credentials.bucket_name,
        key: s3Key,
        size: this.formatFileSize(file.size),
        type: file.type,
        endpoint: credentials.upload_url,
        accelerated: isAccelerateEndpoint ? '🚀 使用传输加速' : '📡 使用标准终端节点',
      });

      // 模拟上传进度
      if (onProgress) {
        this.simulateUploadProgress(file.size, onProgress);
      }

      // 将 File 转换为 ArrayBuffer 以避免 readableStream 问题
      const fileBuffer = await file.arrayBuffer();

      // 创建上传命令 - 移除 Metadata 避免中文字符问题
      const uploadCommand = new PutObjectCommand({
        Bucket: credentials.bucket_name,
        Key: s3Key,
        Body: new Uint8Array(fileBuffer),
        ContentType: file.type,
        // 移除 Metadata 以避免 Headers 中的非 ASCII 字符问题
        // 文件名信息已经包含在 S3 Key 中
      });

      // 执行上传
      const result = await s3Client.send(uploadCommand);

      // 生成S3路径和CloudFront访问URL
      const s3Path = `s3://${credentials.bucket_name}/${s3Key}`;
      const cloudFrontUrl = this.generateCloudFrontUrl(s3Key);

      const uploadResult: UploadResult = {
        s3Path,
        cloudFrontUrl,
        size: file.size,
        contentType: file.type,
      };

      console.log('✅ 文件上传成功 (SDK方式)!', {
        s3Path,
        cloudFrontUrl,
        etag: result.ETag,
        size: this.formatFileSize(file.size),
        endpoint: credentials.upload_url,
        accelerated: isAccelerateEndpoint ? '🚀 已使用传输加速' : '📡 已使用标准终端节点',
      });

      return uploadResult;
    } catch (error) {
      console.error('❌ S3上传失败 (SDK方式):', error);
      throw error;
    }
  }

  /**
   * 批量上传文件
   */
  async uploadMultipleFiles(
    files: File[],
    options: {
      objectPrefix?: string;
      onProgress?: (fileIndex: number, progress: UploadProgress) => void;
      onFileComplete?: (fileIndex: number, result: UploadResult) => void;
      onFileError?: (fileIndex: number, error: Error) => void;
      continueOnError?: boolean;
    } = {}
  ): Promise<UploadResult[]> {
    const {
      objectPrefix = 'ad-images/',
      onProgress,
      onFileComplete,
      onFileError,
      continueOnError = false,
    } = options;

    const results: UploadResult[] = [];
    const errors: Error[] = [];

    for (let i = 0; i < files.length; i++) {
      try {
        const result = await this.uploadFile(files[i], {
          objectPrefix,
          onProgress: (progress) => onProgress?.(i, progress),
        });

        results.push(result);
        onFileComplete?.(i, result);
      } catch (error) {
        const uploadError = error as Error;
        errors.push(uploadError);
        onFileError?.(i, uploadError);

        if (!continueOnError) {
          throw uploadError;
        }
      }
    }

    if (errors.length > 0 && !continueOnError) {
      throw new Error(`批量上传失败: ${errors.map(e => e.message).join('; ')}`);
    }

    return results;
  }

  /**
   * 获取当前凭证状态
   */
  getCredentialsStatus(): {
    hasCredentials: boolean;
    isExpired: boolean;
    remainingTime: number;
    expiresAt: string | null;
  } {
    if (!this.currentCredentials) {
      return {
        hasCredentials: false,
        isExpired: true,
        remainingTime: 0,
        expiresAt: null,
      };
    }

    const isExpired = stsService.isCredentialsExpired(this.currentCredentials.expires_at);
    const remainingTime = stsService.getCredentialsRemainingTime(this.currentCredentials.expires_at);

    return {
      hasCredentials: true,
      isExpired,
      remainingTime,
      expiresAt: this.currentCredentials.expires_at,
    };
  }

  /**
   * 清除缓存的凭证
   */
  clearCredentials(): void {
    this.currentCredentials = null;
    this.uploadPolicy = null;
  }

  // 私有方法

  /**
   * 生成用户隔离的文件路径 - 保持原文件名
   */
  private generateUserFilePath(file: File, objectPrefix: string): string {
    // 清理 objectPrefix，移除后端可能添加的 UUID 目录
    const cleanPrefix = this.cleanObjectPrefix(objectPrefix);
    return `${cleanPrefix}${file.name}`;
  }

  /**
   * 清理对象前缀，移除 UUID 目录
   */
  private cleanObjectPrefix(objectPrefix: string): string {
    const parts = objectPrefix.split('/').filter(part => part);
    
    // 过滤掉 UUID 格式的目录
    const cleanParts = parts.filter(part => {
      const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(part);
      return !isUUID;
    });
    
    // 确保以 / 结尾
    return cleanParts.join('/') + '/';
  }

  /**
   * 生成图片访问 URL
   */
  private generateCloudFrontUrl(s3Key: string): string {
    const imageDomain = import.meta.env.VITE_AWS_IMAGE_DOMAIN;
    
    if (!imageDomain) {
      throw new Error('VITE_AWS_IMAGE_DOMAIN 未配置，无法生成访问 URL');
    }
    
    // 生成图片访问 URL
    // 格式: https://image.wxrsun.top/ad-images/username/filename.ext
    return `https://${imageDomain}/${s3Key}`;
  }

  /**
   * 获取当前用户信息
   */
  private getCurrentUser(): { username: string } | null {
    try {
      // 从 localStorage 获取用户信息
      const userStr = localStorage.getItem('ad_review_user');
      if (userStr) {
        const user = JSON.parse(userStr);
        // 优先使用 username，如果没有则使用 user_id 的一部分
        if (user.username) {
          return { username: user.username };
        }
      }
      
      // 如果没有用户信息，尝试从 token 解析
      const token = localStorage.getItem('ad_review_access_token');
      if (token) {
        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          
          // 优先使用 username 字段
          if (payload.username) {
            return { username: payload.username };
          }
          
          // 如果 sub 是 UUID，尝试从其他字段获取用户名
          if (payload.sub) {
            // 检查是否是 UUID 格式
            const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.sub);
            
            if (!isUUID) {
              // 如果不是 UUID，直接使用
              return { username: payload.sub };
            } else {
              // 如果是 UUID，尝试从 email 提取用户名或使用 UUID 的前8位
              if (payload.email) {
                const emailUsername = payload.email.split('@')[0];
                return { username: emailUsername };
              }
              
              // 最后使用 UUID 的前8位作为用户名
              return { username: payload.sub.substring(0, 8) };
            }
          }
        } catch {
          // JWT 解析失败，使用默认值
        }
      }
      
      return null;
    } catch {
      return null;
    }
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
}

// 创建并导出S3直接上传服务实例
export const s3DirectUploadService = new S3DirectUploadService();
export default s3DirectUploadService;