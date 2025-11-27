import type { AxiosRequestConfig } from 'axios';
import httpClient from './httpClient';
import { ErrorType } from '../types';
import type { ApiError } from '../types';
import { API_CONFIG } from '../utils/constants';

/**
 * API服务基类
 * 提供通用的API调用方法和错误处理
 */
export abstract class BaseApiService {
  protected baseUrl: string;
  protected retryAttempts: number;
  protected retryDelay: number;

  constructor(baseUrl: string = API_CONFIG.BASE_URL) {
    this.baseUrl = baseUrl;
    this.retryAttempts = API_CONFIG.RETRY_ATTEMPTS;
    this.retryDelay = API_CONFIG.RETRY_DELAY;
  }

  /**
   * 执行带重试机制的API请求
   */
  protected async executeWithRetry<T>(
    operation: () => Promise<T>,
    retries: number = this.retryAttempts
  ): Promise<T> {
    try {
      return await operation();
    } catch (error) {
      const apiError = error as ApiError;
      
      // 如果是认证错误或客户端错误，不重试
      if (this.shouldNotRetry(apiError)) {
        throw error;
      }

      // 如果还有重试次数，等待后重试
      if (retries > 0) {
        await this.delay(this.retryDelay);
        return this.executeWithRetry(operation, retries - 1);
      }

      throw error;
    }
  }

  /**
   * 判断是否应该重试请求
   */
  private shouldNotRetry(error: ApiError): boolean {
    // 网络连接错误不重试，避免反复请求
    if (error.message?.includes('Network Error') || 
        error.message?.includes('网络连接失败') ||
        error.message?.includes('ECONNREFUSED') ||
        error.message?.includes('timeout') ||
        !error.status) {
      return true;
    }

    // 4xx错误通常不应该重试（除了429 Too Many Requests）
    if (error.status >= 400 && error.status < 500 && error.status !== 429) {
      return true;
    }

    // 特定错误类型不重试
    const nonRetryableTypes = [
      ErrorType.NETWORK_ERROR,
      ErrorType.AUTHENTICATION_ERROR,
      ErrorType.VALIDATION_ERROR,
      ErrorType.PERMISSION_ERROR,
    ];

    return nonRetryableTypes.some(type => 
      error.message?.includes(type) || error.code?.includes(type)
    );
  }

  /**
   * 延迟执行
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * GET请求（支持缓存）
   */
  protected async get<T>(
    endpoint: string, 
    config?: AxiosRequestConfig & { useCache?: boolean; cacheTTL?: number }
  ): Promise<T> {
    return this.executeWithRetry(() => 
      httpClient.get<T>(endpoint, config)
    );
  }

  /**
   * 带ETag的GET请求
   */
  protected async getWithETag<T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> {
    return this.executeWithRetry(() => 
      httpClient.getWithETag<T>(endpoint, config)
    );
  }

  /**
   * POST请求
   */
  protected async post<T>(
    endpoint: string, 
    data?: any, 
    config?: AxiosRequestConfig
  ): Promise<T> {
    return this.executeWithRetry(() => 
      httpClient.post<T>(endpoint, data, config)
    );
  }

  /**
   * PUT请求
   */
  protected async put<T>(
    endpoint: string, 
    data?: any, 
    config?: AxiosRequestConfig
  ): Promise<T> {
    return this.executeWithRetry(() => 
      httpClient.put<T>(endpoint, data, config)
    );
  }

  /**
   * DELETE请求
   */
  protected async delete<T>(endpoint: string, config?: AxiosRequestConfig): Promise<T> {
    return this.executeWithRetry(() => 
      httpClient.delete<T>(endpoint, config)
    );
  }

  /**
   * PATCH请求
   */
  protected async patch<T>(
    endpoint: string, 
    data?: any, 
    config?: AxiosRequestConfig
  ): Promise<T> {
    return this.executeWithRetry(() => 
      httpClient.patch<T>(endpoint, data, config)
    );
  }

  /**
   * 构建完整的URL
   */
  protected buildUrl(endpoint: string): string {
    if (endpoint.startsWith('http')) {
      return endpoint;
    }
    
    const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
    return `${this.baseUrl}${cleanEndpoint}`;
  }

