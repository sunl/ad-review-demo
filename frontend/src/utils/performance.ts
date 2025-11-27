/**
 * 性能监控工具
 * 用于监控应用性能指标和优化建议
 */

interface PerformanceMetrics {
  // 页面加载性能
  pageLoadTime: number;
  domContentLoaded: number;
  firstContentfulPaint: number;
  largestContentfulPaint: number;
  
  // 资源加载性能
  resourceLoadTimes: Record<string, number>;
  bundleSize: number;
  
  // 运行时性能
  componentRenderTimes: Record<string, number>;
  memoryUsage: number;
}

class PerformanceMonitor {
  private metrics: Partial<PerformanceMetrics> = {};
  private observers: PerformanceObserver[] = [];

  constructor() {
    this.initializeObservers();
    this.measurePageLoad();
  }

  /**
   * 初始化性能观察器
   */
  private initializeObservers(): void {
    // 观察导航性能
    if ('PerformanceObserver' in window) {
      try {
        const navObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach((entry) => {
            if (entry.entryType === 'navigation') {
              const navEntry = entry as PerformanceNavigationTiming;
              this.metrics.pageLoadTime = navEntry.loadEventEnd - navEntry.loadEventStart;
              this.metrics.domContentLoaded = navEntry.domContentLoadedEventEnd - navEntry.domContentLoadedEventStart;
            }
          });
        });
        navObserver.observe({ entryTypes: ['navigation'] });
        this.observers.push(navObserver);
      } catch (error) {
        console.warn('Navigation performance observer not supported:', error);
      }

