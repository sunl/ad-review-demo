import { useCallback } from 'react';
import { useNotification } from '../components/Feedback/NotificationProvider';
import { errorService } from '../services/errorService';
import { networkErrorHandler } from '../utils/networkErrorHandler';
import { ErrorType } from '../types';
import type { AppError } from '../types';

/**
 * 错误处理Hook
 * 提供统一的错误处理接口和重试机制
 */
export const useErrorHandler = () => {
  const notification = useNotification();

  /**
   * 处理通用错误
   */
  const handleError = useCallback((error: unknown, context?: string): AppError => {
    const appError = errorService.handleError(error, context);
    
    // 根据错误类型选择合适的通知方式
    switch (appError.type) {
      case ErrorType.NETWORK_ERROR:
        notification.showNetworkError(appError);
        break;
      case ErrorType.AUTHENTICATION_ERROR:
        notification.showAppError(appError);
        // 认证错误时自动跳转到登录页
        setTimeout(() => {
          window.location.href = '/login';
        }, 2000);
        break;
      case ErrorType.VALIDATION_ERROR:
      case ErrorType.UPLOAD_ERROR:
      case ErrorType.PERMISSION_ERROR:
        // 对于这些错误类型，显示详细的恢复选项
        notification.showDetailedError(appError, { showAllActions: true });
        break;
      default:
        notification.showAppError(appError);
    }

    return appError;
  }, [notification]);

  /**
   * 处理API错误
   */
  const handleApiError = useCallback((error: unknown, context?: string): AppError => {
    const appError = handleError(error, context);
    
    // API错误的特殊处理
    if (appError.statusCode === 503) {
      // 服务不可用时显示特殊提示
      notification.showError({
        message: '服务暂时不可用',
        description: '服务器正在维护中，请稍后重试',
        action: {
          label: '重试',
          onClick: () => window.location.reload()
        }
      });
    }

    return appError;
  }, [handleError, notification]);

  /**
   * 处理上传错误
   */
  const handleUploadError = useCallback((error: unknown, context?: string): AppError => {
    const appError = errorService.handleError(error, context);
    
    // 上传错误的特殊处理
    if (appError.type === ErrorType.UPLOAD_ERROR) {
      notification.showError({
        message: '文件上传失败',
        description: errorService.getUserFriendlyMessage(appError),
      });
    } else {
      notification.showAppError(appError);
    }

    return appError;
  }, [notification]);

  /**
   * 处理网络错误
   */
  const handleNetworkError = useCallback((error: unknown, context?: string): AppError => {
    const appError = errorService.handleError(error, context);
    notification.showNetworkError(appError);
    return appError;
  }, [notification]);

  /**
   * 带重试的错误处理
   */
  const handleErrorWithRetry = useCallback((
    error: unknown,
    retryFn: () => void,
    context?: string
  ): AppError => {
    const appError = errorService.handleError(error, context);
    notification.showRetryableError(appError, retryFn);
    return appError;
  }, [notification]);

  /**
   * 异步操作错误处理包装器
   */
  const withErrorHandling = useCallback(<T>(
    asyncFn: () => Promise<T>,
    options: {
      context?: string;
      onError?: (error: AppError) => void;
      showNotification?: boolean;
    } = {}
  ) => {
    return async (): Promise<T | null> => {
      try {
        return await asyncFn();
      } catch (error) {
        const appError = handleError(error, options.context);
        
        if (options.onError) {
          options.onError(appError);
        }
        
        return null;
      }
    };
  }, [handleError]);

  /**
   * 带重试的异步操作包装器
   */
  const withRetry = useCallback(<T>(
    asyncFn: () => Promise<T>,
    options: {
      maxAttempts?: number;
      context?: string;
      onError?: (error: AppError, attempt: number) => void;
      onSuccess?: (result: T, attempt: number) => void;
    } = {}
  ) => {
    const { maxAttempts = 3, context, onError, onSuccess } = options;
    
    return async (): Promise<T | null> => {
      const errorKey = `retry_${context || 'operation'}_${Date.now()}`;
      
      try {
        const result = await errorService.retryOperation(asyncFn, errorKey, maxAttempts);
        
        if (onSuccess) {
          const attempts = errorService['retryAttempts'].get(errorKey) || 0;
          onSuccess(result, attempts + 1);
        }
        
        return result;
      } catch (error) {
        const appError = error as AppError;
        
        if (onError) {
          const attempts = errorService['retryAttempts'].get(errorKey) || 0;
          onError(appError, attempts + 1);
        }
        
        notification.showAppError(appError);
        return null;
      }
    };
  }, [notification]);

  /**
   * 网络感知的异步操作包装器
   */
  const withNetworkHandling = useCallback(<T>(
    asyncFn: () => Promise<T>,
    options: {
      retryOnReconnect?: boolean;
      maxRetries?: number;
      fallback?: () => T | Promise<T>;
      context?: string;
    } = {}
  ) => {
    return async (): Promise<T | null> => {
      try {
        return await networkErrorHandler.handleNetworkError(asyncFn, options);
      } catch (error) {
        const appError = handleNetworkError(error, options.context);
        return null;
      }
    };
  }, [handleNetworkError]);

  /**
   * 表单提交错误处理
   */
  const handleFormError = useCallback((error: unknown, fieldName?: string): AppError => {
    const appError = errorService.handleError(error, `Form submission: ${fieldName || 'unknown'}`);
    
    if (appError.type === ErrorType.VALIDATION_ERROR) {
      notification.showError({
        message: '表单验证失败',
        description: appError.message,
      });
    } else {
      notification.showAppError(appError);
    }

    return appError;
  }, [notification]);

  /**
   * 获取错误统计信息
   */
  const getErrorStats = useCallback(() => {
    return errorService.getErrorStats();
  }, []);

  /**
   * 清除错误队列
   */
  const clearErrors = useCallback(() => {
    errorService.clearErrorQueue();
  }, []);

  /**
   * 检查网络状态
   */
  const checkNetworkStatus = useCallback(async (): Promise<boolean> => {
    return networkErrorHandler.checkNetworkStatus();
  }, []);

  /**
   * 获取网络质量信息
   */
  const getNetworkQuality = useCallback(() => {
    return networkErrorHandler.getNetworkQuality();
  }, []);

  /**
   * 显示详细错误信息
   */
  const showDetailedError = useCallback((error: unknown, options?: {
    showAllActions?: boolean;
    autoHide?: boolean;
    context?: string;
  }): AppError => {
    const appError = errorService.handleError(error, options?.context);
    notification.showDetailedError(appError, options);
    return appError;
  }, [notification]);

  /**
   * 批量错误处理
   */
  const handleMultipleErrors = useCallback((errors: unknown[], context?: string): AppError[] => {
    const appErrors = errors.map(error => errorService.handleError(error, context));
    
    if (appErrors.length === 1) {
      notification.showAppError(appErrors[0]);
    } else {
      // 显示汇总错误信息
      notification.showError({
        message: `发生了 ${appErrors.length} 个错误`,
        description: '点击查看详情',
        action: {
          label: '查看详情',
          onClick: () => {
            // 可以打开一个模态框显示所有错误
            console.log('Multiple errors:', appErrors);
          }
        }
      });
    }
    
    return appErrors;
  }, [notification]);

  /**
   * 错误恢复助手
   */
  const recoverFromError = useCallback(async (error: AppError): Promise<boolean> => {
    try {
      const recovered = await errorService.autoRecover(error);
      
      if (recovered) {
        notification.showSuccess({
          message: '问题已自动解决',
          description: '系统已恢复正常运行'
        });
        return true;
      }
      
      return false;
    } catch (recoveryError) {
      handleError(recoveryError, 'Error recovery failed');
      return false;
    }
  }, [notification, handleError]);

  /**
   * 获取错误历史
   */
  const getErrorHistory = useCallback(() => {
    return errorService.getErrorQueue();
  }, []);

  /**
   * 导出错误报告
   */
  const exportErrorReport = useCallback(() => {
    const errors = errorService.getErrorQueue();
    const stats = errorService.getErrorStats();
    
    const report = {
      timestamp: new Date().toISOString(),
      errors: errors.slice(-20), // 最近20个错误
      statistics: stats,
      userAgent: navigator.userAgent,
      url: window.location.href,
    };
    
    // 创建下载链接
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `error-report-${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    
    notification.showSuccess({
      message: '错误报告已导出',
      description: '报告文件已下载到本地'
    });
  }, [notification]);

  return {
    // 基础错误处理
    handleError,
    handleApiError,
    handleUploadError,
    handleNetworkError,
    handleErrorWithRetry,
    handleFormError,
    showDetailedError,
    handleMultipleErrors,
    
    // 高级包装器
    withErrorHandling,
    withRetry,
    withNetworkHandling,
    
    // 错误恢复
    recoverFromError,
    
    // 工具方法
    getErrorStats,
    getErrorHistory,
    clearErrors,
    checkNetworkStatus,
    getNetworkQuality,
    exportErrorReport,
  };
};

export default useErrorHandler;