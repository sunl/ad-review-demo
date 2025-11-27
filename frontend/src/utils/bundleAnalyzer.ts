/**
 * 打包分析工具
 * 用于分析和监控应用打包大小和性能
 */

interface BundleInfo {
  name: string;
  size: number;
  gzipSize?: number;
  type: 'js' | 'css' | 'asset';
  isVendor: boolean;
  isLazy: boolean;
}

interface BundleAnalysis {
  totalSize: number;
  totalGzipSize: number;
  jsSize: number;
  cssSize: number;
  assetSize: number;
  vendorSize: number;
  appSize: number;
  lazyChunksSize: number;
  bundles: BundleInfo[];
}

class BundleAnalyzer {
  private analysis: BundleAnalysis | null = null;

  /**
   * 分析打包结果
   */
  async analyzeBuild(buildDir: string = 'dist'): Promise<BundleAnalysis> {
    // 在实际项目中，这里会读取构建输出的文件信息
    // 由于这是前端代码，我们提供一个模拟的分析结果
    const mockAnalysis: BundleAnalysis = {
      totalSize: 0,
      totalGzipSize: 0,
      jsSize: 0,
      cssSize: 0,
      assetSize: 0,
      vendorSize: 0,
      appSize: 0,
      lazyChunksSize: 0,
      bundles: [],
    };

    this.analysis = mockAnalysis;
    return mockAnalysis;
  }

  /**
   * 生成打包分析报告
   */
  generateReport(): string {
    if (!this.analysis) {
      return '请先运行 analyzeBuild() 方法';
    }

    const { analysis } = this;
    const report = [
      '=== 打包分析报告 ===',
      `总大小: ${this.formatSize(analysis.totalSize)}`,
      `Gzip 后大小: ${this.formatSize(analysis.totalGzipSize)}`,
      '',
      '=== 文件类型分布 ===',
      `JavaScript: ${this.formatSize(analysis.jsSize)} (${this.getPercentage(analysis.jsSize, analysis.totalSize)}%)`,
      `CSS: ${this.formatSize(analysis.cssSize)} (${this.getPercentage(analysis.cssSize, analysis.totalSize)}%)`,
      `静态资源: ${this.formatSize(analysis.assetSize)} (${this.getPercentage(analysis.assetSize, analysis.totalSize)}%)`,
      '',
      '=== 代码分布 ===',
      `第三方库: ${this.formatSize(analysis.vendorSize)} (${this.getPercentage(analysis.vendorSize, analysis.totalSize)}%)`,
      `应用代码: ${this.formatSize(analysis.appSize)} (${this.getPercentage(analysis.appSize, analysis.totalSize)}%)`,
      `懒加载块: ${this.formatSize(analysis.lazyChunksSize)} (${this.getPercentage(analysis.lazyChunksSize, analysis.totalSize)}%)`,
    ];

    return report.join('\n');
  }

  /**
   * 获取优化建议
   */
  getOptimizationSuggestions(): string[] {
    if (!this.analysis) {
      return ['请先运行 analyzeBuild() 方法'];
    }

    const suggestions: string[] = [];
    const { analysis } = this;

    // 检查总体积
    if (analysis.totalSize > 2 * 1024 * 1024) { // 2MB
      suggestions.push('应用总体积过大，建议进一步优化代码分割和资源压缩');
    }

    // 检查第三方库占比
    const vendorPercentage = this.getPercentage(analysis.vendorSize, analysis.totalSize);
    if (vendorPercentage > 70) {
      suggestions.push('第三方库占比过高，建议检查是否有未使用的依赖或考虑替换更轻量的库');
    }

    // 检查懒加载使用情况
    const lazyPercentage = this.getPercentage(analysis.lazyChunksSize, analysis.totalSize);
    if (lazyPercentage < 20) {
      suggestions.push('懒加载使用不足，建议增加更多的代码分割点');
    }

    // 检查单个文件大小
    analysis.bundles.forEach(bundle => {
      if (bundle.size > 500 * 1024 && !bundle.isVendor) { // 500KB
        suggestions.push(`文件 ${bundle.name} 过大 (${this.formatSize(bundle.size)})，建议进一步分割`);
      }
    });

    return suggestions;
  }

