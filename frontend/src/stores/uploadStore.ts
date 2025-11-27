import { create } from 'zustand';
import { s3DirectUploadService } from '../services/s3DirectUploadService';
import type { UploadResult, UploadProgress, ValidationResult } from '../types';

// 上传状态接口
interface UploadState {
  file: File | null;
  s3Path: string | null;
  previewUrl: string | null;
  progress: number;
  isUploading: boolean;
  error: string | null;
  uploadResult: UploadResult | null;
  
  // 操作方法
  setFile: (file: File) => void;
  uploadFile: () => Promise<UploadResult>;
  retryUpload: () => Promise<UploadResult>;
  clearUpload: () => void;
  clearError: () => void;
  setProgress: (progress: number) => void;
  setUploadResult: (result: UploadResult) => void;
  validateCurrentFile: () => ValidationResult;
  
  // 工具方法
  hasFileToUpload: () => boolean;
  hasUploadedFile: () => boolean;
  getCredentialsStatus: () => any;
}

/**
 * 文件上传状态管理Store - 使用STS临时凭证直接上传到S3
 */
export const useUploadStore = create<UploadState>((set, get) => ({
  // 初始状态
  file: null,
  s3Path: null,
  previewUrl: null,
  progress: 0,
  isUploading: false,
  error: null,
  uploadResult: null,

  // 设置文件
  setFile: (file: File) => {
    // 简单的客户端验证
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB

    if (!allowedTypes.includes(file.type)) {
      set({
        file: null,
        error: '不支持的文件类型。请选择 JPG、PNG、GIF 或 WebP 格式的图片。',
        previewUrl: null,
        s3Path: null,
        progress: 0,
        uploadResult: null,
      });
      return;
    }

    if (file.size > maxSize) {
      set({
        file: null,
        error: '文件大小超过限制。请选择小于 5MB 的图片。',
        previewUrl: null,
        s3Path: null,
        progress: 0,
        uploadResult: null,
      });
      return;
    }

    // 创建本地预览URL
    const localPreviewUrl = URL.createObjectURL(file);

    set({
      file,
      error: null,
      previewUrl: localPreviewUrl,
      progress: 0,
      s3Path: null,
      uploadResult: null,
    });
  },

  // 上传文件到S3 - 使用STS临时凭证
  uploadFile: async (): Promise<UploadResult> => {
    const { file } = get();
    
    if (!file) {
      throw new Error('没有选择文件');
    }

    set({ isUploading: true, error: null, progress: 0 });

    try {
      console.log('🚀 开始上传文件:', file.name);

      // 使用新的S3直接上传服务
      const result = await s3DirectUploadService.uploadFile(file, {
        objectPrefix: 'ad-images/',
        onProgress: (progress: UploadProgress) => {
          set({ progress: progress.percentage });
        },
      });

      // 上传成功，更新状态
      set({
        s3Path: result.s3Path,
        previewUrl: result.cloudFrontUrl,
        progress: 100,
        isUploading: false,
        error: null,
        uploadResult: result,
      });

      console.log('✅ 文件上传成功!', result);
      return result;
    } catch (error: any) {
      const errorMessage = error?.message || '文件上传失败';

      set({
        isUploading: false,
        error: errorMessage,
        progress: 0,
        uploadResult: null,
      });

      console.error('❌ Upload failed:', error);
      throw error;
    }
  },

  // 重试上传
  retryUpload: async (): Promise<UploadResult> => {
    const { file } = get();
    
    if (!file) {
      throw new Error('没有文件可以重试上传');
    }

    // 清除缓存的凭证，强制获取新凭证
    s3DirectUploadService.clearCredentials();
    
    // 先尝试默认方式，如果失败则尝试 SDK 方式
    try {
      return await get().uploadFile();
    } catch (error) {
      console.log('🔄 默认上传方式失败，尝试 SDK 方式...');
      
      set({ isUploading: true, error: null, progress: 0 });
      
      try {
        const result = await s3DirectUploadService.uploadFileWithSDK(file, {
          objectPrefix: 'ad-images/',
          onProgress: (progress: UploadProgress) => {
            set({ progress: progress.percentage });
          },
        });

        // 上传成功，更新状态
        set({
          s3Path: result.s3Path,
          previewUrl: result.cloudFrontUrl,
          progress: 100,
          isUploading: false,
          error: null,
          uploadResult: result,
        });

        console.log('✅ 文件上传成功 (SDK 方式)!', result);
        return result;
      } catch (sdkError) {
        set({
          isUploading: false,
          error: `上传失败: ${(sdkError as Error).message}`,
          progress: 0,
          uploadResult: null,
        });
        throw sdkError;
      }
    }
  },

  // 清除上传状态
  clearUpload: () => {
    const { previewUrl } = get();
    
    // 释放本地预览URL内存
    if (previewUrl && previewUrl.startsWith('blob:')) {
      URL.revokeObjectURL(previewUrl);
    }

    set({
      file: null,
      s3Path: null,
      previewUrl: null,
      progress: 0,
      isUploading: false,
      error: null,
      uploadResult: null,
    });
  },

  // 清除错误
  clearError: () => {
    set({ error: null });
  },

  // 设置上传进度
  setProgress: (progress: number) => {
    set({ progress });
  },

  // 设置上传结果
  setUploadResult: (result: UploadResult) => {
    set({
      uploadResult: result,
      s3Path: result.s3Path,
      previewUrl: result.cloudFrontUrl,
    });
  },

  // 验证当前文件
  validateCurrentFile: (): ValidationResult => {
    const { file } = get();
    
    if (!file) {
      return {
        isValid: false,
        errors: { file: '没有选择文件' },
      };
    }

    // 简单的客户端验证
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp'];
    const maxSize = 5 * 1024 * 1024; // 5MB
    const errors: string[] = [];

    if (!allowedTypes.includes(file.type)) {
      errors.push('不支持的文件类型');
    }

    if (file.size > maxSize) {
      errors.push('文件大小超过限制');
    }

    if (file.size === 0) {
      errors.push('文件不能为空');
    }

    return {
      isValid: errors.length === 0,
      errors: errors.length > 0 ? { file: errors.join('; ') } : {},
    };
  },

  // 工具方法
  hasFileToUpload: () => {
    const { file } = get();
    return file !== null;
  },

  hasUploadedFile: () => {
    const { s3Path } = get();
    return s3Path !== null;
  },

  getCredentialsStatus: () => {
    return s3DirectUploadService.getCredentialsStatus();
  },
}));

export default useUploadStore;