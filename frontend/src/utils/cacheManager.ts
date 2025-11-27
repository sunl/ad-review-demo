/**
 * 统一缓存管理器
 * 整合图片缓存、请求缓存和Service Worker缓存
 */

import { imageCacheManager } from './imageCache';
import { serviceWorkerManager } from './serviceWorker';
import { httpClient } from '../services/httpClient';
import { networkErrorHandler } from './networkErrorHandler';

interface CacheManagerConfig {
  enableImageCache: boolean;
  enableRequestCache: boolean;
  enableServiceWorkerCache: boolean;
  maxImageCacheSize: number;
  maxRequestCacheSize: number;
  imageCacheExpiry: number;
  requestCacheExpiry: number;
  preloadCriticalImages: boolean;
  adaptToNetworkQuality: boolean;
}

interface CacheStats {
  imageCache: {
    itemCount: number;
    totalSize: number;
    maxSize: number;
    usage: number;
  };
  requestCache: {
    size: number;
    maxSize: number;
  };
  serviceWorkerCache: Record<string, number>;
  totalSize: number;
  lastCleanup: Date | null;
}

interface CacheStrategy {
  name: string;
  priority: number;
  shouldCache: (url: string, type: 'image' | 'request' | 'static') => boolean;
  maxAge: number;
}

class CacheManager {
  private config: CacheManagerConfig;
  private strategies: CacheStrategy[] = [];
  private lastCleanup: Date | null = null;
  private cleanupInterval: number | null = null;

  constructor(config: Partial<CacheManagerConfig> = {}) {
    this.config = {
      enableImageCache: true,
      enableRequestCache: true,
      enableServiceWorkerCache: true,
      maxImageCacheSize: 100 * 1024 * 1024, // 100MB
      maxRequestCacheSize: 50, // 50 requests
      imageCacheExpiry: 24 * 60 * 60 * 1000, // 24小时
      requestCacheExpiry: 5 * 60 * 1000, // 5分钟
      preloadCriticalImages: true,
      adaptToNetworkQuality: true,
      ...config,
    };

    this.initializeStrategies();
    this.startPeriodicCleanup();
  }

  /**
   * 初始化缓存策略
   */
  private initializeStrategies(): void {
    this.strategies = [
      {
        name: 'critical-images',
        priority: 1,
        shouldCache: (url, type) => type === 'image' && this.isCriticalImage(url),
        maxAge: 7 * 24 * 60 * 60 * 1000, // 7天
      },
      {
        name: 'user-images',
        priority: 2,
        shouldCache: (url, type) => type === 'image' && this.isUserImage(url),
        maxAge: this.config.imageCacheExpiry,
      },
      {
        name: 'api-responses',
        priority: 3,
        shouldCache: (url, type) => type === 'request' && this.isCacheableAPI(url),
        maxAge: this.config.requestCacheExpiry,
      },
      {
        name: 'static-assets',
        priority: 4,
        shouldCache: (url, type) => type === 'static',
        maxAge: 30 * 24 * 60 * 60 * 1000, // 30天
      },
    ];
  }

  /**
   * 智能缓存图片
   */
  public async cacheImage(url: string, options: {
    priority?: 'high' | 'normal' | 'low';
    compress?: boolean;
    preload?: boolean;
  } = {}): Promise<string> {
    if (!this.config.enableImageCache) {
      return url;
    }

    const { priority = 'normal', compress = true, preload = false } = options;
    
    try {
      // 根据网络质量调整压缩策略
      const shouldCompress = compress && (
        this.config.adaptToNetworkQuality ? 
        networkErrorHandler.isSlowNetwork() : 
        true
      );

      // 检查是否已缓存
      const cached = await imageCacheManager.getCachedImage(url);
      if (cached && !preload) {
        return cached;
      }

      // 根据优先级决定缓存策略
      if (priority === 'high' || this.isCriticalImage(url)) {
        return await imageCacheManager.cacheImage(url, shouldCompress);
      } else if (priority === 'low' && networkErrorHandler.isSlowNetwork()) {
        // 慢速网络下跳过低优先级图片缓存
        return url;
      } else {
        return await imageCacheManager.cacheImage(url, shouldCompress);
      }
    } catch (error) {
      console.warn('Failed to cache image:', url, error);
      return url;
    }
  }