  /**
   * 格式化文件大小
   */
  private formatSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * 计算百分比
   */
  private getPercentage(part: number, total: number): string {
    if (total === 0) return '0';
    return ((part / total) * 100).toFixed(1);
  }
}

/**
 * 运行时打包信息收集
 */
class RuntimeBundleInfo {
  private loadedChunks: Set<string> = new Set();
  private chunkLoadTimes: Map<string, number> = new Map();

  /**
   * 记录块加载
   */
  recordChunkLoad(chunkName: string, loadTime: number): void {
    this.loadedChunks.add(chunkName);
    this.chunkLoadTimes.set(chunkName, loadTime);
  }

  /**
   * 获取加载统计
   */
  getLoadStats(): {
    totalChunks: number;
    averageLoadTime: number;
    slowestChunk: { name: string; time: number } | null;
  } {
    const times = Array.from(this.chunkLoadTimes.values());
    const averageLoadTime = times.length > 0 ? times.reduce((a, b) => a + b, 0) / times.length : 0;
    
    let slowestChunk: { name: string; time: number } | null = null;
    this.chunkLoadTimes.forEach((time, name) => {
      if (!slowestChunk || time > slowestChunk.time) {
        slowestChunk = { name, time };
      }
    });

    return {
      totalChunks: this.loadedChunks.size,
      averageLoadTime,
      slowestChunk,
    };
  }

  /**
   * 生成运行时报告
   */
  generateRuntimeReport(): string {
    const stats = this.getLoadStats();
    const report = [
      '=== 运行时加载报告 ===',
      `已加载块数量: ${stats.totalChunks}`,
      `平均加载时间: ${stats.averageLoadTime.toFixed(2)}ms`,
    ];

    if (stats.slowestChunk) {
      report.push(`最慢加载块: ${stats.slowestChunk.name} (${stats.slowestChunk.time.toFixed(2)}ms)`);
    }

    return report.join('\n');
  }
}

// 创建全局实例
export const bundleAnalyzer = new BundleAnalyzer();
export const runtimeBundleInfo = new RuntimeBundleInfo();

/**
 * 监控动态导入性能
 */
export function monitorDynamicImport<T>(
  importPromise: Promise<T>,
  chunkName: string
): Promise<T> {
  const startTime = performance.now();
  
  return importPromise.then(
    (result) => {
      const loadTime = performance.now() - startTime;
      runtimeBundleInfo.recordChunkLoad(chunkName, loadTime);
      
      if (import.meta.env.DEV) {
        console.log(`Chunk "${chunkName}" loaded in ${loadTime.toFixed(2)}ms`);
      }
      
      return result;
    },
    (error) => {
      const loadTime = performance.now() - startTime;
      console.error(`Chunk "${chunkName}" failed to load after ${loadTime.toFixed(2)}ms:`, error);
      throw error;
    }
  );
}

/**
 * 打包分析调试工具
 */
export const bundleDebug = {
  /**
   * 输出运行时加载报告
   */
  logRuntimeReport(): void {
    console.log(runtimeBundleInfo.generateRuntimeReport());
  },

  /**
   * 输出打包分析报告
   */
  async logBundleReport(): Promise<void> {
    await bundleAnalyzer.analyzeBuild();
    console.log(bundleAnalyzer.generateReport());
    
    const suggestions = bundleAnalyzer.getOptimizationSuggestions();
    if (suggestions.length > 0) {
      console.warn('打包优化建议:');
      suggestions.forEach(suggestion => console.warn(`- ${suggestion}`));
    }
  },

  /**
   * 获取加载统计
   */
  getLoadStats() {
    return runtimeBundleInfo.getLoadStats();
  },
};

// 在开发环境下自动启用打包调试
if (import.meta.env.DEV) {
  // 将打包调试工具挂载到全局对象
  (window as any).bundleDebug = bundleDebug;
  
  // 页面加载完成后输出运行时报告
  window.addEventListener('load', () => {
    setTimeout(() => {
      bundleDebug.logRuntimeReport();
    }, 2000);
  });
}