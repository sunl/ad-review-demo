import { lazy, ComponentType } from 'react';
import { monitorDynamicImport } from './bundleAnalyzer';

/**
 * 延迟加载组件的工厂函数
 * 提供更好的错误处理和重试机制
 */
export function createLazyComponent<T extends ComponentType<any>>(
  importFunc: () => Promise<{ default: T }>,
  retryCount = 3,
  chunkName?: string
): ComponentType<any> {
  return lazy(() => {
    let retries = 0;
    
    const loadComponent = async (): Promise<{ default: T }> => {
      try {
        const importPromise = importFunc();
        // 如果提供了 chunk 名称，则监控加载性能
        if (chunkName) {
          return await monitorDynamicImport(importPromise, chunkName);
        }
        return await importPromise;
      } catch (error) {
        if (retries < retryCount) {
          retries++;
          console.warn(`Component loading failed, retrying... (${retries}/${retryCount})`);
          // 添加延迟重试
          await new Promise(resolve => setTimeout(resolve, 1000 * retries));
          return loadComponent();
        }
        throw error;
      }
    };
    
    return loadComponent();
  });
}

/**
 * 预加载组件
 * 在用户可能需要之前预先加载组件
 */
export function preloadComponent(importFunc: () => Promise<any>): void {
  // 使用 requestIdleCallback 在浏览器空闲时预加载
  if ('requestIdleCallback' in window) {
    requestIdleCallback(() => {
      importFunc().catch(error => {
        console.warn('Component preload failed:', error);
      });
    });
  } else {
    // 降级到 setTimeout
    setTimeout(() => {
      importFunc().catch(error => {
        console.warn('Component preload failed:', error);
      });
    }, 100);
  }
}

/**
 * 批量预加载组件
 */
export function preloadComponents(importFuncs: Array<() => Promise<any>>): void {
  importFuncs.forEach(importFunc => {
    preloadComponent(importFunc);
  });
}

/**
 * 路由级别的代码分割配置
 */
export const routeComponents = {
  Login: createLazyComponent(() => import('../pages/Login'), 3, 'Login'),
  Register: createLazyComponent(() => import('../pages/Register'), 3, 'Register'),
  Dashboard: createLazyComponent(() => import('../pages/Dashboard'), 3, 'Dashboard'),
};

/**
 * 组件级别的代码分割配置
 * 用于大型组件的按需加载
 */
export const lazyComponents = {
  // 上传相关组件
  UploadArea: createLazyComponent(() => import('../components/Upload/UploadArea'), 3, 'UploadArea'),
  ImagePreview: createLazyComponent(() => import('../components/Upload/ImagePreview'), 3, 'ImagePreview'),
  
  // 审核相关组件
  ReviewConfig: createLazyComponent(() => import('../components/Review/ReviewConfig'), 3, 'ReviewConfig'),
  ReviewResult: createLazyComponent(() => import('../components/Review/ReviewResult'), 3, 'ReviewResult'),
  
  // 表单相关组件
  ValidatedForm: createLazyComponent(() => import('../components/Form/ValidatedForm'), 3, 'ValidatedForm'),
};

/**
 * 预加载策略配置
 */
export const preloadStrategies = {
  // 在登录页面预加载注册页面
  onLoginPage: () => {
    preloadComponent(() => import('../pages/Register'));
  },
  
  // 在注册页面预加载登录页面
  onRegisterPage: () => {
    preloadComponent(() => import('../pages/Login'));
  },
  
  // 在认证成功后预加载主页面组件
  onAuthSuccess: () => {
    preloadComponents([
      () => import('../pages/Dashboard'),
      () => import('../components/Upload/UploadArea'),
      () => import('../components/Review/ReviewConfig'),
    ]);
  },
  
  // 在文件上传后预加载审核相关组件
  onFileUploaded: () => {
    preloadComponents([
      () => import('../components/Review/ReviewConfig'),
      () => import('../components/Review/ReviewResult'),
    ]);
  },
};