      // 观察绘制性能
      try {
        const paintObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach((entry) => {
            if (entry.name === 'first-contentful-paint') {
              this.metrics.firstContentfulPaint = entry.startTime;
            }
          });
        });
        paintObserver.observe({ entryTypes: ['paint'] });
        this.observers.push(paintObserver);
      } catch (error) {
        console.warn('Paint performance observer not supported:', error);
      }

      // 观察最大内容绘制
      try {
        const lcpObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          const lastEntry = entries[entries.length - 1];
          if (lastEntry) {
            this.metrics.largestContentfulPaint = lastEntry.startTime;
          }
        });
        lcpObserver.observe({ entryTypes: ['largest-contentful-paint'] });
        this.observers.push(lcpObserver);
      } catch (error) {
        console.warn('LCP performance observer not supported:', error);
      }

      // 观察资源加载
      try {
        const resourceObserver = new PerformanceObserver((list) => {
          const entries = list.getEntries();
          entries.forEach((entry) => {
            if (entry.entryType === 'resource') {
              const resourceEntry = entry as PerformanceResourceTiming;
              if (!this.metrics.resourceLoadTimes) {
                this.metrics.resourceLoadTimes = {};
              }
              this.metrics.resourceLoadTimes[resourceEntry.name] = resourceEntry.duration;
            }
          });
        });
        resourceObserver.observe({ entryTypes: ['resource'] });
        this.observers.push(resourceObserver);
      } catch (error) {
        console.warn('Resource performance observer not supported:', error);
      }
    }
  }

  /**
   * 测量页面加载性能
   */
  private measurePageLoad(): void {
    if (document.readyState === 'complete') {
      this.calculateLoadMetrics();
    } else {
      window.addEventListener('load', () => {
        this.calculateLoadMetrics();
      });
    }
  }

  /**
   * 计算加载指标
   */
  private calculateLoadMetrics(): void {
    if ('performance' in window && performance.timing) {
      const timing = performance.timing;
      this.metrics.pageLoadTime = timing.loadEventEnd - timing.navigationStart;
      this.metrics.domContentLoaded = timing.domContentLoadedEventEnd - timing.navigationStart;
    }
  }

  /**
   * 测量组件渲染时间
   */
  measureComponentRender(componentName: string, renderFn: () => void): void {
    const startTime = performance.now();
    renderFn();
    const endTime = performance.now();
    
    if (!this.metrics.componentRenderTimes) {
      this.metrics.componentRenderTimes = {};
    }
    this.metrics.componentRenderTimes[componentName] = endTime - startTime;
  }

  /**
   * 测量内存使用情况
   */
  measureMemoryUsage(): void {
    if ('memory' in performance) {
      const memory = (performance as any).memory;
      this.metrics.memoryUsage = memory.usedJSHeapSize;
    }
  }

  /**
   * 获取性能指标
   */
  getMetrics(): Partial<PerformanceMetrics> {
    this.measureMemoryUsage();
    return { ...this.metrics };
  }

  /**
   * 生成性能报告
   */
  generateReport(): string {
    const metrics = this.getMetrics();
    const report = [
      '=== 性能报告 ===',
      `页面加载时间: ${metrics.pageLoadTime?.toFixed(2) || 'N/A'}ms`,
      `DOM内容加载时间: ${metrics.domContentLoaded?.toFixed(2) || 'N/A'}ms`,
      `首次内容绘制: ${metrics.firstContentfulPaint?.toFixed(2) || 'N/A'}ms`,
      `最大内容绘制: ${metrics.largestContentfulPaint?.toFixed(2) || 'N/A'}ms`,
      `内存使用: ${metrics.memoryUsage ? (metrics.memoryUsage / 1024 / 1024).toFixed(2) + 'MB' : 'N/A'}`,
    ];

    if (metrics.componentRenderTimes) {
      report.push('', '=== 组件渲染时间 ===');
      Object.entries(metrics.componentRenderTimes).forEach(([name, time]) => {
        report.push(`${name}: ${time.toFixed(2)}ms`);
      });
    }

    return report.join('\n');
  }

  /**
   * 检查性能问题并提供建议
   */
  getOptimizationSuggestions(): string[] {
    const metrics = this.getMetrics();
    const suggestions: string[] = [];

    // 检查页面加载时间
    if (metrics.pageLoadTime && metrics.pageLoadTime > 3000) {
      suggestions.push('页面加载时间过长，建议优化资源加载和代码分割');
    }

    // 检查首次内容绘制
    if (metrics.firstContentfulPaint && metrics.firstContentfulPaint > 1500) {
      suggestions.push('首次内容绘制时间过长，建议优化关键渲染路径');
    }

    // 检查最大内容绘制
    if (metrics.largestContentfulPaint && metrics.largestContentfulPaint > 2500) {
      suggestions.push('最大内容绘制时间过长，建议优化图片加载和字体加载');
    }

    // 检查内存使用
    if (metrics.memoryUsage && metrics.memoryUsage > 50 * 1024 * 1024) { // 50MB
      suggestions.push('内存使用过高，建议检查内存泄漏和优化组件卸载');
    }

    // 检查组件渲染时间
    if (metrics.componentRenderTimes) {
      Object.entries(metrics.componentRenderTimes).forEach(([name, time]) => {
        if (time > 16) { // 60fps = 16.67ms per frame
          suggestions.push(`组件 ${name} 渲染时间过长 (${time.toFixed(2)}ms)，建议优化渲染逻辑`);
        }
      });
    }

    return suggestions;
  }

  /**
   * 清理观察器
   */
  cleanup(): void {
    this.observers.forEach(observer => {
      observer.disconnect();
    });
    this.observers = [];
  }
}

// 创建全局性能监控实例
export const performanceMonitor = new PerformanceMonitor();

/**
 * React组件性能测量Hook
 */
export function usePerformanceMonitor(componentName: string) {
  const measureRender = (renderFn: () => void) => {
    performanceMonitor.measureComponentRender(componentName, renderFn);
  };

  return { measureRender };
}

/**
 * 性能调试工具
 */
export const performanceDebug = {
  /**
   * 在控制台输出性能报告
   */
  logReport(): void {
    console.log(performanceMonitor.generateReport());
  },

  /**
   * 在控制台输出优化建议
   */
  logSuggestions(): void {
    const suggestions = performanceMonitor.getOptimizationSuggestions();
    if (suggestions.length > 0) {
      console.warn('性能优化建议:');
      suggestions.forEach(suggestion => console.warn(`- ${suggestion}`));
    } else {
      console.log('性能表现良好，无需优化建议');
    }
  },

  /**
   * 获取当前性能指标
   */
  getMetrics(): Partial<PerformanceMetrics> {
    return performanceMonitor.getMetrics();
  },
};

// 在开发环境下自动启用性能调试
if (import.meta.env.DEV) {
  // 页面加载完成后输出性能报告
  window.addEventListener('load', () => {
    setTimeout(() => {
      performanceDebug.logReport();
      performanceDebug.logSuggestions();
    }, 1000);
  });

  // 将性能调试工具挂载到全局对象
  (window as any).performanceDebug = performanceDebug;
}