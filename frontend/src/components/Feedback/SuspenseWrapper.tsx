import React, { Suspense, ReactNode } from 'react';
import { Spin, Alert } from 'antd';
import { ErrorBoundary } from 'react-error-boundary';

interface SuspenseWrapperProps {
  children: ReactNode;
  fallback?: ReactNode;
  errorFallback?: ReactNode;
  chunkName?: string;
  minLoadingTime?: number;
}

/**
 * 增强的 Suspense 包装器
 * 提供更好的加载状态和错误处理
 */
export const SuspenseWrapper: React.FC<SuspenseWrapperProps> = ({
  children,
  fallback,
  errorFallback,
  chunkName,
  minLoadingTime = 200,
}) => {
  const [showLoading, setShowLoading] = React.useState(false);
  const [startTime] = React.useState(Date.now());

  React.useEffect(() => {
    const timer = setTimeout(() => {
      setShowLoading(true);
    }, minLoadingTime);

    return () => clearTimeout(timer);
  }, [minLoadingTime]);

  const defaultFallback = (
    <div className="flex items-center justify-center min-h-[200px]">
      <Spin 
        size="large" 
        tip={chunkName ? `正在加载 ${chunkName}...` : '正在加载...'}
      />
    </div>
  );

  const defaultErrorFallback = ({ error, resetErrorBoundary }: any) => (
    <div className="flex items-center justify-center min-h-[200px] p-4">
      <Alert
        message="加载失败"
        description={`组件加载失败: ${error.message}`}
        type="error"
        showIcon
        action={
          <button
            onClick={resetErrorBoundary}
            className="px-4 py-2 bg-red-500 text-white rounded hover:bg-red-600"
          >
            重试
          </button>
        }
      />
    </div>
  );

  return (
    <ErrorBoundary
      FallbackComponent={errorFallback || defaultErrorFallback}
      onError={(error, errorInfo) => {
        console.error('Suspense component error:', error, errorInfo);
        
        // 记录性能指标
        if (chunkName) {
          const loadTime = Date.now() - startTime;
          console.warn(`Component "${chunkName}" failed to load after ${loadTime}ms`);
        }
      }}
    >
      <Suspense fallback={showLoading ? (fallback || defaultFallback) : null}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
};

/**
 * 路由级别的 Suspense 包装器
 */
export const RouteSuspenseWrapper: React.FC<{
  children: ReactNode;
  routeName: string;
}> = ({ children, routeName }) => {
  return (
    <SuspenseWrapper
      chunkName={routeName}
      minLoadingTime={300}
      fallback={
        <div className="flex items-center justify-center min-h-screen">
          <Spin size="large" tip={`正在加载 ${routeName} 页面...`} />
        </div>
      }
    >
      {children}
    </SuspenseWrapper>
  );
};

/**
 * 组件级别的 Suspense 包装器
 */
export const ComponentSuspenseWrapper: React.FC<{
  children: ReactNode;
  componentName: string;
  inline?: boolean;
}> = ({ children, componentName, inline = false }) => {
  const minHeight = inline ? '100px' : '200px';
  
  return (
    <SuspenseWrapper
      chunkName={componentName}
      minLoadingTime={100}
      fallback={
        <div 
          className="flex items-center justify-center p-4"
          style={{ minHeight }}
        >
          <Spin tip={`正在加载 ${componentName}...`} />
        </div>
      }
    >
      {children}
    </SuspenseWrapper>
  );
};