  /**
   * 构建查询参数
   */
  protected buildQueryParams(params: Record<string, any>): string {
    const searchParams = new URLSearchParams();
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        if (Array.isArray(value)) {
          value.forEach(item => searchParams.append(key, String(item)));
        } else {
          searchParams.append(key, String(value));
        }
      }
    });

    const queryString = searchParams.toString();
    return queryString ? `?${queryString}` : '';
  }

  /**
   * 验证必需参数
   */
  protected validateRequiredParams(params: Record<string, any>, requiredFields: string[]): void {
    const missingFields = requiredFields.filter(field => 
      params[field] === null || params[field] === undefined || params[field] === ''
    );

    if (missingFields.length > 0) {
      throw new Error(`缺少必需参数: ${missingFields.join(', ')}`);
    }
  }

  /**
   * 处理文件上传
   */
  protected createFormData(data: Record<string, any>): FormData {
    const formData = new FormData();
    
    Object.entries(data).forEach(([key, value]) => {
      if (value instanceof File) {
        formData.append(key, value);
      } else if (value instanceof Blob) {
        formData.append(key, value);
      } else if (value !== null && value !== undefined) {
        formData.append(key, String(value));
      }
    });

    return formData;
  }

  /**
   * 处理分页参数
   */
  protected buildPaginationParams(page?: number, pageSize?: number): Record<string, any> {
    const params: Record<string, any> = {};
    
    if (page !== undefined && page > 0) {
      params.page = page;
    }
    
    if (pageSize !== undefined && pageSize > 0) {
      params.page_size = pageSize;
    }

    return params;
  }

  /**
   * 处理排序参数
   */
  protected buildSortParams(sortBy?: string, sortOrder?: 'asc' | 'desc'): Record<string, any> {
    const params: Record<string, any> = {};
    
    if (sortBy) {
      params.sort_by = sortBy;
    }
    
    if (sortOrder) {
      params.sort_order = sortOrder;
    }

    return params;
  }

  /**
   * 处理过滤参数
   */
  protected buildFilterParams(filters: Record<string, any>): Record<string, any> {
    const params: Record<string, any> = {};
    
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        if (Array.isArray(value) && value.length > 0) {
          params[key] = value.join(',');
        } else if (typeof value === 'object' && value.min !== undefined || value.max !== undefined) {
          if (value.min !== undefined) {
            params[`${key}_min`] = value.min;
          }
          if (value.max !== undefined) {
            params[`${key}_max`] = value.max;
          }
        } else {
          params[key] = value;
        }
      }
    });

    return params;
  }

  /**
   * 记录API调用日志
   */
  protected logApiCall(method: string, endpoint: string, data?: any): void {
    if (import.meta.env.DEV) {
      console.log(`[API] ${method.toUpperCase()} ${endpoint}`, {
        timestamp: new Date().toISOString(),
        data: data ? JSON.stringify(data, null, 2) : undefined,
      });
    }
  }

  /**
   * 记录API错误日志
   */
  protected logApiError(method: string, endpoint: string, error: ApiError): void {
    console.error(`[API] ${method.toUpperCase()} ${endpoint} failed:`, {
      timestamp: new Date().toISOString(),
      status: error.status,
      message: error.message,
      details: error.details,
    });
  }

  /**
   * 创建取消令牌
   */
  protected createCancelToken(): { token: any; cancel: (reason?: string) => void } {
    const controller = new AbortController();
    return {
      token: controller.signal,
      cancel: (reason?: string) => controller.abort(reason),
    };
  }

  /**
   * 检查响应是否成功
   */
  protected isSuccessResponse(status: number): boolean {
    return status >= 200 && status < 300;
  }

  /**
   * 格式化日期参数
   */
  protected formatDateParam(date: Date | string): string {
    if (date instanceof Date) {
      return date.toISOString();
    }
    return date;
  }

  /**
   * 清理空值参数
   */
  protected cleanParams(params: Record<string, any>): Record<string, any> {
    const cleaned: Record<string, any> = {};
    
    Object.entries(params).forEach(([key, value]) => {
      if (value !== null && value !== undefined && value !== '') {
        cleaned[key] = value;
      }
    });

    return cleaned;
  }

  /**
   * 批量请求处理
   */
  protected async batchRequest<T>(
    requests: Array<() => Promise<T>>,
    concurrency: number = 3
  ): Promise<T[]> {
    const results: T[] = [];
    const executing: Promise<void>[] = [];

    for (const request of requests) {
      const promise = request().then(result => {
        results.push(result);
      });

      executing.push(promise);

      if (executing.length >= concurrency) {
        await Promise.race(executing);
        executing.splice(executing.findIndex(p => p === promise), 1);
      }
    }

    await Promise.all(executing);
    return results;
  }

  /**
   * 轮询请求
   */
  protected async pollRequest<T>(
    operation: () => Promise<T>,
    condition: (result: T) => boolean,
    interval: number = 1000,
    maxAttempts: number = 30
  ): Promise<T> {
    let attempts = 0;

    while (attempts < maxAttempts) {
      try {
        const result = await operation();
        if (condition(result)) {
          return result;
        }
      } catch (error) {
        if (attempts === maxAttempts - 1) {
          throw error;
        }
      }

      attempts++;
      await this.delay(interval);
    }

    throw new Error(`Polling failed after ${maxAttempts} attempts`);
  }

  /**
   * 缓存请求结果
   */
  private cache = new Map<string, { data: any; timestamp: number; ttl: number }>();

  protected async cachedRequest<T>(
    key: string,
    operation: () => Promise<T>,
    ttl: number = 5 * 60 * 1000 // 5分钟默认TTL
  ): Promise<T> {
    const cached = this.cache.get(key);
    const now = Date.now();

    if (cached && (now - cached.timestamp) < cached.ttl) {
      return cached.data;
    }

    const result = await operation();
    this.cache.set(key, { data: result, timestamp: now, ttl });
    return result;
  }

  /**
   * 清除缓存
   */
  protected clearCache(key?: string): void {
    if (key) {
      this.cache.delete(key);
    } else {
      this.cache.clear();
    }
  }

  /**
   * 请求去重
   */
  private pendingRequests = new Map<string, Promise<any>>();

  protected async deduplicatedRequest<T>(
    key: string,
    operation: () => Promise<T>
  ): Promise<T> {
    if (this.pendingRequests.has(key)) {
      return this.pendingRequests.get(key);
    }

    const promise = operation().finally(() => {
      this.pendingRequests.delete(key);
    });

    this.pendingRequests.set(key, promise);
    return promise;
  }

  /**
   * 条件请求（基于ETag或Last-Modified）
   */
  protected async conditionalRequest<T>(
    endpoint: string,
    etag?: string,
    lastModified?: string,
    config?: AxiosRequestConfig
  ): Promise<T | null> {
    const headers: Record<string, string> = {};
    
    if (etag) {
      headers['If-None-Match'] = etag;
    }
    
    if (lastModified) {
      headers['If-Modified-Since'] = lastModified;
    }

    try {
      return await this.get<T>(endpoint, {
        ...config,
        headers: { ...config?.headers, ...headers },
      });
    } catch (error) {
      const apiError = error as ApiError;
      if (apiError.status === 304) {
        return null; // 未修改
      }
      throw error;
    }
  }

  /**
   * 流式请求处理
   */
  protected async streamRequest(
    endpoint: string,
    onData: (chunk: any) => void,
    config?: AxiosRequestConfig
  ): Promise<void> {
    const response = await httpClient.getInstance().get(endpoint, {
      ...config,
      responseType: 'stream',
    });

    return new Promise((resolve, reject) => {
      response.data.on('data', onData);
      response.data.on('end', resolve);
      response.data.on('error', reject);
    });
  }

  /**
   * 健康检查
   */
  protected async healthCheck(): Promise<boolean> {
    try {
      await this.get('/health');
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 获取API版本信息
   */
  protected async getApiVersion(): Promise<string> {
    try {
      const response = await this.get<{ version: string }>('/version');
      return response.version;
    } catch {
      return 'unknown';
    }
  }

  /**
   * 请求重试装饰器
   */
  protected withRetry<T extends any[], R>(
    fn: (...args: T) => Promise<R>,
    retries: number = this.retryAttempts
  ) {
    return async (...args: T): Promise<R> => {
      return this.executeWithRetry(() => fn(...args), retries);
    };
  }

  /**
   * 请求超时装饰器
   */
  protected withTimeout<T extends any[], R>(
    fn: (...args: T) => Promise<R>,
    timeout: number
  ) {
    return async (...args: T): Promise<R> => {
      return Promise.race([
        fn(...args),
        new Promise<never>((_, reject) => 
          setTimeout(() => reject(new Error('Request timeout')), timeout)
        ),
      ]);
    };
  }

  /**
   * 请求限流
   */
  private rateLimiter = new Map<string, number>();

  protected async rateLimit(key: string, limit: number, window: number): Promise<void> {
    const now = Date.now();
    const windowStart = now - window;
    
    // 清理过期的记录
    for (const [k, timestamp] of this.rateLimiter.entries()) {
      if (timestamp < windowStart) {
        this.rateLimiter.delete(k);
      }
    }

    // 检查当前窗口内的请求数
    const requests = Array.from(this.rateLimiter.entries())
      .filter(([k, timestamp]) => k.startsWith(key) && timestamp >= windowStart)
      .length;

    if (requests >= limit) {
      throw new Error(`Rate limit exceeded for ${key}`);
    }

    this.rateLimiter.set(`${key}_${now}`, now);
  }
}

export default BaseApiService;