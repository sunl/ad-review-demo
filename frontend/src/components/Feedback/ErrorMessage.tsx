import React from 'react';
import { Alert, Button, Space } from 'antd';
import { ExclamationCircleOutlined, ReloadOutlined } from '@ant-design/icons';

export interface ErrorMessageProps {
  message: string;
  description?: string;
  type?: 'error' | 'warning';
  showIcon?: boolean;
  closable?: boolean;
  onClose?: () => void;
  onRetry?: () => void;
  retryText?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 错误提示组件
 * 显示用户友好的错误信息，支持重试功能
 */
export const ErrorMessage: React.FC<ErrorMessageProps> = ({
  message,
  description,
  type = 'error',
  showIcon = true,
  closable = false,
  onClose,
  onRetry,
  retryText = '重试',
  className = '',
  style,
}) => {
  // 构建操作按钮
  const action = onRetry ? (
    <Button
      size="small"
      type="text"
      icon={<ReloadOutlined />}
      onClick={onRetry}
    >
      {retryText}
    </Button>
  ) : undefined;

  return (
    <Alert
      message={message}
      description={description}
      type={type}
      showIcon={showIcon}
      closable={closable}
      onClose={onClose}
      action={action}
      className={className}
      style={style}
      icon={<ExclamationCircleOutlined />}
    />
  );
};

export default ErrorMessage;