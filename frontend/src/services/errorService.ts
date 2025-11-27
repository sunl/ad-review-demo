import { ErrorType } from '../types';
import type { AppError, ApiError } from '../types';
import { ERROR_MESSAGES, HTTP_STATUS_MESSAGES } from '../utils/constants';
import { parseErrorMessage, createAppError, isApiError } from '../utils/helpers';

/**
 * 错误处理服务
 * 提供统一的错误处理、分类、重试和报告功能
 */
class ErrorService {
  private errorQueue: AppError[] = [];
  private maxQueueSize = 100;
  private retryAttempts = new Map<string, number>();
  private maxRetryAttempts = 3;
  private retryDelay = 1000; // milliseconds

  /**
   * 处理和分类错误
   */
  public handleError(error: unknown, context?: string): AppError {
    const appError = this.classifyError(error, context);
    this.logError(appError);
    this.addToQueue(appError);
    return appError;
  }

  /**
   * 分类错误类型
   */
  private classifyError(error: unknown, context?: string): AppError {
    // 网络错误
    if (this.isNetworkError(error)) {
      return createAppError(
        ErrorType.NETWORK_ERROR,
        ERROR_MESSAGES.NETWORK_ERROR,
        { originalError: error, context }
      );
    }

    // API错误
    if (isApiError(error)) {
      return this.handleApiError(error, context);
    }

    // 认证错误
    if (this.isAuthError(error)) {
      return createAppError(
        ErrorType.AUTHENTICATION_ERROR,
        ERROR_MESSAGES.AUTHENTICATION_ERROR,
        { originalError: error, context }
      );
    }

    // 文件上传错误
    if (this.isUploadError(error)) {
      return createAppError(
        ErrorType.UPLOAD_ERROR,
        this.getUploadErrorMessage(error),
        { originalError: error, context }
      );
    }

    // 验证错误
    if (this.isValidationError(error)) {
      return createAppError(
        ErrorType.VALIDATION_ERROR,
        this.getValidationErrorMessage(error),
        { originalError: error, context }
      );
    }

    // 超时错误
    if (this.isTimeoutError(error)) {
      return createAppError(
        ErrorType.TIMEOUT_ERROR,
        '请求超时，请检查网络连接',
        { originalError: error, context }
      );
    }

    // 权限错误
    if (this.isPermissionError(error)) {
      return createAppError(
        ErrorType.PERMISSION_ERROR,
        ERROR_MESSAGES.PERMISSION_DENIED,
        { originalError: error, context }
      );
    }

    // 默认未知错误
    return createAppError(
      ErrorType.UNKNOWN_ERROR,
      parseErrorMessage(error) || ERROR_MESSAGES.UNKNOWN_ERROR,
      { originalError: error, context }
    );
  }

  /**
   * 处理API错误
   */
  private handleApiError(error: ApiError, context?: string): AppError {
    const status = error.status;
    let errorType: ErrorType;
    let message: string;

    switch (status) {
      case 400:
        errorType = ErrorType.VALIDATION_ERROR;
        message = error.message || ERROR_MESSAGES.VALIDATION_ERROR;
        break;
      case 401:
        errorType = ErrorType.AUTHENTICATION_ERROR;
        message = ERROR_MESSAGES.AUTHENTICATION_ERROR;
        break;
      case 403:
        errorType = ErrorType.PERMISSION_ERROR;
        message = ERROR_MESSAGES.PERMISSION_DENIED;
        break;
      case 404:
        errorType = ErrorType.API_ERROR;
        message = '请求的资源不存在';
        break;
      case 408:
        errorType = ErrorType.TIMEOUT_ERROR;
        message = '请求超时，请重试';
        break;
      case 422:
        errorType = ErrorType.VALIDATION_ERROR;
        message = this.formatValidationError(error.details);
        break;
      case 429:
        errorType = ErrorType.API_ERROR;
        message = '请求过于频繁，请稍后重试';
        break;
      case 500:
      case 502:
      case 503:
      case 504:
        errorType = ErrorType.API_ERROR;
        message = HTTP_STATUS_MESSAGES[status] || ERROR_MESSAGES.API_ERROR;
        break;
      default:
        errorType = ErrorType.API_ERROR;
        message = error.message || ERROR_MESSAGES.API_ERROR;
    }

    return {
      type: errorType,
      message,
      details: error.details,
      timestamp: new Date(),
      code: error.code,
      statusCode: status,
      retryable: this.isRetryableError(status),
    };
  }