  /**
   * 批量预加载图片
   */
  public async preloadImages(urls: string[], options: {
    maxConcurrent?: number;
    priority?: 'high' | 'normal' | 'low';
  } = {}): Promise<void> {
    if (!this.config.enableImageCache || !this.config.preloadCriticalImages) {
      return;
    }

    const { maxConcurrent = 3, priority = 'normal' } = options;
    
    // 根据网络质量调整并发数
    const concurrency = this.config.adaptToNetworkQuality ? 
      Math.min(maxConcurrent, networkErrorHandler.isSlowNetwork() ? 1 : 3) :
      maxConcurrent;

    // 分批处理
    for (let i = 0; i < urls.length; i += concurrency) {
      const batch = urls.slice(i, i + concurrency);
      const promises = batch.map(url => 
        this.cacheImage(url, { priority, preload: true })
          .catch(error => console.warn('Preload failed for:', url, error))
      );
      
      await Promise.allSettled(promises);
      
      // 在慢速网络下添加延迟
      if (networkErrorHandler.isSlowNetwork() && i + concurrency < urls.length) {
        await new Promise(resolve => setTimeout(resolve, 1000));
      }
    }
  }

  /**
   * 智能请求缓存
   */
  public async cacheRequest<T>(
    key: string,
    requestFn: () => Promise<T>,
    options: {
      ttl?: number;
      forceRefresh?: boolean;
      fallbackToStale?: boolean;
    } = {}
  ): Promise<T> {
    if (!this.config.enableRequestCache) {
      return await requestFn();
    }

    const { ttl = this.config.requestCacheExpiry, forceRefresh = false, fallbackToStale = true } = options;
    
    try {
      // 尝试从缓存获取
      if (!forceRefresh) {
        const cached = await this.getFromRequestCache<T>(key);
        if (cached && !this.isCacheExpired(cached.timestamp, ttl)) {
          return cached.data;
        }
      }

      // 执行请求
      const data = await requestFn();
      
      // 缓存结果
      await this.setRequestCache(key, data);
      
      return data;
    } catch (error) {
      // 网络错误时尝试返回过期缓存
      if (fallbackToStale) {
        const staleCache = await this.getFromRequestCache<T>(key);
        if (staleCache) {
          console.warn('Using stale cache due to network error:', key);
          return staleCache.data;
        }
      }
      
      throw error;
    }
  }

  /**
   * 获取缓存统计信息
   */
  public async getCacheStats(): Promise<CacheStats> {
    const [imageStats, requestStats, swStats] = await Promise.all([
      imageCacheManager.getCacheStats(),
      httpClient.getCacheStats(),
      this.getServiceWorkerCacheStats(),
    ]);

    const totalSize = imageStats.totalSize + 
                     (requestStats.size * 1024) + // 估算请求缓存大小
                     Object.values(swStats).reduce((sum, count) => sum + (count * 50), 0);

    return {
      imageCache: imageStats,
      requestCache: requestStats,
      serviceWorkerCache: swStats,
      totalSize,
      lastCleanup: this.lastCleanup,
    };
  }

  /**
   * 清理所有缓存
   */
  public async clearAllCaches(): Promise<void> {
    const promises: Promise<void>[] = [];

    if (this.config.enableImageCache) {
      promises.push(Promise.resolve(imageCacheManager.clearCache()));
    }

    if (this.config.enableRequestCache) {
      promises.push(Promise.resolve(httpClient.clearRequestCache()));
    }

    if (this.config.enableServiceWorkerCache) {
      promises.push(serviceWorkerManager.clearCache());
    }

    await Promise.all(promises);
    this.lastCleanup = new Date();
    
    console.log('All caches cleared');
  }

