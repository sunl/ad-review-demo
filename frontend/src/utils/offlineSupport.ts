/**
 * 离线支持工具
 * 整合图片缓存、Service Worker 和网络状态管理
 */

import { imageCacheManager } from './imageCache';
import { serviceWorkerManager } from './serviceWorker';
import { networkErrorHandler } from './networkErrorHandler';
import { httpClient } from '../services/httpClient';

interface OfflineConfig {
  enableImageCache: boolean;
  enableServiceWorker: boolean;
  enableNetworkRetry: boolean;
  preloadCriticalResources: boolean;
  criticalResourceUrls: string[];
}

interface OfflineStatus {
  isOnline: boolean;
  networkQuality: 'fast' | 'slow' | 'offline';
  cacheStats: {
    imageCache: ReturnType<typeof imageCacheManager.getCacheStats>;
    requestCache: ReturnType<typeof httpClient.getCacheStats>;
    serviceWorkerCache: Record<string, number>;
  };
  lastSyncTime: Date | null;
}

class OfflineSupportManager {
  private config: OfflineConfig;
  private listeners: Array<(status: OfflineStatus) => void> = [];
  private syncQueue: Array<() => Promise<void>> = [];
  private lastSyncTime: Date | null = null;

  constructor(config: Partial<OfflineConfig> = {}) {
    this.config = {
      enableImageCache: true,
      enableServiceWorker: true,
      enableNetworkRetry: true,
      preloadCriticalResources: true,
      criticalResourceUrls: [
        '/api/v1/auth/refresh',
        '/api/v1/users/me',
      ],
      ...config,
    };

    // 检查是否在登录页面，如果是则不自动初始化
    const isLoginPage = window.location.pathname.includes('/login') || 
                       window.location.pathname === '/' ||
                       window.location.pathname.includes('/register');
    
    if (!isLoginPage) {
      this.initialize();
    }
  }

  /**
   * 手动初始化离线支持
   */
  public async manualInitialize(): Promise<void> {
    return this.initialize();
  }

  /**
   * 初始化离线支持
   */
  private async initialize(): Promise<void> {
    try {
      // 注册 Service Worker
      if (this.config.enableServiceWorker) {
        await this.initializeServiceWorker();
      }

      // 设置网络状态监听
      if (this.config.enableNetworkRetry) {
        this.setupNetworkListeners();
      }

      // 暂时禁用预加载关键资源以避免错误
      console.log('🔄 跳过预加载关键资源');

      console.log('离线支持初始化完成');
    } catch (error) {
      console.error('离线支持初始化失败:', error);
    }
  }

  /**
   * 初始化 Service Worker
   */
  private async initializeServiceWorker(): Promise<void> {
    await serviceWorkerManager.register({
      onSuccess: (registration) => {
        console.log('Service Worker 注册成功');
        this.notifyStatusChange();
      },
      onUpdate: (registration) => {
        console.log('Service Worker 更新可用');
        this.notifyStatusChange();
      },
      onError: (error) => {
        console.error('Service Worker 错误:', error);
      },
    });
  }

  /**
   * 设置网络状态监听
   */
  private setupNetworkListeners(): void {
    networkErrorHandler.addOnlineListener(() => {
      console.log('网络已连接，开始同步离线数据');
      this.syncOfflineData();
      this.notifyStatusChange();
    });

    networkErrorHandler.addOfflineListener(() => {
      console.log('网络已断开，启用离线模式');
      this.notifyStatusChange();
    });
  }

  /**
   * 预加载关键资源
   */
  private async preloadCriticalResources(): Promise<void> {
    if (!navigator.onLine) {
      console.log('离线状态，跳过资源预加载');
      return;
    }

    try {
      await httpClient.preloadResources(this.config.criticalResourceUrls);
      console.log('关键资源预加载完成');
    } catch (error) {
      console.warn('关键资源预加载失败:', error);
    }
  }

  /**
   * 获取离线状态
   */
  public async getOfflineStatus(): Promise<OfflineStatus> {
    const isOnline = navigator.onLine;
    const networkQuality = this.getNetworkQuality();
    
    const [imageStats, requestStats, swStats] = await Promise.all([
      imageCacheManager.getCacheStats(),
      httpClient.getCacheStats(),
      this.getServiceWorkerCacheStats(),
    ]);

    return {
      isOnline,
      networkQuality,
      cacheStats: {
        imageCache: imageStats,
        requestCache: requestStats,
        serviceWorkerCache: swStats,
      },
      lastSyncTime: this.lastSyncTime,
    };
  }

  /**
   * 获取网络质量
   */
  private getNetworkQuality(): 'fast' | 'slow' | 'offline' {
    if (!navigator.onLine) {
      return 'offline';
    }

    return networkErrorHandler.isSlowNetwork() ? 'slow' : 'fast';
  }

  /**
   * 获取 Service Worker 缓存统计
   */
  private async getServiceWorkerCacheStats(): Promise<Record<string, number>> {
    try {
      return await serviceWorkerManager.getCacheInfo();
    } catch (error) {
      console.warn('获取 Service Worker 缓存信息失败:', error);
      return {};
    }
  }

  /**
   * 添加状态变化监听器
   */
  public addStatusListener(listener: (status: OfflineStatus) => void): () => void {
    this.listeners.push(listener);
    
    // 立即调用一次
    this.getOfflineStatus().then(listener);

    // 返回清理函数
    return () => {
      const index = this.listeners.indexOf(listener);
      if (index > -1) {
        this.listeners.splice(index, 1);
      }
    };
  }