  /**
   * 检查是否为网络错误
   */
  private isNetworkError(error: unknown): boolean {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      return (
        err.code === 'NETWORK_ERROR' ||
        err.code === 'ERR_NETWORK' ||
        err.message?.includes('Network Error') ||
        err.message?.includes('fetch') ||
        (typeof navigator !== 'undefined' && !navigator.onLine)
      );
    }
    return false;
  }

  /**
   * 检查是否为认证错误
   */
  private isAuthError(error: unknown): boolean {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      return (
        err.status === 401 ||
        err.code === 'UNAUTHORIZED' ||
        err.message?.includes('unauthorized') ||
        err.message?.includes('token')
      );
    }
    return false;
  }

  /**
   * 检查是否为上传错误
   */
  private isUploadError(error: unknown): boolean {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      return (
        err.code === 'FILE_TOO_LARGE' ||
        err.code === 'INVALID_TYPE' ||
        err.code === 'UPLOAD_FAILED' ||
        err.message?.includes('upload') ||
        err.message?.includes('file')
      );
    }
    return false;
  }

  /**
   * 检查是否为验证错误
   */
  private isValidationError(error: unknown): boolean {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      return (
        err.status === 400 ||
        err.status === 422 ||
        err.code === 'VALIDATION_ERROR' ||
        Array.isArray(err.details?.detail) ||
        err.message?.includes('validation')
      );
    }
    return false;
  }

  /**
   * 检查是否为超时错误
   */
  private isTimeoutError(error: unknown): boolean {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      return (
        err.code === 'TIMEOUT' ||
        err.code === 'ECONNABORTED' ||
        err.message?.includes('timeout') ||
        err.status === 408
      );
    }
    return false;
  }

  /**
   * 检查是否为权限错误
   */
  private isPermissionError(error: unknown): boolean {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      return (
        err.status === 403 ||
        err.code === 'FORBIDDEN' ||
        err.message?.includes('permission') ||
        err.message?.includes('forbidden')
      );
    }
    return false;
  }

  /**
   * 获取上传错误消息
   */
  private getUploadErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      switch (err.code) {
        case 'FILE_TOO_LARGE':
          return ERROR_MESSAGES.FILE_TOO_LARGE;
        case 'INVALID_TYPE':
          return ERROR_MESSAGES.FILE_TYPE_NOT_SUPPORTED;
        default:
          return ERROR_MESSAGES.UPLOAD_ERROR;
      }
    }
    return ERROR_MESSAGES.UPLOAD_ERROR;
  }

  /**
   * 获取验证错误消息
   */
  private getValidationErrorMessage(error: unknown): string {
    if (typeof error === 'object' && error !== null) {
      const err = error as any;
      if (err.details?.detail && Array.isArray(err.details.detail)) {
        return this.formatValidationError(err.details);
      }
    }
    return ERROR_MESSAGES.VALIDATION_ERROR;
  }

  /**
   * 格式化验证错误
   */
  private formatValidationError(details: any): string {
    if (details?.detail && Array.isArray(details.detail)) {
      const errors = details.detail.map((err: any) => {
        const field = err.loc?.join('.') || '字段';
        const message = err.msg || err.message || '格式不正确';
        return `${field}: ${message}`;
      });
      return errors.join('; ');
    }
    return ERROR_MESSAGES.VALIDATION_ERROR;
  }

  /**
   * 检查错误是否可重试
   */
  private isRetryableError(status?: number): boolean {
    if (!status) return false;
    
    // 网络错误、超时、服务器错误可重试
    return (
      status === 408 || // Request Timeout
      status === 429 || // Too Many Requests
      status === 500 || // Internal Server Error
      status === 502 || // Bad Gateway
      status === 503 || // Service Unavailable
      status === 504    // Gateway Timeout
    );
  }

  /**
   * 重试操作
   */
  public async retryOperation<T>(
    operation: () => Promise<T>,
    errorKey: string,
    maxAttempts?: number
  ): Promise<T> {
    const attempts = maxAttempts || this.maxRetryAttempts;
    const currentAttempts = this.retryAttempts.get(errorKey) || 0;

    try {
      const result = await operation();
      // 成功后清除重试计数
      this.retryAttempts.delete(errorKey);
      return result;
    } catch (error) {
      const appError = this.handleError(error, `Retry attempt ${currentAttempts + 1}`);
      
      if (currentAttempts < attempts && appError.retryable) {
        this.retryAttempts.set(errorKey, currentAttempts + 1);
        
        // 指数退避延迟
        const delay = this.retryDelay * Math.pow(2, currentAttempts);
        await this.sleep(delay);
        
        return this.retryOperation(operation, errorKey, maxAttempts);
      } else {
        // 达到最大重试次数或不可重试
        this.retryAttempts.delete(errorKey);
        throw appError;
      }
    }
  }

  /**
   * 获取用户友好的错误消息
   */
  public getUserFriendlyMessage(error: AppError): string {
    // 根据错误类型返回用户友好的消息
    switch (error.type) {
      case ErrorType.NETWORK_ERROR:
        return '网络连接失败，请检查网络设置后重试';
      case ErrorType.AUTHENTICATION_ERROR:
        return '登录已过期，请重新登录';
      case ErrorType.VALIDATION_ERROR:
        return error.message || '输入信息有误，请检查后重试';
      case ErrorType.UPLOAD_ERROR:
        return error.message || '文件上传失败，请重试';
      case ErrorType.API_ERROR:
        if (error.statusCode === 503) {
          return '服务暂时不可用，请稍后重试';
        }
        return error.message || '服务器错误，请稍后重试';
      case ErrorType.PERMISSION_ERROR:
        return '权限不足，请联系管理员';
      case ErrorType.TIMEOUT_ERROR:
        return '请求超时，请检查网络连接后重试';
      default:
        return error.message || '操作失败，请重试';
    }
  }

  /**
   * 记录错误
   */
  private logError(error: AppError): void {
    const logData = {
      type: error.type,
      message: error.message,
      timestamp: error.timestamp,
      details: error.details,
      userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
      url: typeof window !== 'undefined' ? window.location.href : 'unknown',
    };

    // 开发环境下打印详细错误信息
    if (import.meta.env.DEV) {
      console.group(`🚨 Error [${error.type}]`);
      console.error('Message:', error.message);
      console.error('Details:', error.details);
      console.error('Timestamp:', error.timestamp);
      console.groupEnd();
    }

    // 生产环境下可以发送到错误监控服务
    if (import.meta.env.PROD) {
      this.reportError(logData);
    }
  }

  /**
   * 报告错误到监控服务
   */
  private reportError(errorData: any): void {
    // 这里可以集成第三方错误监控服务，如 Sentry
    // 目前只是存储到本地，实际项目中应该发送到服务器
    try {
      if (typeof localStorage !== 'undefined') {
        const errors = JSON.parse(localStorage.getItem('error_reports') || '[]');
        errors.push(errorData);
        
        // 只保留最近100条错误记录
        if (errors.length > 100) {
          errors.splice(0, errors.length - 100);
        }
        
        localStorage.setItem('error_reports', JSON.stringify(errors));
      }
    } catch (e) {
      console.warn('Failed to store error report:', e);
    }
  }

  /**
   * 添加错误到队列
   */
  private addToQueue(error: AppError): void {
    this.errorQueue.push(error);
    
    // 限制队列大小
    if (this.errorQueue.length > this.maxQueueSize) {
      this.errorQueue.shift();
    }
  }

  /**
   * 获取错误队列
   */
  public getErrorQueue(): AppError[] {
    return [...this.errorQueue];
  }

  /**
   * 清除错误队列
   */
  public clearErrorQueue(): void {
    this.errorQueue = [];
  }

  /**
   * 获取错误统计
   */
  public getErrorStats(): Record<ErrorType, number> {
    const stats = {} as Record<ErrorType, number>;
    
    Object.values(ErrorType).forEach(type => {
      stats[type] = 0;
    });

    this.errorQueue.forEach(error => {
      stats[error.type]++;
    });

    return stats;
  }

  /**
   * 检查网络连接状态
   */
  public async checkNetworkStatus(): Promise<boolean> {
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      return false;
    }

    try {
      // 尝试请求一个小的资源来检查网络连接
      const response = await fetch('/favicon.ico', {
        method: 'HEAD',
        cache: 'no-cache',
        signal: AbortSignal.timeout(5000),
      });
      return response.ok;
    } catch {
      return false;
    }
  }

  /**
   * 获取错误恢复建议
   */
  public getRecoveryActions(error: AppError): Array<{
    label: string;
    action: () => void;
    primary?: boolean;
    icon?: string;
  }> {
    const actions: Array<{ label: string; action: () => void; primary?: boolean; icon?: string }> = [];

    switch (error.type) {
      case ErrorType.NETWORK_ERROR:
        actions.push(
          { 
            label: '检查网络', 
            action: () => this.checkNetworkStatus(), 
            primary: true,
            icon: 'wifi'
          },
          { 
            label: '重试', 
            action: () => window.location.reload(),
            icon: 'reload'
          }
        );
        break;
      
      case ErrorType.AUTHENTICATION_ERROR:
        actions.push(
          { 
            label: '重新登录', 
            action: () => {
              // Clear any stored tokens before redirecting
              if (typeof localStorage !== 'undefined') {
                localStorage.removeItem('ad_review_access_token');
                localStorage.removeItem('ad_review_refresh_token');
                localStorage.removeItem('ad_review_user_info');
              }
              window.location.href = '/login';
            }, 
            primary: true,
            icon: 'login'
          }
        );
        break;
      
      case ErrorType.TIMEOUT_ERROR:
        actions.push(
          { 
            label: '重试请求', 
            action: () => window.location.reload(), 
            primary: true,
            icon: 'reload'
          },
          { 
            label: '检查网络', 
            action: () => this.checkNetworkStatus(),
            icon: 'wifi'
          }
        );
        break;
      
      case ErrorType.UPLOAD_ERROR:
        actions.push(
          { 
            label: '重新上传', 
            action: () => {
              // Trigger file input click if available
              const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
              if (fileInput) {
                fileInput.click();
              }
            }, 
            primary: true,
            icon: 'upload'
          }
        );
        break;
      
      case ErrorType.VALIDATION_ERROR:
        actions.push(
          { 
            label: '检查输入', 
            action: () => {
              // Focus on first invalid field if available
              const invalidField = document.querySelector('.ant-form-item-has-error input, .ant-form-item-has-error textarea');
              if (invalidField) {
                (invalidField as HTMLElement).focus();
              }
            }, 
            primary: true,
            icon: 'edit'
          }
        );
        break;
      
      case ErrorType.PERMISSION_ERROR:
        actions.push(
          { 
            label: '联系管理员', 
            action: () => {
              // Could open a support modal or redirect to help page
              console.log('Contact administrator for permission issues');
            }, 
            primary: true,
            icon: 'user'
          },
          { 
            label: '返回首页', 
            action: () => window.location.href = '/',
            icon: 'home'
          }
        );
        break;
      
      case ErrorType.API_ERROR:
        if (error.retryable) {
          actions.push(
            { 
              label: '重试', 
              action: () => window.location.reload(), 
              primary: true,
              icon: 'reload'
            }
          );
        }
        
        if (error.statusCode === 503) {
          actions.push(
            { 
              label: '稍后重试', 
              action: () => {
                setTimeout(() => window.location.reload(), 30000); // Retry after 30 seconds
              },
              icon: 'clock'
            }
          );
        }
        
        actions.push(
          { 
            label: '返回首页', 
            action: () => window.location.href = '/',
            icon: 'home'
          }
        );
        break;
      
      default:
        actions.push(
          { 
            label: '刷新页面', 
            action: () => window.location.reload(), 
            primary: true,
            icon: 'reload'
          },
          { 
            label: '返回首页', 
            action: () => window.location.href = '/',
            icon: 'home'
          }
        );
    }

    return actions;
  }

  /**
   * 自动恢复错误
   */
  public async autoRecover(error: AppError): Promise<boolean> {
    try {
      switch (error.type) {
        case ErrorType.NETWORK_ERROR:
          // Wait for network to come back online
          return await this.waitForNetworkRecovery();
        
        case ErrorType.AUTHENTICATION_ERROR:
          // Try to refresh token automatically
          return await this.tryTokenRefresh();
        
        case ErrorType.TIMEOUT_ERROR:
          // Wait a bit and check if service is back
          await this.sleep(5000);
          return await this.checkNetworkStatus();
        
        default:
          return false;
      }
    } catch (recoveryError) {
      console.warn('Auto recovery failed:', recoveryError);
      return false;
    }
  }

  /**
   * 等待网络恢复
   */
  private async waitForNetworkRecovery(timeout = 30000): Promise<boolean> {
    const startTime = Date.now();
    
    while (Date.now() - startTime < timeout) {
      if (await this.checkNetworkStatus()) {
        return true;
      }
      await this.sleep(2000); // Check every 2 seconds
    }
    
    return false;
  }

  /**
   * 尝试刷新令牌
   */
  private async tryTokenRefresh(): Promise<boolean> {
    try {
      if (typeof localStorage === 'undefined') return false;
      
      const refreshToken = localStorage.getItem('ad_review_refresh_token');
      if (!refreshToken) return false;

      // This would typically call the auth service to refresh the token
      // For now, we'll just return false to indicate manual login is needed
      return false;
    } catch (error) {
      return false;
    }
  }

  /**
   * 睡眠函数
   */
  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * 清理资源
   */
  public cleanup(): void {
    this.errorQueue = [];
    this.retryAttempts.clear();
  }
}

// 创建并导出错误服务实例
export const errorService = new ErrorService();
export default errorService;