  /**
   * 智能清理过期缓存
   */
  public async smartCleanup(): Promise<void> {
    const stats = await this.getCacheStats();
    const networkScore = networkErrorHandler.getNetworkScore();
    
    // 根据网络质量和缓存使用情况决定清理策略
    if (stats.imageCache.usage > 0.8 || networkScore < 30) {
      // 高使用率或慢速网络时进行积极清理
      await this.aggressiveCleanup();
    } else if (stats.imageCache.usage > 0.6) {
      // 中等使用率时进行常规清理
      await this.regularCleanup();
    }
    
    this.lastCleanup = new Date();
  }

  /**
   * 优化缓存性能
   */
  public async optimizeCache(): Promise<void> {
    const networkScore = networkErrorHandler.getNetworkScore();
    const isSlowNetwork = networkErrorHandler.isSlowNetwork();
    
    if (isSlowNetwork) {
      // 慢速网络优化
      await this.optimizeForSlowNetwork();
    } else if (networkScore > 70) {
      // 快速网络优化
      await this.optimizeForFastNetwork();
    }
  }

  /**
   * 获取缓存健康状态
   */
  public async getCacheHealth(): Promise<{
    status: 'healthy' | 'warning' | 'critical';
    issues: string[];
    recommendations: string[];
  }> {
    const stats = await this.getCacheStats();
    const issues: string[] = [];
    const recommendations: string[] = [];
    
    // 检查缓存使用率
    if (stats.imageCache.usage > 0.9) {
      issues.push('图片缓存使用率过高');
      recommendations.push('清理旧的缓存文件');
    }
    
    // 检查缓存大小
    if (stats.totalSize > 200 * 1024 * 1024) { // 200MB
      issues.push('总缓存大小过大');
      recommendations.push('减少缓存保留时间');
    }
    
    // 检查网络质量
    if (networkErrorHandler.isSlowNetwork()) {
      recommendations.push('启用图片压缩以节省带宽');
      recommendations.push('减少并发请求数量');
    }
    
    const status = issues.length === 0 ? 'healthy' : 
                   issues.length <= 2 ? 'warning' : 'critical';
    
    return { status, issues, recommendations };
  }

  // 私有方法

  private async getServiceWorkerCacheStats(): Promise<Record<string, number>> {
    try {
      return await serviceWorkerManager.getCacheInfo();
    } catch (error) {
      console.warn('Failed to get service worker cache stats:', error);
      return {};
    }
  }

