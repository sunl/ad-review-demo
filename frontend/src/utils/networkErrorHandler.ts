import { errorService } from '../services/errorService';
import { ErrorType } from '../types';
import type { AppError } from '../types';
import { ERROR_MESSAGES } from './constants';

/**
 * 网络错误处理工具
 * 提供网络连接检测、重试机制和离线处理
 */
class NetworkErrorHandler {
  private isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  private retryQueue: Array<() => Promise<any>> = [];
  private maxRetryQueue = 50;
  private onlineListeners: Array<() => void> = [];
  private offlineListeners: Array<() => void> = [];

  constructor() {
    this.setupEventListeners();
  }

  /**
   * 设置网络状态事件监听器
   */
  private setupEventListeners(): void {
    window.addEventListener('online', this.handleOnline.bind(this));
    window.addEventListener('offline', this.handleOffline.bind(this));
    
    // 定期检查网络连接状态
    setInterval(() => {
      this.checkNetworkStatus();
    }, 30000); // 每30秒检查一次
  }

  /**
   * 处理网络连接恢复
   */
  private handleOnline(): void {
    console.log('Network connection restored');
    this.isOnline = true;
    this.processRetryQueue();
    this.notifyOnlineListeners();
  }

  /**
   * 处理网络连接断开
   */
  private handleOffline(): void {
    console.log('Network connection lost');
    this.isOnline = false;
    this.notifyOfflineListeners();
  }

  /**
   * 检查网络连接状态
   */
  public async checkNetworkStatus(): Promise<boolean> {
    try {
      const online = await errorService.checkNetworkStatus();
      if (online !== this.isOnline) {
        if (online) {
          this.handleOnline();
        } else {
          this.handleOffline();
        }
      }
      return online;
    } catch (error) {
      return false;
    }
  }

  /**
   * 获取当前网络状态
   */
  public getNetworkStatus(): boolean {
    return this.isOnline;
  }

  /**
   * 处理网络请求错误
   */
  public async handleNetworkError<T>(
    request: () => Promise<T>,
    options: {
      retryOnReconnect?: boolean;
      maxRetries?: number;
      retryDelay?: number;
      fallback?: () => T | Promise<T>;
    } = {}
  ): Promise<T> {
    const {
      retryOnReconnect = true,
      maxRetries = 3,
      retryDelay = 1000,
      fallback
    } = options;

    try {
      // 如果离线且有fallback，直接使用fallback
      if (!this.isOnline && fallback) {
        return await fallback();
      }

      // 尝试执行请求
      return await request();
    } catch (error) {
      const appError = errorService.handleError(error, 'NetworkErrorHandler');

      // 如果是网络错误且允许重试
      if (appError.type === ErrorType.NETWORK_ERROR) {
        if (retryOnReconnect && !this.isOnline) {
          // 添加到重试队列，等待网络恢复
          return new Promise((resolve, reject) => {
            if (this.retryQueue.length < this.maxRetryQueue) {
              this.retryQueue.push(async () => {
                try {
                  const result = await request();
                  resolve(result);
                } catch (retryError) {
                  reject(retryError);
                }
              });
            } else {
              reject(new Error('重试队列已满，请稍后重试'));
            }
          });
        }

        // 如果在线但请求失败，尝试重试
        if (this.isOnline && maxRetries > 0) {
          await this.sleep(retryDelay);
          return this.handleNetworkError(request, {
            ...options,
            maxRetries: maxRetries - 1,
            retryDelay: retryDelay * 2, // 指数退避
          });
        }
      }

      // 如果有fallback，使用fallback
      if (fallback) {
        try {
          return await fallback();
        } catch (fallbackError) {
          console.warn('Fallback also failed:', fallbackError);
        }
      }

      throw appError;
    }
  }

  /**
   * 处理重试队列
   */
  private async processRetryQueue(): Promise<void> {
    const queue = [...this.retryQueue];
    this.retryQueue = [];

    console.log(`Processing ${queue.length} queued requests`);

    for (const request of queue) {
      try {
        await request();
      } catch (error) {
        console.error('Failed to process queued request:', error);
      }
    }
  }

  /**
   * 添加在线状态监听器
   */
  public addOnlineListener(listener: () => void): void {
    this.onlineListeners.push(listener);
  }

  /**
   * 移除在线状态监听器
   */
  public removeOnlineListener(listener: () => void): void {
    const index = this.onlineListeners.indexOf(listener);
    if (index > -1) {
      this.onlineListeners.splice(index, 1);
    }
  }

  /**
   * 添加离线状态监听器
   */
  public addOfflineListener(listener: () => void): void {
    this.offlineListeners.push(listener);
  }

  /**
   * 移除离线状态监听器
   */
  public removeOfflineListener(listener: () => void): void {
    const index = this.offlineListeners.indexOf(listener);
    if (index > -1) {
      this.offlineListeners.splice(index, 1);
    }
  }

  /**
   * 通知在线监听器
   */
  private notifyOnlineListeners(): void {
    this.onlineListeners.forEach(listener => {
      try {
        listener();
      } catch (error) {
        console.error('Error in online listener:', error);
      }
    });
  }

