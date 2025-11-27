import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Alert, Button, Space, Card } from 'antd';
import { ReloadOutlined, BugOutlined } from '@ant-design/icons';
import { errorService } from '../../services/errorService';
import { ErrorRecovery } from './ErrorRecovery';
import { AppError, ErrorType } from '../../types';

interface Props {
  children: ReactNode;
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
  showRecovery?: boolean;
  componentName?: string;
  level?: 'page' | 'section' | 'component';
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  appError: AppError | null;
  retryCount: number;
}

/**
 * 组件级错误边界
 * 提供更细粒度的错误处理和恢复功能
 */
export class ComponentErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      appError: null,
      retryCount: 0,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    const { componentName = 'Unknown Component', onError } = this.props;
    
    // 处理错误
    const appError = errorService.handleError(error, `ComponentErrorBoundary: ${componentName}`);
    
    this.setState({
      error,
      errorInfo,
      appError,
    });

    // 调用外部错误处理函数
    if (onError) {
      onError(error, errorInfo);
    }

    // 在开发环境下打印错误信息
    if (process.env.NODE_ENV === 'development') {
      console.group(`🚨 Component Error [${componentName}]`);
      console.error('Error:', error);
      console.error('Error Info:', errorInfo);
      console.error('App Error:', appError);
      console.groupEnd();
    }
  }

  handleReset = () => {
    this.setState(prevState => ({
      hasError: false,
      error: null,
      errorInfo: null,
      appError: null,
      retryCount: prevState.retryCount + 1,
    }));
  };

  handleRecovered = () => {
    this.handleReset();
  };

  handleRecoveryFailed = () => {
    // 可以在这里添加额外的失败处理逻辑
    console.warn('Component recovery failed');
  };

  render() {
    const { 
      children, 
      fallback: FallbackComponent, 
      showRecovery = true, 
      componentName = 'Component',
      level = 'component'
    } = this.props;
    
    const { hasError, error, appError, retryCount } = this.state;

    if (hasError && error) {
      // 如果提供了自定义fallback组件，使用它
      if (FallbackComponent) {
        return (
          <FallbackComponent
            error={error}
            resetError={this.handleReset}
          />
        );
      }

      // 根据错误级别选择不同的显示方式
      const getErrorDisplay = () => {
        switch (level) {
          case 'page':
            return this.renderPageLevelError();
          case 'section':
            return this.renderSectionLevelError();
          default:
            return this.renderComponentLevelError();
        }
      };

      return getErrorDisplay();
    }

    return children;
  }

  private renderPageLevelError() {
    const { appError, retryCount } = this.state;
    
    return (
      <div style={{ 
        minHeight: '400px', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        padding: '40px 20px'
      }}>
        <Card style={{ maxWidth: 600, width: '100%' }}>
          {appError && this.props.showRecovery ? (
            <ErrorRecovery
              error={appError}
              onRecovered={this.handleRecovered}
              onFailed={this.handleRecoveryFailed}
              autoRecover={retryCount === 0}
            />
          ) : (
            <div style={{ textAlign: 'center', padding: '20px 0' }}>
              <BugOutlined style={{ fontSize: 48, color: '#f5222d', marginBottom: 16 }} />
              <h2>页面加载失败</h2>
              <p style={{ color: '#666', marginBottom: 24 }}>
                {this.state.error?.message || '页面遇到了意外错误'}
              </p>
              <Space>
                <Button type="primary" icon={<ReloadOutlined />} onClick={this.handleReset}>
                  重新加载
                </Button>
                <Button onClick={() => window.location.href = '/'}>
                  返回首页
                </Button>
              </Space>
            </div>
          )}
        </Card>
      </div>
    );
  }

  private renderSectionLevelError() {
    const { componentName } = this.props;
    const { appError } = this.state;
    
    return (
      <Card size="small" style={{ margin: '16px 0' }}>
        {appError && this.props.showRecovery ? (
          <ErrorRecovery
            error={appError}
            onRecovered={this.handleRecovered}
            onFailed={this.handleRecoveryFailed}
            autoRecover={false}
            showProgress={false}
          />
        ) : (
          <Alert
            message={`${componentName} 加载失败`}
            description={this.state.error?.message || '该部分内容暂时无法显示'}
            type="error"
            showIcon
            action={
              <Button size="small" icon={<ReloadOutlined />} onClick={this.handleReset}>
                重试
              </Button>
            }
          />
        )}
      </Card>
    );
  }

  private renderComponentLevelError() {
    const { componentName } = this.props;
    
    return (
      <Alert
        message={`${componentName} 错误`}
        description={this.state.error?.message || '组件渲染失败'}
        type="error"
        showIcon
        closable
        onClose={this.handleReset}
        action={
          <Button size="small" type="text" icon={<ReloadOutlined />} onClick={this.handleReset}>
            重试
          </Button>
        }
        style={{ margin: '8px 0' }}
      />
    );
  }
}

export default ComponentErrorBoundary;