  /**
   * 通知状态变化
   */
  private async notifyStatusChange(): Promise<void> {
    const status = await this.getOfflineStatus();
    this.listeners.forEach(listener => {
      try {
        listener(status);
      } catch (error) {
        console.error('状态监听器错误:', error);
      }
    });
  }

  /**
   * 添加到同步队列
   */
  public addToSyncQueue(operation: () => Promise<void>): void {
    this.syncQueue.push(operation);
    
    // 如果在线，立即尝试同步
    if (navigator.onLine) {
      this.syncOfflineData();
    }
  }

  /**
   * 同步离线数据
   */
  private async syncOfflineData(): Promise<void> {
    if (this.syncQueue.length === 0) {
      return;
    }

    console.log(`开始同步 ${this.syncQueue.length} 个离线操作`);
    
    const operations = [...this.syncQueue];
    this.syncQueue = [];

    let successCount = 0;
    let failureCount = 0;

    for (const operation of operations) {
      try {
        await operation();
        successCount++;
      } catch (error) {
        console.error('同步操作失败:', error);
        failureCount++;
        // 重新加入队列
        this.syncQueue.push(operation);
      }
    }

    this.lastSyncTime = new Date();
    
    console.log(`同步完成: ${successCount} 成功, ${failureCount} 失败`);
    
    if (successCount > 0) {
      this.notifyStatusChange();
    }
  }

  /**
   * 缓存图片
   */
  public async cacheImage(url: string, compress = true): Promise<string> {
    if (!this.config.enableImageCache) {
      return url;
    }

    try {
      return await imageCacheManager.cacheImage(url, compress);
    } catch (error) {
      console.warn('图片缓存失败:', url, error);
      return url;
    }
  }

  /**
   * 预加载图片
   */
  public async preloadImages(urls: string[]): Promise<void> {
    if (!this.config.enableImageCache || !navigator.onLine) {
      return;
    }

    try {
      await imageCacheManager.preloadImages(urls);
      console.log(`预加载 ${urls.length} 张图片完成`);
    } catch (error) {
      console.warn('图片预加载失败:', error);
    }
  }

  /**
   * 清除所有缓存
   */
  public async clearAllCache(): Promise<void> {
    try {
      // 清除图片缓存
      imageCacheManager.clearCache();
      
      // 清除请求缓存
      httpClient.clearRequestCache();
      
      // 清除 Service Worker 缓存
      await serviceWorkerManager.clearCache();
      
      console.log('所有缓存已清除');
      this.notifyStatusChange();
    } catch (error) {
      console.error('清除缓存失败:', error);
    }
  }

  /**
   * 强制同步
   */
  public async forcSync(): Promise<void> {
    if (!navigator.onLine) {
      throw new Error('离线状态无法同步');
    }

    await this.syncOfflineData();
  }

  /**
   * 检查网络连接
   */
  public async checkConnection(): Promise<boolean> {
    try {
      return await networkErrorHandler.checkNetworkStatus();
    } catch {
      return false;
    }
  }

  /**
   * 测量网络延迟
   */
  public async measureLatency(): Promise<number> {
    try {
      return await networkErrorHandler.measureLatency();
    } catch (error) {
      console.warn('延迟测量失败:', error);
      return -1;
    }
  }

  /**
   * 获取网络质量详情
   */
  public getNetworkQualityDetails(): any {
    return networkErrorHandler.getNetworkQuality();
  }

  /**
   * 创建离线友好的请求
   */
  public createOfflineRequest<T>(
    request: () => Promise<T>,
    fallback?: () => Promise<T>
  ): () => Promise<T> {
    return () => networkErrorHandler.handleNetworkError(request, {
      fallback,
      retryOnReconnect: true,
      maxRetries: 3,
    });
  }

  /**
   * 清理资源
   */
  public cleanup(): void {
    networkErrorHandler.cleanup();
    this.listeners = [];
    this.syncQueue = [];
  }

  /**
   * 获取配置
   */
  public getConfig(): OfflineConfig {
    return { ...this.config };
  }

  /**
   * 更新配置
   */
  public updateConfig(newConfig: Partial<OfflineConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('离线支持配置已更新:', this.config);
  }
}

// 创建全局实例
export const offlineSupportManager = new OfflineSupportManager();

/**
 * React Hook for offline support
 */
export function useOfflineSupport() {
  const [status, setStatus] = React.useState<OfflineStatus | null>(null);
  const [loading, setLoading] = React.useState(true);

  React.useEffect(() => {
    const cleanup = offlineSupportManager.addStatusListener((newStatus) => {
      setStatus(newStatus);
      setLoading(false);
    });

    return cleanup;
  }, []);

  const clearCache = React.useCallback(async () => {
    await offlineSupportManager.clearAllCache();
  }, []);

  const forceSync = React.useCallback(async () => {
    await offlineSupportManager.forcSync();
  }, []);

  const preloadImages = React.useCallback(async (urls: string[]) => {
    await offlineSupportManager.preloadImages(urls);
  }, []);

  return {
    status,
    loading,
    clearCache,
    forceSync,
    preloadImages,
    isOnline: status?.isOnline ?? navigator.onLine,
    networkQuality: status?.networkQuality ?? 'offline',
    cacheStats: status?.cacheStats,
  };
}

// 导入 React（用于 Hooks）
import React from 'react';

export default offlineSupportManager;