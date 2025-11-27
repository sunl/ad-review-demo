import React, { ComponentType, ErrorInfo } from 'react';
import { ComponentErrorBoundary } from './ComponentErrorBoundary';

export interface WithErrorBoundaryOptions {
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  showRecovery?: boolean;
  componentName?: string;
  level?: 'page' | 'section' | 'component';
}

/**
 * 高阶组件：为组件添加错误边界
 * 
 * @param WrappedComponent 要包装的组件
 * @param options 错误边界选项
 * @returns 包装后的组件
 */
export function withErrorBoundary<P extends object>(
  WrappedComponent: ComponentType<P>,
  options: WithErrorBoundaryOptions = {}
) {
  const {
    fallback,
    onError,
    showRecovery = true,
    componentName = WrappedComponent.displayName || WrappedComponent.name || 'Component',
    level = 'component',
  } = options;

  const WithErrorBoundaryComponent: React.FC<P> = (props) => {
    return (
      <ComponentErrorBoundary
        fallback={fallback}
        onError={onError}
        showRecovery={showRecovery}
        componentName={componentName}
        level={level}
      >
        <WrappedComponent {...props} />
      </ComponentErrorBoundary>
    );
  };

  WithErrorBoundaryComponent.displayName = `withErrorBoundary(${componentName})`;

  return WithErrorBoundaryComponent;
}

/**
 * 装饰器版本的错误边界HOC
 * 使用方法：@withErrorBoundaryDecorator({ level: 'page' })
 */
export function withErrorBoundaryDecorator(options: WithErrorBoundaryOptions = {}) {
  return function <P extends object>(WrappedComponent: ComponentType<P>) {
    return withErrorBoundary(WrappedComponent, options);
  };
}

/**
 * 预设的错误边界HOC
 */
export const withPageErrorBoundary = <P extends object>(
  WrappedComponent: ComponentType<P>,
  options: Omit<WithErrorBoundaryOptions, 'level'> = {}
) => withErrorBoundary(WrappedComponent, { ...options, level: 'page' });

export const withSectionErrorBoundary = <P extends object>(
  WrappedComponent: ComponentType<P>,
  options: Omit<WithErrorBoundaryOptions, 'level'> = {}
) => withErrorBoundary(WrappedComponent, { ...options, level: 'section' });

export const withComponentErrorBoundary = <P extends object>(
  WrappedComponent: ComponentType<P>,
  options: Omit<WithErrorBoundaryOptions, 'level'> = {}
) => withErrorBoundary(WrappedComponent, { ...options, level: 'component' });

export default withErrorBoundary;