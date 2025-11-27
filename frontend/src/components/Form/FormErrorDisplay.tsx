import React from 'react';
import { Alert, List, Typography } from 'antd';
import { ExclamationCircleOutlined } from '@ant-design/icons';
import type { FormErrors } from '../../types/index';

const { Text } = Typography;

export interface FormErrorDisplayProps {
  errors: FormErrors;
  touched?: Record<string, boolean>;
  showOnlyTouched?: boolean;
  title?: string;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 表单错误显示组件
 * 统一显示表单验证错误信息
 */
export const FormErrorDisplay: React.FC<FormErrorDisplayProps> = ({
  errors,
  touched = {},
  showOnlyTouched = true,
  title = '请修正以下错误：',
  className = '',
  style,
}) => {
  // 过滤需要显示的错误
  const displayErrors = React.useMemo(() => {
    const errorEntries = Object.entries(errors);
    
    if (!showOnlyTouched) {
      return errorEntries;
    }

    return errorEntries.filter(([field]) => touched[field]);
  }, [errors, touched, showOnlyTouched]);

  // 如果没有错误，不渲染组件
  if (displayErrors.length === 0) {
    return null;
  }

  // 单个错误直接显示
  if (displayErrors.length === 1) {
    const [, errorMessage] = displayErrors[0];
    return (
      <Alert
        message={errorMessage}
        type="error"
        showIcon
        icon={<ExclamationCircleOutlined />}
        className={className}
        style={style}
      />
    );
  }

  // 多个错误显示为列表
  return (
    <Alert
      message={title}
      description={
        <List
          size="small"
          dataSource={displayErrors}
          renderItem={([field, errorMessage]) => (
            <List.Item>
              <Text type="danger">
                • {errorMessage}
              </Text>
            </List.Item>
          )}
        />
      }
      type="error"
      showIcon
      icon={<ExclamationCircleOutlined />}
      className={className}
      style={style}
    />
  );
};

export default FormErrorDisplay;