import React from 'react';
import { Form, Input } from 'antd';
import { EyeInvisibleOutlined, EyeTwoTone } from '@ant-design/icons';

export interface FormFieldProps {
  name: string;
  label?: string;
  error?: string;
  touched?: boolean;
  required?: boolean;
  type?: 'text' | 'email' | 'password' | 'number' | 'tel' | 'url';
  placeholder?: string;
  help?: string;
  onChange?: (value: string) => void;
  onBlur?: () => void;
  // 常用的 Input 属性
  value?: string;
  disabled?: boolean;
  size?: 'small' | 'middle' | 'large';
  prefix?: React.ReactNode;
  suffix?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  maxLength?: number;
  showCount?: boolean;
  allowClear?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 表单字段组件
 * 提供统一的表单字段样式和验证错误显示
 */
export const FormField: React.FC<FormFieldProps> = ({
  name,
  label,
  error,
  touched,
  required = false,
  type = 'text',
  placeholder,
  help,
  onChange,
  onBlur,
  className = '',
  style,
  ...inputProps
}) => {
  // 处理输入变化
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (onChange) {
      onChange(e.target.value);
    }
  };

  // 处理失焦事件
  const handleBlur = () => {
    if (onBlur) {
      onBlur();
    }
  };

  // 确定验证状态
  const validateStatus = touched && error ? 'error' : '';
  const hasFeedback = touched && (error || !error);

  // 渲染输入组件
  const renderInput = () => {
    if (type === 'password') {
      return (
        <Input.Password
          {...inputProps}
          placeholder={placeholder}
          onChange={handleChange}
          onBlur={handleBlur}
          iconRender={(visible) => (visible ? <EyeTwoTone /> : <EyeInvisibleOutlined />)}
        />
      );
    }

    return (
      <Input
        {...inputProps}
        type={type}
        placeholder={placeholder}
        onChange={handleChange}
        onBlur={handleBlur}
      />
    );
  };

  return (
    <Form.Item
      label={label}
      required={required}
      validateStatus={validateStatus}
      help={touched && error ? error : help}
      hasFeedback={hasFeedback}
      className={className}
      style={style}
    >
      {renderInput()}
    </Form.Item>
  );
};

export default FormField;