import React from 'react';
import { Button } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';

export interface FormSubmitButtonProps {
  loading?: boolean;
  disabled?: boolean;
  isValid?: boolean;
  isDirty?: boolean;
  requireDirty?: boolean;
  loadingText?: string;
  children: React.ReactNode;
  type?: 'primary' | 'default' | 'dashed' | 'link' | 'text';
  size?: 'small' | 'middle' | 'large';
  htmlType?: 'button' | 'submit' | 'reset';
  onClick?: () => void;
  className?: string;
  style?: React.CSSProperties;
  icon?: React.ReactNode;
}

/**
 * 表单提交按钮组件
 * 根据表单状态自动管理按钮的可用性和加载状态
 */
export const FormSubmitButton: React.FC<FormSubmitButtonProps> = ({
  loading = false,
  disabled = false,
  isValid = true,
  isDirty = false,
  requireDirty = false,
  loadingText = '提交中...',
  children,
  ...buttonProps
}) => {
  // 计算按钮是否应该被禁用
  const isDisabled = React.useMemo(() => {
    if (disabled || loading) {
      return true;
    }

    if (!isValid) {
      return true;
    }

    if (requireDirty && !isDirty) {
      return true;
    }

    return false;
  }, [disabled, loading, isValid, isDirty, requireDirty]);

  return (
    <Button
      {...buttonProps}
      type={buttonProps.type || 'primary'}
      htmlType={buttonProps.htmlType || 'submit'}
      loading={loading}
      disabled={isDisabled}
      icon={loading ? <LoadingOutlined /> : buttonProps.icon}
    >
      {loading ? loadingText : children}
    </Button>
  );
};

export default FormSubmitButton;