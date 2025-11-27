/**
 * Service Worker 注册和管理工具
 */

interface ServiceWorkerConfig {
  onUpdate?: (registration: ServiceWorkerRegistration) => void;
  onSuccess?: (registration: ServiceWorkerRegistration) => void;
  onError?: (error: Error) => void;
}

class ServiceWorkerManager {
  private registration: ServiceWorkerRegistration | null = null;
  private config: ServiceWorkerConfig = {};

  /**
   * 注册 Service Worker
   */
  async register(config: ServiceWorkerConfig = {}): Promise<void> {
    this.config = config;

    if (!('serviceWorker' in navigator)) {
      console.warn('Service Worker not supported');
      return;
    }

    if (import.meta.env.DEV) {
      console.log('Service Worker disabled in development mode');
      return;
    }

    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      this.registration = registration;

      console.log('Service Worker registered successfully');

      // 监听更新
      registration.addEventListener('updatefound', () => {
        const newWorker = registration.installing;
        if (newWorker) {
          newWorker.addEventListener('statechange', () => {
            if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
              // 有新版本可用
              this.config.onUpdate?.(registration);
            }
          });
        }
      });

      // 检查是否有等待中的 Service Worker
      if (registration.waiting) {
        this.config.onUpdate?.(registration);
      }

      // 成功回调
      this.config.onSuccess?.(registration);

    } catch (error) {
      console.error('Service Worker registration failed:', error);
      this.config.onError?.(error as Error);
    }
  }

  /**
   * 更新 Service Worker
   */
  async update(): Promise<void> {
    if (!this.registration) {
      console.warn('No Service Worker registration found');
      return;
    }

    try {
      await this.registration.update();
      console.log('Service Worker update check completed');
    } catch (error) {
      console.error('Service Worker update failed:', error);
    }
  }

  /**
   * 跳过等待，立即激活新的 Service Worker
   */
  skipWaiting(): void {
    if (!this.registration?.waiting) {
      console.warn('No waiting Service Worker found');
      return;
    }

    this.registration.waiting.postMessage({ type: 'SKIP_WAITING' });
  }

  /**
   * 获取缓存信息
   */
  async getCacheInfo(): Promise<Record<string, number>> {
    if (!this.registration?.active) {
      return {};
    }

    return new Promise((resolve) => {
      const messageChannel = new MessageChannel();
      messageChannel.port1.onmessage = (event) => {
        resolve(event.data);
      };

      this.registration!.active!.postMessage(
        { type: 'GET_CACHE_INFO' },
        [messageChannel.port2]
      );
    });
  }

  /**
   * 清除所有缓存
   */
  async clearCache(): Promise<void> {
    if (!this.registration?.active) {
      console.warn('No active Service Worker found');
      return;
    }

    return new Promise((resolve, reject) => {
      const messageChannel = new MessageChannel();
      messageChannel.port1.onmessage = (event) => {
        if (event.data.success) {
          resolve();
        } else {
          reject(new Error('Failed to clear cache'));
        }
      };

      this.registration!.active!.postMessage(
        { type: 'CLEAR_CACHE' },
        [messageChannel.port2]
      );
    });
  }

  /**
   * 卸载 Service Worker
   */
  async unregister(): Promise<void> {
    if (!this.registration) {
      console.warn('No Service Worker registration found');
      return;
    }

    try {
      await this.registration.unregister();
      this.registration = null;
      console.log('Service Worker unregistered successfully');
    } catch (error) {
      console.error('Service Worker unregistration failed:', error);
    }
  }

  /**
   * 检查网络状态
   */
  isOnline(): boolean {
    return navigator.onLine;
  }

  /**
   * 监听网络状态变化
   */
  onNetworkChange(callback: (online: boolean) => void): () => void {
    const handleOnline = () => callback(true);
    const handleOffline = () => callback(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // 返回清理函数
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }
}

// 创建全局实例
export const serviceWorkerManager = new ServiceWorkerManager();

/**
 * 网络状态 Hook
 */
export function useNetworkStatus() {
  const [isOnline, setIsOnline] = React.useState(navigator.onLine);

  React.useEffect(() => {
    const cleanup = serviceWorkerManager.onNetworkChange(setIsOnline);
    return cleanup;
  }, []);

  return isOnline;
}

/**
 * Service Worker 状态 Hook
 */
export function useServiceWorker() {
  const [hasUpdate, setHasUpdate] = React.useState(false);
  const [isRegistered, setIsRegistered] = React.useState(false);

  React.useEffect(() => {
    serviceWorkerManager.register({
      onSuccess: () => {
        setIsRegistered(true);
      },
      onUpdate: () => {
        setHasUpdate(true);
      },
      onError: (error) => {
        console.error('Service Worker error:', error);
      },
    });
  }, []);

  const updateServiceWorker = () => {
    serviceWorkerManager.skipWaiting();
    setHasUpdate(false);
    // 刷新页面以应用更新
    window.location.reload();
  };

  const clearCache = async () => {
    try {
      await serviceWorkerManager.clearCache();
      console.log('Cache cleared successfully');
    } catch (error) {
      console.error('Failed to clear cache:', error);
    }
  };

  return {
    hasUpdate,
    isRegistered,
    updateServiceWorker,
    clearCache,
  };
}

/**
 * 缓存管理 Hook
 */
export function useCacheManager() {
  const [cacheInfo, setCacheInfo] = React.useState<Record<string, number>>({});
  const [loading, setLoading] = React.useState(false);

  const refreshCacheInfo = async () => {
    setLoading(true);
    try {
      const info = await serviceWorkerManager.getCacheInfo();
      setCacheInfo(info);
    } catch (error) {
      console.error('Failed to get cache info:', error);
    } finally {
      setLoading(false);
    }
  };

  const clearAllCache = async () => {
    setLoading(true);
    try {
      await serviceWorkerManager.clearCache();
      await refreshCacheInfo();
    } catch (error) {
      console.error('Failed to clear cache:', error);
    } finally {
      setLoading(false);
    }
  };

  React.useEffect(() => {
    refreshCacheInfo();
  }, []);

  return {
    cacheInfo,
    loading,
    refreshCacheInfo,
    clearAllCache,
  };
}

// 导入 React（用于 Hooks）
import React from 'react';