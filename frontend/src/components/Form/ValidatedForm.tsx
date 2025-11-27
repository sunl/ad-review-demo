import React from 'react';
import { Form } from 'antd';
import { useFormValidation } from './useFormValidation';
import { FormErrorDisplay } from './FormErrorDisplay';
import type { ValidationRules } from '../../types';

export interface ValidatedFormProps<T extends Record<string, any>> {
  initialValues: T;
  validationRules?: ValidationRules;
  validateOnChange?: boolean;
  validateOnBlur?: boolean;
  showErrorSummary?: boolean;
  onSubmit?: (values: T) => void | Promise<void>;
  onValuesChange?: (values: T, changedValues: Partial<T>) => void;
  children: (
    formState: ReturnType<typeof useFormValidation<T>>[0],
    formActions: ReturnType<typeof useFormValidation<T>>[1]
  ) => React.ReactNode;
  // 常用的 Form 属性
  layout?: 'horizontal' | 'vertical' | 'inline';
  size?: 'small' | 'middle' | 'large';
  disabled?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * 验证表单组件
 * 集成表单验证逻辑，提供render props模式的表单构建
 */
export function ValidatedForm<T extends Record<string, any>>({
  initialValues,
  validationRules,
  validateOnChange = true,
  validateOnBlur = true,
  showErrorSummary = true,
  onSubmit,
  onValuesChange,
  children,
  ...formProps
}: ValidatedFormProps<T>) {
  const [formState, formActions] = useFormValidation<T>({
    initialValues,
    validationRules,
    validateOnChange,
    validateOnBlur,
    onSubmit,
  });

  // 处理表单提交
  const handleFinish = async () => {
    const isValid = formActions.validate();
    if (isValid && onSubmit) {
      formActions.setSubmitting(true);
      try {
        await onSubmit(formState.values);
      } catch (error) {
        console.error('Form submission error:', error);
      } finally {
        formActions.setSubmitting(false);
      }
    }
  };

  // 处理表单提交失败
  const handleFinishFailed = (errorInfo: any) => {
    console.warn('Form validation failed:', errorInfo);
  };

  // 处理值变化
  React.useEffect(() => {
    if (onValuesChange) {
      onValuesChange(formState.values, formState.values);
    }
  }, [formState.values, onValuesChange]);

  return (
    <Form
      {...formProps}
      layout={formProps.layout || 'vertical'}
      onFinish={handleFinish}
      onFinishFailed={handleFinishFailed}
      initialValues={initialValues}
    >
      {/* 错误摘要显示 */}
      {showErrorSummary && (
        <FormErrorDisplay
          errors={formState.errors}
          touched={formState.touched}
          className="mb-4"
        />
      )}

      {/* 渲染表单内容 */}
      {children(formState, formActions)}
    </Form>
  );
}

export default ValidatedForm;