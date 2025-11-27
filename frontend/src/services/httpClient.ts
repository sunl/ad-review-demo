import axios, { AxiosError } from 'axios';
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { API_CONFIG, STORAGE_KEYS, ERROR_MESSAGES, HTTP_STATUS } from '../utils/constants';
import type { ApiError, TokenResponse } from '../types';
import { errorService } from './errorService';
import { networkErrorHandler } from '../utils/networkErrorHandler';

/**
 * HTTP客户端配置和拦截器
 * 提供统一的HTTP请求处理，包括认证、错误处理和自动重试
 */
interface CacheEntry<T> {
  data: T;
  timestamp: number;
  etag?: string;
}

class HttpClient {
  private axiosInstance: AxiosInstance;
  private isRefreshing = false;
  private failedQueue: Array<{
    resolve: (value?: any) => void;
    reject: (reason?: any) => void;
  }> = [];
  private requestCache = new Map<string, CacheEntry<any>>();
  private maxCacheSize = 100; // 最大缓存条目数

  constructor() {
    this.axiosInstance = axios.create({
      baseURL: API_CONFIG.BASE_URL,
      timeout: API_CONFIG.TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupRequestInterceptor();
    this.setupResponseInterceptor();
  }

  /**
   * 设置请求拦截器
   * 自动添加认证头和请求ID
   */
  private setupRequestInterceptor(): void {
    this.axiosInstance.interceptors.request.use(
      (config) => {
        // 添加访问令牌到请求头
        const token = this.getAccessToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }

        // 添加请求ID用于追踪
        config.headers['X-Request-ID'] = this.generateRequestId();

        // 记录请求日志（仅在开发模式）
        if (import.meta.env.DEV) {
          console.log(`[HTTP] ${config.method?.toUpperCase()} ${config.url}`, {
            headers: config.headers,
            data: config.data,
          });
        }

        return config;
      },
      (error) => {
        console.error('[HTTP] Request interceptor error:', error);
        return Promise.reject(this.createApiError(error));
      }
    );
  }

  /**
   * 设置响应拦截器
   * 处理认证错误和自动令牌刷新
   */
  private setupResponseInterceptor(): void {
    this.axiosInstance.interceptors.response.use(
      (response: AxiosResponse) => {
        // 记录响应日志（仅在开发模式）
        if (import.meta.env.DEV) {
          console.log(`[HTTP] Response ${response.status}:`, response.data);
        }
        return response;
      },
      async (error: AxiosError) => {
        const originalRequest = error.config as AxiosRequestConfig & { _retry?: boolean };

        // 处理401未授权错误
        if (error.response?.status === HTTP_STATUS.UNAUTHORIZED && !originalRequest._retry) {
          // 检查当前是否在登录页面，如果是则不自动刷新
          const isLoginPage = window.location.pathname.includes('/login') || 
                             window.location.pathname === '/' ||
                             window.location.pathname.includes('/register');
          
          if (isLoginPage) {
            console.log('[HTTP] 在登录页面收到401错误，不自动刷新令牌');
            return Promise.reject(this.createApiError(error));
          }
          
          console.log('[HTTP] 在非登录页面收到401错误，尝试自动刷新令牌');

          if (this.isRefreshing) {
            // 如果正在刷新令牌，将请求加入队列
            return new Promise((resolve, reject) => {
              this.failedQueue.push({ resolve, reject });
            }).then(() => {
              return this.axiosInstance(originalRequest);
            }).catch(err => {
              return Promise.reject(err);
            });
          }

          originalRequest._retry = true;
          this.isRefreshing = true;

          try {
            const refreshToken = this.getRefreshToken();
            if (refreshToken) {
              const newTokens = await this.refreshAccessToken(refreshToken);
              this.setTokens(newTokens);
              this.processQueue(null);
              
              // 重试原始请求
              return this.axiosInstance(originalRequest);
            } else {
              // 没有刷新令牌，直接清除状态并重定向
              this.processQueue(new Error('No refresh token available'));
              this.clearTokens();
              this.redirectToLogin();
              return Promise.reject(this.createApiError(new Error('No refresh token available')));
            }
          } catch (refreshError) {
            this.processQueue(refreshError);
            this.clearTokens();
            this.redirectToLogin();
            return Promise.reject(this.createApiError(refreshError));
          } finally {
            this.isRefreshing = false;
          }
        }

        // 处理其他HTTP错误
        return Promise.reject(this.createApiError(error));
      }
    );
  }

  /**
   * 处理队列中的失败请求
   */
  private processQueue(error: any): void {
    this.failedQueue.forEach(({ resolve, reject }) => {
      if (error) {
        reject(error);
      } else {
        resolve();
      }
    });
    
    this.failedQueue = [];
  }

  /**
   * 刷新访问令牌
   */
  private async refreshAccessToken(refreshToken: string): Promise<TokenResponse> {
    const response = await axios.post(
      `${API_CONFIG.BASE_URL}${API_CONFIG.ENDPOINTS.AUTH.REFRESH}`,
      { refresh_token: refreshToken },
      { timeout: API_CONFIG.TIMEOUT }
    );
    
    return response.data;
  }

  /**
   * 创建标准化的API错误对象
   */
  private createApiError(error: any): ApiError {
    if (axios.isAxiosError(error)) {
      const status = error.response?.status || 0;
      const message = this.getErrorMessage(error);
      
      const apiError: ApiError = {
        message,
        status,
        code: error.code,
        details: error.response?.data,
      };

      // 使用错误服务进行额外处理
      errorService.handleError(apiError, 'HttpClient');
      
      return apiError;
    }

    const genericError = {
      message: error.message || ERROR_MESSAGES.UNKNOWN_ERROR,
      status: 0,
      details: error,
    };

    // 使用错误服务处理非Axios错误
    errorService.handleError(genericError, 'HttpClient');
    
    return genericError;
  }

  /**
   * 根据错误类型获取用户友好的错误消息
   */
  private getErrorMessage(error: AxiosError): string {
    if (!error.response) {
      return ERROR_MESSAGES.NETWORK_ERROR;
    }

    const status = error.response.status;
    const data = error.response.data as any;

    switch (status) {
      case HTTP_STATUS.BAD_REQUEST:
        return data?.message || data?.detail || ERROR_MESSAGES.VALIDATION_ERROR;
      case HTTP_STATUS.UNAUTHORIZED:
        return ERROR_MESSAGES.AUTHENTICATION_ERROR;
      case HTTP_STATUS.FORBIDDEN:
        return ERROR_MESSAGES.PERMISSION_DENIED;
      case HTTP_STATUS.NOT_FOUND:
        return '请求的资源不存在';
      case HTTP_STATUS.UNPROCESSABLE_ENTITY:
        return this.formatValidationError(data);
      case HTTP_STATUS.INTERNAL_SERVER_ERROR:
        return ERROR_MESSAGES.API_ERROR;
      case HTTP_STATUS.BAD_GATEWAY:
      case HTTP_STATUS.SERVICE_UNAVAILABLE:
        return '服务暂时不可用，请稍后重试';
      default:
        return data?.message || ERROR_MESSAGES.UNKNOWN_ERROR;
    }
  }

  /**
   * 格式化验证错误消息
   */
  private formatValidationError(data: any): string {
    if (data?.detail && Array.isArray(data.detail)) {
      const errors = data.detail.map((err: any) => {
        const field = err.loc?.join('.') || '字段';
        return `${field}: ${err.msg}`;
      });
      return errors.join('; ');
    }
    
    return data?.message || ERROR_MESSAGES.VALIDATION_ERROR;
  }

  /**
   * 生成请求ID
   */
  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  /**
   * 获取访问令牌
   */
  private getAccessToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  }