  private async getFromRequestCache<T>(key: string): Promise<{ data: T; timestamp: number } | null> {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const cached = localStorage.getItem(`cache_${key}`);
        return cached ? JSON.parse(cached) : null;
      }
      return null;
    } catch {
      return null;
    }
  }

  private async setRequestCache<T>(key: string, data: T): Promise<void> {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const cacheEntry = {
          data,
          timestamp: Date.now(),
        };
        localStorage.setItem(`cache_${key}`, JSON.stringify(cacheEntry));
      }
    } catch (error) {
      console.warn('Failed to set request cache:', key, error);
    }
  }

  private isCacheExpired(timestamp: number, ttl: number): boolean {
    return Date.now() - timestamp > ttl;
  }

  private isCriticalImage(url: string): boolean {
    // 判断是否为关键图片（logo、图标等）
    return url.includes('/logo') || 
           url.includes('/icon') || 
           url.includes('/avatar') ||
           url.includes('critical');
  }

  private isUserImage(url: string): boolean {
    // 判断是否为用户上传的图片
    return url.includes('/uploads') || 
           url.includes('/user-content') ||
           url.includes('cloudfront.net');
  }

  private isCacheableAPI(url: string): boolean {
    const cacheablePatterns = [
      '/api/v1/auth/refresh',
      '/api/v1/users/me',
      '/api/v1/config',
    ];
    
    return cacheablePatterns.some(pattern => url.includes(pattern));
  }

  private async aggressiveCleanup(): Promise<void> {
    // 清理所有过期缓存和部分旧缓存
    imageCacheManager.clearCache();
    httpClient.clearRequestCache();
    
    // 清理localStorage中的请求缓存
    if (typeof window !== 'undefined' && window.localStorage) {
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        if (key.startsWith('cache_')) {
          try {
            const cached = JSON.parse(localStorage.getItem(key) || '{}');
            if (this.isCacheExpired(cached.timestamp, this.config.requestCacheExpiry)) {
              localStorage.removeItem(key);
            }
          } catch {
            localStorage.removeItem(key);
          }
        }
      });
    }
  }

  private async regularCleanup(): Promise<void> {
    // 只清理过期缓存
    if (typeof window !== 'undefined' && window.localStorage) {
      const keys = Object.keys(localStorage);
      keys.forEach(key => {
        if (key.startsWith('cache_')) {
          try {
            const cached = JSON.parse(localStorage.getItem(key) || '{}');
            if (this.isCacheExpired(cached.timestamp, this.config.requestCacheExpiry)) {
              localStorage.removeItem(key);
            }
          } catch {
            localStorage.removeItem(key);
          }
        }
      });
    }
  }

  private async optimizeForSlowNetwork(): Promise<void> {
    // 慢速网络优化：启用压缩，减少缓存大小
    this.config.maxImageCacheSize = 50 * 1024 * 1024; // 50MB
    this.config.maxRequestCacheSize = 25;
    
    // 清理非关键缓存
    await this.aggressiveCleanup();
  }

  private async optimizeForFastNetwork(): Promise<void> {
    // 快速网络优化：增加缓存大小，预加载更多资源
    this.config.maxImageCacheSize = 200 * 1024 * 1024; // 200MB
    this.config.maxRequestCacheSize = 100;
  }

  private startPeriodicCleanup(): void {
    // 每30分钟进行一次智能清理
    if (typeof window !== 'undefined') {
      this.cleanupInterval = window.setInterval(() => {
        this.smartCleanup().catch(console.error);
      }, 30 * 60 * 1000);
    }
  }

  /**
   * 清理资源
   */
  public cleanup(): void {
    if (this.cleanupInterval && typeof window !== 'undefined') {
      clearInterval(this.cleanupInterval);
      this.cleanupInterval = null;
    }
  }
}

// 创建全局实例
export const cacheManager = new CacheManager();

/**
 * React Hook for cache management
 */
export function useCacheManager() {
  const [stats, setStats] = React.useState<CacheStats | null>(null);
  const [health, setHealth] = React.useState<Awaited<ReturnType<typeof cacheManager.getCacheHealth>> | null>(null);
  const [loading, setLoading] = React.useState(false);

  const refreshStats = React.useCallback(async () => {
    setLoading(true);
    try {
      const [newStats, newHealth] = await Promise.all([
        cacheManager.getCacheStats(),
        cacheManager.getCacheHealth(),
      ]);
      setStats(newStats);
      setHealth(newHealth);
    } catch (error) {
      console.error('Failed to refresh cache stats:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  const clearAllCaches = React.useCallback(async () => {
    setLoading(true);
    try {
      await cacheManager.clearAllCaches();
      await refreshStats();
    } catch (error) {
      console.error('Failed to clear caches:', error);
    } finally {
      setLoading(false);
    }
  }, [refreshStats]);

  const optimizeCache = React.useCallback(async () => {
    setLoading(true);
    try {
      await cacheManager.optimizeCache();
      await refreshStats();
    } catch (error) {
      console.error('Failed to optimize cache:', error);
    } finally {
      setLoading(false);
    }
  }, [refreshStats]);

  React.useEffect(() => {
    refreshStats();
  }, [refreshStats]);

  return {
    stats,
    health,
    loading,
    refreshStats,
    clearAllCaches,
    optimizeCache,
    cacheImage: cacheManager.cacheImage.bind(cacheManager),
    preloadImages: cacheManager.preloadImages.bind(cacheManager),
  };
}

// 导入 React（用于 Hooks）
import React from 'react';

export default cacheManager;