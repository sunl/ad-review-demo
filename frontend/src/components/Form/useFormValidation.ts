import { useState, useCallback, useMemo } from 'react';
import type { ValidationRules, FormErrors } from '../../types/index';
import { validateField, validateForm } from '../../utils/validation';

export interface FormState<T = Record<string, any>> {
  values: T;
  errors: FormErrors;
  touched: Record<keyof T, boolean>;
  isSubmitting: boolean;
  isValid: boolean;
  isDirty: boolean;
}

export interface FormActions<T = Record<string, any>> {
  setValue: (field: keyof T, value: any) => void;
  setValues: (values: Partial<T>) => void;
  setError: (field: keyof T, error: string) => void;
  setErrors: (errors: Partial<FormErrors>) => void;
  clearError: (field: keyof T) => void;
  clearErrors: () => void;
  setTouched: (field: keyof T, touched?: boolean) => void;
  setSubmitting: (submitting: boolean) => void;
  reset: () => void;
  validate: () => boolean;
  validateField: (field: keyof T) => boolean;
}

export interface UseFormValidationOptions<T> {
  initialValues: T;
  validationRules?: ValidationRules;
  validateOnChange?: boolean;
  validateOnBlur?: boolean;
  onSubmit?: (values: T) => void | Promise<void>;
}

/**
 * 表单验证Hook
 * 提供完整的表单状态管理和实时验证功能
 */
export function useFormValidation<T extends Record<string, any>>({
  initialValues,
  validationRules = {},
  validateOnChange = true,
  validateOnBlur = true,
  onSubmit,
}: UseFormValidationOptions<T>): [FormState<T>, FormActions<T>] {
  const [values, setValuesState] = useState<T>(initialValues);
  const [errors, setErrorsState] = useState<FormErrors>({});
  const [touched, setTouchedState] = useState<Record<keyof T, boolean>>({} as Record<keyof T, boolean>);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // 计算派生状态
  const isValid = useMemo(() => {
    // 对于登录表单，如果字段有值就认为是有效的（简化验证）
    const hasRequiredFields = Object.keys(validationRules).every(field => {
      const rule = validationRules[field];
      const value = values[field as keyof T];
      
      // 如果字段是必填的，检查是否有值
      if (rule.required) {
        return value && String(value).trim() !== '';
      }
      
      return true;
    });
    
    // 同时检查是否有验证错误
    return Object.keys(errors).length === 0 && hasRequiredFields;
  }, [errors, values, validationRules]);

  const isDirty = useMemo(() => {
    return Object.keys(values).some(key => values[key] !== initialValues[key]);
  }, [values, initialValues]);

  // 验证单个字段
  const validateSingleField = useCallback((field: keyof T): boolean => {
    const fieldName = String(field);
    const fieldValue = values[field];
    const fieldRules = validationRules[fieldName];

    if (!fieldRules) {
      return true;
    }

    const result = validateField(fieldValue, fieldRules, fieldName);
    
    if (result.isValid) {
      setErrorsState(prev => {
        const newErrors = { ...prev };
        delete newErrors[fieldName];
        return newErrors;
      });
      return true;
    } else {
      setErrorsState(prev => ({
        ...prev,
        [fieldName]: result.error || '验证失败',
      }));
      return false;
    }
  }, [values, validationRules]);

  // 验证整个表单
  const validateAllFields = useCallback((): boolean => {
    const result = validateForm(values, validationRules);
    setErrorsState(result.errors);
    return result.isValid;
  }, [values, validationRules]);

  // 设置单个字段值
  const setValue = useCallback((field: keyof T, value: any) => {
    setValuesState(prev => ({
      ...prev,
      [field]: value,
    }));

    // 实时验证
    if (validateOnChange && touched[field]) {
      setTimeout(() => validateSingleField(field), 0);
    }
  }, [validateOnChange, touched, validateSingleField]);

  // 设置多个字段值
  const setValues = useCallback((newValues: Partial<T>) => {
    setValuesState(prev => ({
      ...prev,
      ...newValues,
    }));

    // 实时验证已触摸的字段
    if (validateOnChange) {
      setTimeout(() => {
        Object.keys(newValues).forEach(field => {
          if (touched[field as keyof T]) {
            validateSingleField(field as keyof T);
          }
        });
      }, 0);
    }
  }, [validateOnChange, touched, validateSingleField]);

  // 设置单个字段错误
  const setError = useCallback((field: keyof T, error: string) => {
    setErrorsState(prev => ({
      ...prev,
      [String(field)]: error,
    }));
  }, []);

  // 设置多个字段错误
  const setErrors = useCallback((newErrors: Partial<FormErrors>) => {
    setErrorsState(prev => ({
      ...prev,
      ...newErrors,
    }));
  }, []);

  // 清除单个字段错误
  const clearError = useCallback((field: keyof T) => {
    setErrorsState(prev => {
      const newErrors = { ...prev };
      delete newErrors[String(field)];
      return newErrors;
    });
  }, []);

  // 清除所有错误
  const clearErrors = useCallback(() => {
    setErrorsState({});
  }, []);

  // 设置字段触摸状态
  const setTouched = useCallback((field: keyof T, isTouched: boolean = true) => {
    setTouchedState(prev => ({
      ...prev,
      [field]: isTouched,
    }));

    // 失焦验证
    if (validateOnBlur && isTouched) {
      setTimeout(() => validateSingleField(field), 0);
    }
  }, [validateOnBlur, validateSingleField]);

  // 设置提交状态
  const setSubmitting = useCallback((submitting: boolean) => {
    setIsSubmitting(submitting);
  }, []);

  // 重置表单
  const reset = useCallback(() => {
    setValuesState(initialValues);
    setErrorsState({});
    setTouchedState({} as Record<keyof T, boolean>);
    setIsSubmitting(false);
  }, [initialValues]);

  // 表单提交处理
  const handleSubmit = useCallback(async () => {
    // 标记所有字段为已触摸
    const allTouched = Object.keys(initialValues).reduce((acc, key) => {
      acc[key as keyof T] = true;
      return acc;
    }, {} as Record<keyof T, boolean>);
    setTouchedState(allTouched);

    // 验证表单
    const isFormValid = validateAllFields();
    
    if (!isFormValid || !onSubmit) {
      return false;
    }

    setIsSubmitting(true);
    
    try {
      await onSubmit(values);
      return true;
    } catch (error) {
      console.error('Form submission error:', error);
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }, [initialValues, validateAllFields, onSubmit, values]);

  const formState: FormState<T> = {
    values,
    errors,
    touched,
    isSubmitting,
    isValid,
    isDirty,
  };

  const formActions: FormActions<T> = {
    setValue,
    setValues,
    setError,
    setErrors,
    clearError,
    clearErrors,
    setTouched,
    setSubmitting,
    reset,
    validate: validateAllFields,
    validateField: validateSingleField,
  };

  return [formState, formActions];
}

export default useFormValidation;