  /**
   * 获取刷新令牌
   */
  private getRefreshToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  /**
   * 设置令牌到本地存储
   */
  private setTokens(tokens: TokenResponse): void {
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.access_token);
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refresh_token);
  }

  /**
   * 清除本地存储的令牌
   */
  private clearTokens(): void {
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER_INFO);
  }

  /**
   * 重定向到登录页面
   */
  private redirectToLogin(): void {
    // 使用window.location而不是路由，确保完全重新加载
    window.location.href = '/login';
  }

  /**
   * 获取Axios实例
   */
  public getInstance(): AxiosInstance {
    return this.axiosInstance;
  }

  /**
   * 通用GET请求（支持缓存）
   */
  public async get<T = any>(url: string, config?: AxiosRequestConfig & { useCache?: boolean; cacheTTL?: number }): Promise<T> {
    const { useCache = false, cacheTTL = 5 * 60 * 1000, ...axiosConfig } = config || {};
    
    if (useCache) {
      const cacheKey = `${url}_${JSON.stringify(axiosConfig.params || {})}`;
      const cached = this.getFromCache<T>(cacheKey);
      
      if (cached && !this.isCacheExpired(cached, cacheTTL)) {
        return cached.data;
      }
    }
    
    try {
      const response = await this.axiosInstance.get<T>(url, axiosConfig);
      
      if (useCache && response.status === 200) {
        const cacheKey = `${url}_${JSON.stringify(axiosConfig.params || {})}`;
        this.setCache(cacheKey, response.data);
      }
      
      return response.data;
    } catch (error) {
      // 如果网络错误且有缓存，返回缓存数据
      if (useCache && this.isNetworkError(error)) {
        const cacheKey = `${url}_${JSON.stringify(axiosConfig.params || {})}`;
        const cached = this.getFromCache<T>(cacheKey);
        if (cached) {
          console.warn('网络错误，使用缓存数据:', cacheKey);
          return cached.data;
        }
      }
      throw error;
    }
  }

  /**
   * 通用POST请求
   */
  public async post<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.axiosInstance.post<T>(url, data, config);
    return response.data;
  }

  /**
   * 通用PUT请求
   */
  public async put<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.axiosInstance.put<T>(url, data, config);
    return response.data;
  }

  /**
   * 通用DELETE请求
   */
  public async delete<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.axiosInstance.delete<T>(url, config);
    return response.data;
  }

  /**
   * 通用PATCH请求
   */
  public async patch<T = any>(url: string, data?: any, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.axiosInstance.patch<T>(url, data, config);
    return response.data;
  }

  /**
   * 上传文件请求（支持进度回调）
   */
  public async upload<T = any>(
    url: string, 
    formData: FormData, 
    onProgress?: (progress: number) => void,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const uploadConfig: AxiosRequestConfig = {
      ...config,
      headers: {
        'Content-Type': 'multipart/form-data',
        ...config?.headers,
      },
      onUploadProgress: (progressEvent) => {
        if (onProgress && progressEvent.total) {
          const progress = Math.round((progressEvent.loaded * 100) / progressEvent.total);
          onProgress(progress);
        }
      },
    };

    const response = await this.axiosInstance.post<T>(url, formData, uploadConfig);
    return response.data;
  }

  /**
   * 下载文件请求
   */
  public async download(url: string, config?: AxiosRequestConfig): Promise<Blob> {
    const response = await this.axiosInstance.get(url, {
      ...config,
      responseType: 'blob',
    });
    return response.data;
  }

  /**
   * 取消请求
   */
  public createCancelToken(): { token: any; cancel: (reason?: string) => void } {
    const controller = new AbortController();
    return {
      token: controller.signal,
      cancel: (reason?: string) => controller.abort(reason),
    };
  }

  /**
   * 检查网络连接状态
   */
  public async checkConnection(): Promise<boolean> {
    try {
      await this.axiosInstance.get('/health', { timeout: 5000 });
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 设置默认请求头
   */
  public setDefaultHeader(key: string, value: string): void {
    this.axiosInstance.defaults.headers.common[key] = value;
  }

  /**
   * 移除默认请求头
   */
  public removeDefaultHeader(key: string): void {
    delete this.axiosInstance.defaults.headers.common[key];
  }

  /**
   * 获取当前配置
   */
  public getConfig(): any {
    return {
      baseURL: this.axiosInstance.defaults.baseURL,
      timeout: this.axiosInstance.defaults.timeout,
      headers: this.axiosInstance.defaults.headers,
    };
  }

  /**
   * 手动刷新令牌
   */
  public async forceRefreshToken(): Promise<void> {
    const refreshToken = this.getRefreshToken();
    if (refreshToken) {
      try {
        const newTokens = await this.refreshAccessToken(refreshToken);
        this.setTokens(newTokens);
      } catch (error) {
        this.clearTokens();
        this.redirectToLogin();
        throw error;
      }
    } else {
      this.redirectToLogin();
      throw new Error('No refresh token available');
    }
  }

  /**
   * 检查令牌是否即将过期
   */
  public isTokenExpiringSoon(): boolean {
    const token = this.getAccessToken();
    if (!token) return true;

    try {
      // 简单的JWT解析（仅用于获取过期时间）
      const payload = JSON.parse(atob(token.split('.')[1]));
      const expirationTime = payload.exp * 1000; // 转换为毫秒
      const currentTime = Date.now();
      const timeUntilExpiry = expirationTime - currentTime;
      
      // 如果5分钟内过期，返回true
      return timeUntilExpiry < 5 * 60 * 1000;
    } catch {
      return true; // 如果无法解析，假设已过期
    }
  }

  /**
   * 从缓存获取数据
   */
  private getFromCache<T>(key: string): CacheEntry<T> | null {
    return this.requestCache.get(key) || null;
  }

  /**
   * 设置缓存数据
   */
  private setCache<T>(key: string, data: T, etag?: string): void {
    // 如果缓存已满，删除最旧的条目
    if (this.requestCache.size >= this.maxCacheSize) {
      const oldestKey = this.requestCache.keys().next().value;
      if (oldestKey) {
        this.requestCache.delete(oldestKey);
      }
    }

    this.requestCache.set(key, {
      data,
      timestamp: Date.now(),
      etag,
    });
  }

  /**
   * 检查缓存是否过期
   */
  private isCacheExpired<T>(cached: CacheEntry<T>, ttl: number): boolean {
    return Date.now() - cached.timestamp > ttl;
  }

  /**
   * 判断是否为网络错误
   */
  private isNetworkError(error: any): boolean {
    return !error.response || error.code === 'NETWORK_ERROR' || error.code === 'ECONNABORTED';
  }

  /**
   * 清除请求缓存
   */
  public clearRequestCache(): void {
    this.requestCache.clear();
  }

  /**
   * 获取缓存统计信息
   */
  public getCacheStats(): { size: number; maxSize: number } {
    return {
      size: this.requestCache.size,
      maxSize: this.maxCacheSize,
    };
  }

  /**
   * 带缓存的条件请求
   */
  public async getWithETag<T = any>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const cacheKey = `${url}_${JSON.stringify(config?.params || {})}`;
    const cached = this.getFromCache<T>(cacheKey);
    
    const headers: Record<string, string> = {};
    if (cached?.etag) {
      headers['If-None-Match'] = cached.etag;
    }

    try {
      const response = await this.axiosInstance.get<T>(url, {
        ...config,
        headers,
      });

      // 更新缓存
      const etag = response.headers.etag;
      this.setCache(cacheKey, response.data, etag);
      
      return response.data;
    } catch (error: any) {
      // 304 Not Modified - 返回缓存数据
      if (error.response?.status === 304 && cached) {
        return cached.data;
      }
      
      // 网络错误且有缓存 - 返回缓存数据
      if (this.isNetworkError(error) && cached) {
        console.warn('网络错误，使用缓存数据:', cacheKey);
        return cached.data;
      }
      
      throw error;
    }
  }

  /**
   * 预加载资源
   */
  public async preloadResource(url: string): Promise<void> {
    try {
      const config = networkErrorHandler.getOptimalRequestConfig();
      await this.axiosInstance.head(url, {
        timeout: Math.min(config.timeout, 5000),
      });
    } catch (error) {
      console.warn('预加载资源失败:', url, error);
    }
  }

  /**
   * 智能请求 - 根据网络质量调整配置
   */
  public async smartRequest<T = any>(
    method: 'get' | 'post' | 'put' | 'delete' | 'patch',
    url: string,
    data?: any,
    config?: AxiosRequestConfig
  ): Promise<T> {
    const networkConfig = networkErrorHandler.getOptimalRequestConfig();
    const isSlowNetwork = networkErrorHandler.isSlowNetwork();
    
    const requestConfig: AxiosRequestConfig = {
      ...config,
      timeout: config?.timeout || networkConfig.timeout,
      headers: {
        ...config?.headers,
        ...(networkConfig.useCompression && {
          'Accept-Encoding': 'gzip, deflate, br'
        }),
        ...(isSlowNetwork && {
          'X-Slow-Network': 'true'
        })
      }
    };

    return networkErrorHandler.handleNetworkError(
      () => this.axiosInstance[method](url, method === 'get' ? requestConfig : data, requestConfig),
      {
        maxRetries: networkConfig.retries,
        retryDelay: networkConfig.retryDelay,
        retryOnReconnect: true
      }
    );
  }

  /**
   * 批量预加载资源
   */
  public async preloadResources(urls: string[]): Promise<void> {
    if (!navigator.onLine) {
      console.warn('离线状态，跳过资源预加载');
      return;
    }

    const promises = urls.map(url => this.preloadResource(url));
    await Promise.allSettled(promises);
  }
}

// 创建并导出HTTP客户端实例
export const httpClient = new HttpClient();
export default httpClient;