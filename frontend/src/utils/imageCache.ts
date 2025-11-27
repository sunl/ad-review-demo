/**
 * 图片缓存管理工具
 * 提供图片预加载、缓存和优化功能
 */

interface CachedImage {
  url: string;
  blob: Blob;
  timestamp: number;
  size: number;
}

interface ImageCacheOptions {
  maxSize: number; // 最大缓存大小（字节）
  maxAge: number; // 最大缓存时间（毫秒）
  compressionQuality: number; // 压缩质量 (0-1)
}

class ImageCacheManager {
  private cache = new Map<string, CachedImage>();
  private options: ImageCacheOptions;
  private currentSize = 0;

  constructor(options: Partial<ImageCacheOptions> = {}) {
    this.options = {
      maxSize: 50 * 1024 * 1024, // 50MB
      maxAge: 24 * 60 * 60 * 1000, // 24小时
      compressionQuality: 0.8,
      ...options,
    };

    // 定期清理过期缓存
    setInterval(() => {
      this.cleanExpiredCache();
    }, 60 * 60 * 1000); // 每小时清理一次
  }

  /**
   * 获取缓存的图片
   */
  async getCachedImage(url: string): Promise<string | null> {
    const cached = this.cache.get(url);
    
    if (!cached) {
      return null;
    }

    // 检查是否过期
    if (Date.now() - cached.timestamp > this.options.maxAge) {
      this.removeFromCache(url);
      return null;
    }

    // 返回 blob URL
    return URL.createObjectURL(cached.blob);
  }

  /**
   * 缓存图片
   */
  async cacheImage(url: string, compress = true): Promise<string> {
    try {
      // 检查是否已缓存
      const cached = await this.getCachedImage(url);
      if (cached) {
        return cached;
      }

      // 下载图片
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to fetch image: ${response.statusText}`);
      }

      let blob = await response.blob();

      // 压缩图片（如果需要）
      if (compress && blob.type.startsWith('image/')) {
        blob = await this.compressImage(blob);
      }

      // 检查缓存空间
      await this.ensureCacheSpace(blob.size);

      // 添加到缓存
      const cachedImage: CachedImage = {
        url,
        blob,
        timestamp: Date.now(),
        size: blob.size,
      };

      this.cache.set(url, cachedImage);
      this.currentSize += blob.size;

      // 返回 blob URL
      return URL.createObjectURL(blob);
    } catch (error) {
      console.error('Failed to cache image:', error);
      // 返回原始 URL 作为降级
      return url;
    }
  }

  /**
   * 预加载图片
   */
  async preloadImage(url: string): Promise<void> {
    try {
      await this.cacheImage(url);
    } catch (error) {
      console.warn('Failed to preload image:', url, error);
    }
  }

  /**
   * 批量预加载图片
   */
  async preloadImages(urls: string[]): Promise<void> {
    const promises = urls.map(url => this.preloadImage(url));
    await Promise.allSettled(promises);
  }

  /**
   * 压缩图片
   */
  private async compressImage(blob: Blob): Promise<Blob> {
    return new Promise((resolve) => {
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      const img = new Image();

      img.onload = () => {
        // 计算压缩后的尺寸
        const maxWidth = 1920;
        const maxHeight = 1080;
        let { width, height } = img;

        if (width > maxWidth || height > maxHeight) {
          const ratio = Math.min(maxWidth / width, maxHeight / height);
          width *= ratio;
          height *= ratio;
        }

        canvas.width = width;
        canvas.height = height;

        // 绘制并压缩
        ctx?.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (compressedBlob) => {
            resolve(compressedBlob || blob);
          },
          blob.type,
          this.options.compressionQuality
        );
      };

      img.onerror = () => {
        resolve(blob); // 压缩失败时返回原始 blob
      };

      img.src = URL.createObjectURL(blob);
    });
  }

  /**
   * 确保缓存空间足够
   */
  private async ensureCacheSpace(requiredSize: number): Promise<void> {
    while (this.currentSize + requiredSize > this.options.maxSize && this.cache.size > 0) {
      // 删除最旧的缓存项
      const oldestEntry = Array.from(this.cache.entries())
        .sort(([, a], [, b]) => a.timestamp - b.timestamp)[0];
      
      if (oldestEntry) {
        this.removeFromCache(oldestEntry[0]);
      }
    }
  }

  /**
   * 从缓存中移除图片
   */
  private removeFromCache(url: string): void {
    const cached = this.cache.get(url);
    if (cached) {
      this.currentSize -= cached.size;
      this.cache.delete(url);
    }
  }

  /**
   * 清理过期缓存
   */
  private cleanExpiredCache(): void {
    const now = Date.now();
    const expiredKeys: string[] = [];

    this.cache.forEach((cached, url) => {
      if (now - cached.timestamp > this.options.maxAge) {
        expiredKeys.push(url);
      }
    });

    expiredKeys.forEach(url => {
      this.removeFromCache(url);
    });

    if (expiredKeys.length > 0) {
      console.log(`Cleaned ${expiredKeys.length} expired images from cache`);
    }
  }

  /**
   * 清空所有缓存
   */
  clearCache(): void {
    this.cache.clear();
    this.currentSize = 0;
  }

  /**
   * 获取缓存统计信息
   */
  getCacheStats(): {
    itemCount: number;
    totalSize: number;
    maxSize: number;
    usage: number;
  } {
    return {
      itemCount: this.cache.size,
      totalSize: this.currentSize,
      maxSize: this.options.maxSize,
      usage: this.currentSize / this.options.maxSize,
    };
  }
}

// 创建全局实例
export const imageCacheManager = new ImageCacheManager();

/**
 * React Hook for image caching
 */
export function useCachedImage(url: string | null, preload = false) {
  const [cachedUrl, setCachedUrl] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [error, setError] = React.useState<Error | null>(null);

  React.useEffect(() => {
    if (!url) {
      setCachedUrl(null);
      return;
    }

    const loadImage = async () => {
      setLoading(true);
      setError(null);

      try {
        const cached = await imageCacheManager.getCachedImage(url);
        if (cached) {
          setCachedUrl(cached);
        } else if (!preload) {
          // 如果不是预加载，直接使用原始 URL
          setCachedUrl(url);
        } else {
          // 预加载并缓存
          const cachedUrl = await imageCacheManager.cacheImage(url);
          setCachedUrl(cachedUrl);
        }
      } catch (err) {
        setError(err as Error);
        setCachedUrl(url); // 降级到原始 URL
      } finally {
        setLoading(false);
      }
    };

    loadImage();
  }, [url, preload]);

  return { cachedUrl, loading, error };
}

/**
 * React Hook for batch image preloading
 */
export function useImagePreloader() {
  const [loading, setLoading] = React.useState(false);
  const [progress, setProgress] = React.useState(0);

  const preloadImages = async (urls: string[]) => {
    if (urls.length === 0) return;

    setLoading(true);
    setProgress(0);

    let completed = 0;
    const promises = urls.map(async (url) => {
      try {
        await imageCacheManager.preloadImage(url);
      } finally {
        completed++;
        setProgress(completed / urls.length);
      }
    });

    await Promise.allSettled(promises);
    setLoading(false);
  };

  return { preloadImages, loading, progress };
}

// 导入 React（用于 Hooks）
import React from 'react';