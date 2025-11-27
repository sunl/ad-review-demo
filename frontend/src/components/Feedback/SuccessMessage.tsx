import React from 'react';
import { Alert, Button } from 'antd';
import { CheckCircleOutlined } from '@ant-design/icons';

export interface SuccessMessageProps {
  message: string;
  description?: string;
  showIcon?: boolean;
  closable?: boolean;
  onClose?: () => void;
  action?: {
    text: string;
    onClick: () => void;
  };
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 成功提示组件
 * 显示操作成功的反馈信息
 */
export const SuccessMessage: React.FC<SuccessMessageProps> = ({
  message,
  description,
  showIcon = true,
  closable = false,
  onClose,
  action,
  className = '',
  style,
}) => {
  // 构建操作按钮
  const actionButton = action ? (
    <Button
      size="small"
      type="text"
      onClick={action.onClick}
    >
      {action.text}
    </Button>
  ) : undefined;

  return (
    <Alert
      message={message}
      description={description}
      type="success"
      showIcon={showIcon}
      closable={closable}
      onClose={onClose}
      action={actionButton}
      className={className}
      style={style}
      icon={<CheckCircleOutlined />}
    />
  );
};

export default SuccessMessage;