  /**
   * 通知离线监听器
   */
  private notifyOfflineListeners(): void {
    this.offlineListeners.forEach(listener => {
      try {
        listener();
      } catch (error) {
        console.error('Error in offline listener:', error);
      }
    });
  }

  /**
   * 获取网络质量信息
   */
  public getNetworkQuality(): {
    effectiveType?: string;
    downlink?: number;
    rtt?: number;
    saveData?: boolean;
  } {
    const connection = (navigator as any).connection || 
                      (navigator as any).mozConnection || 
                      (navigator as any).webkitConnection;

    if (connection) {
      return {
        effectiveType: connection.effectiveType,
        downlink: connection.downlink,
        rtt: connection.rtt,
        saveData: connection.saveData,
      };
    }

    return {};
  }

  /**
   * 检查是否为慢速网络
   */
  public isSlowNetwork(): boolean {
    const quality = this.getNetworkQuality();
    
    if (quality.effectiveType) {
      return quality.effectiveType === 'slow-2g' || 
             quality.effectiveType === '2g' ||
             quality.effectiveType === '3g';
    }

    if (quality.downlink !== undefined) {
      return quality.downlink < 1.5; // 小于1.5 Mbps认为是慢速网络
    }

    if (quality.rtt !== undefined) {
      return quality.rtt > 300; // RTT大于300ms认为是慢速网络
    }

    return false;
  }

  /**
   * 获取网络质量评分 (0-100)
   */
  public getNetworkScore(): number {
    const quality = this.getNetworkQuality();
    let score = 50; // 默认分数
    
    if (quality.effectiveType) {
      switch (quality.effectiveType) {
        case '4g': score += 40; break;
        case '3g': score += 20; break;
        case '2g': score -= 20; break;
        case 'slow-2g': score -= 40; break;
      }
    }
    
    if (quality.downlink !== undefined) {
      if (quality.downlink > 10) score += 20;
      else if (quality.downlink > 1.5) score += 10;
      else if (quality.downlink < 0.5) score -= 20;
    }
    
    if (quality.rtt !== undefined) {
      if (quality.rtt < 100) score += 10;
      else if (quality.rtt > 500) score -= 20;
    }
    
    return Math.max(0, Math.min(100, score));
  }

  /**
   * 根据网络质量调整请求策略
   */
  public getOptimalRequestConfig(): {
    timeout: number;
    retries: number;
    retryDelay: number;
    useCompression: boolean;
  } {
    const score = this.getNetworkScore();
    const isSlowNetwork = this.isSlowNetwork();
    
    if (score < 30 || isSlowNetwork) {
      // 慢速网络配置
      return {
        timeout: 30000, // 30秒
        retries: 5,
        retryDelay: 2000,
        useCompression: true
      };
    } else if (score < 60) {
      // 中等网络配置
      return {
        timeout: 15000, // 15秒
        retries: 3,
        retryDelay: 1000,
        useCompression: true
      };
    } else {
      // 快速网络配置
      return {
        timeout: 8000, // 8秒
        retries: 2,
        retryDelay: 500,
        useCompression: false
      };
    }
  }

  /**
   * 获取网络延迟
   */
  public async measureLatency(url: string = '/favicon.ico'): Promise<number> {
    const start = performance.now();
    
    try {
      await fetch(url, {
        method: 'HEAD',
        cache: 'no-cache',
        signal: AbortSignal.timeout(5000),
      });
      
      return performance.now() - start;
    } catch (error) {
      throw new Error('无法测量网络延迟');
    }
  }

  /**
   * 创建带有网络错误处理的fetch包装器
   */
  public createNetworkAwareFetch() {
    return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
      return this.handleNetworkError(
        () => fetch(input, init),
        {
          retryOnReconnect: true,
          maxRetries: 3,
          retryDelay: 1000,
        }
      );
    };
  }

  /**
   * 预加载关键资源
   */
  public async preloadCriticalResources(urls: string[]): Promise<void> {
    if (!this.isOnline) {
      console.warn('Cannot preload resources while offline');
      return;
    }

    const promises = urls.map(url => 
      this.handleNetworkError(
        () => fetch(url, { method: 'HEAD', cache: 'force-cache' }),
        { maxRetries: 1, retryDelay: 500 }
      ).catch(error => {
        console.warn(`Failed to preload ${url}:`, error);
      })
    );

    await Promise.allSettled(promises);
  }

  /**
   * 获取重试队列状态
   */
  public getRetryQueueStatus(): {
    length: number;
    maxLength: number;
    isFull: boolean;
  } {
    return {
      length: this.retryQueue.length,
      maxLength: this.maxRetryQueue,
      isFull: this.retryQueue.length >= this.maxRetryQueue,
    };
  }

  /**
   * 清空重试队列
   */
  public clearRetryQueue(): void {
    this.retryQueue = [];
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
    window.removeEventListener('online', this.handleOnline.bind(this));
    window.removeEventListener('offline', this.handleOffline.bind(this));
    this.retryQueue = [];
    this.onlineListeners = [];
    this.offlineListeners = [];
  }
}

// 创建并导出网络错误处理器实例
export const networkErrorHandler = new NetworkErrorHandler();
export default networkErrorHandler;