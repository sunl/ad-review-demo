import React, { Component, ErrorInfo, ReactNode } from 'react';
import { Result, Button, Typography, Collapse, Space, Alert } from 'antd';
import { BugOutlined, ReloadOutlined, HomeOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { errorService } from '../../services/errorService';
import { ErrorType } from '../../types';

const { Paragraph, Text } = Typography;
const { Panel } = Collapse;

interface Props {
  children: ReactNode;
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  errorId: string | null;
  retryCount: number;
}

/**
 * 全局错误边界组件
 * 捕获未处理的JavaScript错误，显示友好的错误页面
 * 提供错误恢复和报告功能
 */
export class GlobalErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
      retryCount: 0,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    // 更新状态以显示错误UI
    return {
      hasError: true,
      error,
      errorInfo: null,
      errorId: `error_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    // 记录错误信息
    this.setState({
      error,
      errorInfo,
    });

    // 使用错误服务处理错误
    const appError = errorService.handleError(error, 'GlobalErrorBoundary');

    // 调用外部错误处理函数
    if (this.props.onError) {
      this.props.onError(error, errorInfo);
    }

    // 在开发环境下打印错误信息
    if (process.env.NODE_ENV === 'development') {
      console.error('Error caught by boundary:', error);
      console.error('Error info:', errorInfo);
      console.error('App error:', appError);
    }
  }

  handleReset = () => {
    this.setState(prevState => ({
      hasError: false,
      error: null,
      errorInfo: null,
      errorId: null,
      retryCount: prevState.retryCount + 1,
    }));
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  handleReportError = () => {
    if (this.state.error && this.state.errorId) {
      // 这里可以实现错误报告功能
      const errorReport = {
        errorId: this.state.errorId,
        message: this.state.error.message,
        stack: this.state.error.stack,
        componentStack: this.state.errorInfo?.componentStack,
        userAgent: navigator.userAgent,
        url: window.location.href,
        timestamp: new Date().toISOString(),
        retryCount: this.state.retryCount,
        userActions: this.getUserActions(),
      };
      
      console.log('Error report:', errorReport);
      
      // 发送到错误监控服务
      this.sendErrorReport(errorReport);
      
      // 显示报告成功消息
      this.showReportSuccess();
    }
  };

  private getUserActions = () => {
    // 收集用户操作历史（如果有的话）
    try {
      const actions = localStorage.getItem('user_actions_log');
      return actions ? JSON.parse(actions).slice(-10) : []; // 最近10个操作
    } catch {
      return [];
    }
  };

  private sendErrorReport = async (errorReport: any) => {
    try {
      // 在实际项目中，这里会发送到错误监控服务如 Sentry
      // 现在只是存储到本地
      const existingReports = JSON.parse(localStorage.getItem('error_reports') || '[]');
      existingReports.push(errorReport);
      
      // 只保留最近50个错误报告
      if (existingReports.length > 50) {
        existingReports.splice(0, existingReports.length - 50);
      }
      
      localStorage.setItem('error_reports', JSON.stringify(existingReports));
    } catch (error) {
      console.warn('Failed to store error report:', error);
    }
  };

  private showReportSuccess = () => {
    // 可以显示一个临时的成功消息
    const successDiv = document.createElement('div');
    successDiv.textContent = '错误报告已提交，感谢您的反馈！';
    successDiv.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #52c41a;
      color: white;
      padding: 12px 20px;
      border-radius: 6px;
      z-index: 10000;
      font-size: 14px;
    `;
    
    document.body.appendChild(successDiv);
    
    setTimeout(() => {
      if (document.body.contains(successDiv)) {
        document.body.removeChild(successDiv);
      }
    }, 3000);
  };

  private handleAutoRecovery = async () => {
    if (this.state.error && this.state.retryCount < 3) {
      try {
        // 尝试自动恢复
        const appError = errorService.handleError(this.state.error, 'GlobalErrorBoundary');
        const recovered = await errorService.autoRecover(appError);
        
        if (recovered) {
          this.handleReset();
          return;
        }
      } catch (error) {
        console.warn('Auto recovery failed:', error);
      }
    }
  };

  componentDidMount() {
    // 尝试自动恢复
    if (this.state.hasError) {
      this.handleAutoRecovery();
    }
  }

  componentDidUpdate(prevProps: Props, prevState: State) {
    // 如果错误状态刚刚发生，尝试自动恢复
    if (!prevState.hasError && this.state.hasError) {
      setTimeout(() => {
        this.handleAutoRecovery();
      }, 1000); // 延迟1秒后尝试恢复
    }
  }

  render() {
    if (this.state.hasError) {
      // 如果提供了自定义fallback组件，使用它
      if (this.props.fallback) {
        const FallbackComponent = this.props.fallback;
        return (
          <FallbackComponent
            error={this.state.error!}
            resetError={this.handleReset}
          />
        );
      }

      // 默认错误页面
      return (
        <div className="min-h-screen flex items-center justify-center p-4">
          <div className="max-w-2xl w-full">
            {/* 重试次数警告 */}
            {this.state.retryCount > 2 && (
              <Alert
                message="多次错误"
                description="应用程序已多次出现错误，建议刷新页面或联系技术支持。"
                type="warning"
                showIcon
                icon={<ExclamationCircleOutlined />}
                style={{ marginBottom: 24 }}
              />
            )}
            
            <Result
              status="500"
              title="应用程序出现错误"
              subTitle="抱歉，应用程序遇到了意外错误。请尝试刷新页面或返回首页。"
              icon={<BugOutlined />}
              extra={
                <Space wrap>
                  <Button
                    type="primary"
                    icon={<ReloadOutlined />}
                    onClick={this.handleReset}
                    disabled={this.state.retryCount > 5}
                  >
                    重试 {this.state.retryCount > 0 && `(${this.state.retryCount})`}
                  </Button>
                  <Button
                    icon={<ReloadOutlined />}
                    onClick={this.handleReload}
                  >
                    刷新页面
                  </Button>
                  <Button
                    icon={<HomeOutlined />}
                    onClick={this.handleGoHome}
                  >
                    返回首页
                  </Button>
                  {this.state.errorId && (
                    <Button
                      type="dashed"
                      onClick={this.handleReportError}
                    >
                      报告错误
                    </Button>
                  )}
                </Space>
              }
            >
              {/* 开发环境下显示详细错误信息 */}
              {process.env.NODE_ENV === 'development' && this.state.error && (
                <div className="mt-6">
                  <Collapse ghost>
                    <Panel header="错误详情（开发模式）" key="error-details">
                      <div className="text-left">
                        <Paragraph>
                          <Text strong>错误消息:</Text>
                          <br />
                          <Text code>{this.state.error.message}</Text>
                        </Paragraph>
                        
                        <Paragraph>
                          <Text strong>错误堆栈:</Text>
                          <br />
                          <Text code style={{ whiteSpace: 'pre-wrap', fontSize: '12px' }}>
                            {this.state.error.stack}
                          </Text>
                        </Paragraph>

                        {this.state.errorInfo && (
                          <Paragraph>
                            <Text strong>组件堆栈:</Text>
                            <br />
                            <Text code style={{ whiteSpace: 'pre-wrap', fontSize: '12px' }}>
                              {this.state.errorInfo.componentStack}
                            </Text>
                          </Paragraph>
                        )}
                      </div>
                    </Panel>
                  </Collapse>
                </div>
              )}
            </Result>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default GlobalErrorBoundary;