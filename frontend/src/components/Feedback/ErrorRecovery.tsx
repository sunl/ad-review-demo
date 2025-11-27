import React, { useState, useEffect } from 'react';
import { Card, Button, Space, Progress, Typography, Alert } from 'antd';
import { ReloadOutlined, CheckCircleOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import { AppError } from '../../types';
import { errorService } from '../../services/errorService';
import { useErrorHandler } from '../../hooks/useErrorHandler';

const { Title, Text } = Typography;

export interface ErrorRecoveryProps {
  error: AppError;
  onRecovered?: () => void;
  onFailed?: () => void;
  autoRecover?: boolean;
  showProgress?: boolean;
  className?: string;
}

/**
 * 错误恢复组件
 * 提供自动和手动错误恢复功能
 */
export const ErrorRecovery: React.FC<ErrorRecoveryProps> = ({
  error,
  onRecovered,
  onFailed,
  autoRecover = true,
  showProgress = true,
  className = '',
}) => {
  const [isRecovering, setIsRecovering] = useState(false);
  const [recoveryProgress, setRecoveryProgress] = useState(0);
  const [recoveryStatus, setRecoveryStatus] = useState<'idle' | 'recovering' | 'success' | 'failed'>('idle');
  const [recoveryMessage, setRecoveryMessage] = useState('');
  
  const { recoverFromError } = useErrorHandler();

  // 自动恢复
  useEffect(() => {
    if (autoRecover && recoveryStatus === 'idle') {
      handleRecovery();
    }
  }, [autoRecover, recoveryStatus]);

  const handleRecovery = async () => {
    setIsRecovering(true);
    setRecoveryStatus('recovering');
    setRecoveryProgress(0);
    setRecoveryMessage('正在尝试恢复...');

    try {
      // 模拟恢复进度
      const progressInterval = setInterval(() => {
        setRecoveryProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      const recovered = await recoverFromError(error);

      clearInterval(progressInterval);
      setRecoveryProgress(100);

      if (recovered) {
        setRecoveryStatus('success');
        setRecoveryMessage('问题已成功解决！');
        onRecovered?.();
      } else {
        setRecoveryStatus('failed');
        setRecoveryMessage('自动恢复失败，请尝试手动操作');
        onFailed?.();
      }
    } catch (recoveryError) {
      setRecoveryStatus('failed');
      setRecoveryMessage('恢复过程中出现错误');
      onFailed?.();
    } finally {
      setIsRecovering(false);
    }
  };

  const handleManualRecovery = () => {
    const recoveryActions = errorService.getRecoveryActions(error);
    const primaryAction = recoveryActions.find(action => action.primary);
    
    if (primaryAction) {
      primaryAction.action();
    }
  };

  const getStatusIcon = () => {
    switch (recoveryStatus) {
      case 'success':
        return <CheckCircleOutlined style={{ color: '#52c41a', fontSize: 24 }} />;
      case 'failed':
        return <ExclamationCircleOutlined style={{ color: '#f5222d', fontSize: 24 }} />;
      default:
        return <ReloadOutlined spin={isRecovering} style={{ fontSize: 24 }} />;
    }
  };

  const getStatusColor = () => {
    switch (recoveryStatus) {
      case 'success':
        return '#52c41a';
      case 'failed':
        return '#f5222d';
      case 'recovering':
        return '#1890ff';
      default:
        return '#d9d9d9';
    }
  };

  const recoveryActions = errorService.getRecoveryActions(error);
  const userMessage = errorService.getUserFriendlyMessage(error);

  return (
    <Card className={`error-recovery ${className}`} size="small">
      <div style={{ textAlign: 'center', padding: '16px 0' }}>
        {getStatusIcon()}
        
        <Title level={4} style={{ marginTop: 16, marginBottom: 8 }}>
          {recoveryStatus === 'success' ? '恢复成功' : 
           recoveryStatus === 'failed' ? '恢复失败' : 
           isRecovering ? '正在恢复' : '系统错误'}
        </Title>

        <Text type="secondary" style={{ display: 'block', marginBottom: 16 }}>
          {recoveryMessage || userMessage}
        </Text>

        {showProgress && isRecovering && (
          <Progress
            percent={recoveryProgress}
            strokeColor={getStatusColor()}
            style={{ marginBottom: 16 }}
          />
        )}

        {recoveryStatus === 'failed' && (
          <Alert
            message="自动恢复失败"
            description="请尝试以下手动操作来解决问题"
            type="warning"
            showIcon
            style={{ marginBottom: 16, textAlign: 'left' }}
          />
        )}

        <Space wrap>
          {recoveryStatus !== 'success' && (
            <Button
              type="primary"
              icon={<ReloadOutlined />}
              loading={isRecovering}
              onClick={handleRecovery}
              disabled={recoveryStatus === 'recovering'}
            >
              {isRecovering ? '恢复中...' : '重试恢复'}
            </Button>
          )}

          {recoveryActions.map((action, index) => (
            <Button
              key={index}
              type={action.primary ? 'primary' : 'default'}
              onClick={action.action}
              disabled={isRecovering}
            >
              {action.label}
            </Button>
          ))}
        </Space>

        {process.env.NODE_ENV === 'development' && (
          <details style={{ marginTop: 16, textAlign: 'left' }}>
            <summary style={{ cursor: 'pointer', color: '#666' }}>
              错误详情（开发模式）
            </summary>
            <pre style={{ 
              background: '#f5f5f5', 
              padding: 8, 
              borderRadius: 4, 
              fontSize: 12,
              marginTop: 8,
              overflow: 'auto'
            }}>
              {JSON.stringify(error, null, 2)}
            </pre>
          </details>
        )}
      </div>
    </Card>
  );
};

export default ErrorRecovery;