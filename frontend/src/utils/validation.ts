import type { ValidationRule, FormErrors, ValidationResult } from '../types/index';
import { UPLOAD_CONFIG, ERROR_MESSAGES } from './constants';

// Re-export validation rules from types for convenience
export { USER_VALIDATION_RULES, FILE_VALIDATION_RULES } from '../types';

// Validate a single field
export const validateField = (
  value: any,
  rule: ValidationRule,
  compareValue?: any
): string | null => {
  // Handle different value types
  const stringValue = typeof value === 'string' ? value : String(value || '');
  
  if (rule.required && (!value || stringValue.trim() === '')) {
    return rule.message || '此字段为必填项';
  }

  if (stringValue && rule.minLength && stringValue.length < rule.minLength) {
    return rule.message || `最少需要${rule.minLength}个字符`;
  }

  if (stringValue && rule.maxLength && stringValue.length > rule.maxLength) {
    return rule.message || `最多允许${rule.maxLength}个字符`;
  }

  if (stringValue && rule.pattern && !rule.pattern.test(stringValue)) {
    return rule.message || '格式不正确';
  }

  // File-specific validations
  if (value instanceof File) {
    if (rule.maxSize && value.size > rule.maxSize) {
      return rule.message || ERROR_MESSAGES.FILE_TOO_LARGE;
    }

    if (rule.allowedTypes && !rule.allowedTypes.includes(value.type)) {
      return rule.message || ERROR_MESSAGES.FILE_TYPE_NOT_SUPPORTED;
    }
  }

  // Custom validation function
  if (rule.custom) {
    const customResult = rule.custom(value);
    if (typeof customResult === 'string') {
      return customResult;
    }
    if (customResult === false) {
      return rule.message || '验证失败';
    }
  }

  // Special case for password confirmation
  if (compareValue !== undefined && value !== compareValue) {
    return '两次输入的密码不一致';
  }

  return null;
};

// Validate multiple fields
export const validateForm = (
  data: Record<string, any>,
  rules: Record<string, ValidationRule>
): ValidationResult => {
  const errors: FormErrors = {};

  Object.keys(rules).forEach((field) => {
    const value = data[field];
    const rule = rules[field];

    // Special handling for confirmPassword
    let compareValue: any;
    if (field === 'confirmPassword') {
      compareValue = data.password;
    }

    const error = validateField(value, rule, compareValue);
    if (error) {
      errors[field] = error;
    }
  });

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

// File validation with comprehensive checks
export const validateFile = (file: File): ValidationResult => {
  const errors: FormErrors = {};

  // Check file type
  if (!UPLOAD_CONFIG.ALLOWED_TYPES.includes(file.type as any)) {
    errors.type = ERROR_MESSAGES.FILE_TYPE_NOT_SUPPORTED;
  }

  // Check file size
  if (file.size > UPLOAD_CONFIG.MAX_SIZE) {
    errors.size = ERROR_MESSAGES.FILE_TOO_LARGE;
  }

  if (file.size < UPLOAD_CONFIG.MIN_SIZE) {
    errors.size = '文件大小不能小于 1KB';
  }

  // Check file name
  if (!file.name || file.name.trim() === '') {
    errors.name = '文件名不能为空';
  }

  // Check file extension
  const extension = file.name.toLowerCase().substring(file.name.lastIndexOf('.'));
  if (!UPLOAD_CONFIG.ALLOWED_EXTENSIONS.includes(extension as any)) {
    errors.extension = `不支持的文件扩展名: ${extension}`;
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

// Simple file validation that returns error message (backward compatibility)
export const validateFileSimple = (file: File): string | null => {
  const result = validateFile(file);
  if (!result.isValid) {
    return Object.values(result.errors)[0] || ERROR_MESSAGES.VALIDATION_ERROR;
  }
  return null;
};

// Check if form has errors
export const hasFormErrors = (errors: FormErrors): boolean => {
  return Object.keys(errors).length > 0;
};

// Get first error message
export const getFirstError = (errors: FormErrors): string | null => {
  const keys = Object.keys(errors);
  return keys.length > 0 ? errors[keys[0]] : null;
};

// Get all error messages as array
export const getAllErrors = (errors: FormErrors): string[] => {
  return Object.values(errors);
};

// Validate email format specifically
export const isValidEmail = (email: string): boolean => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// Validate password strength
export const validatePasswordStrength = (password: string): {
  isValid: boolean;
  score: number;
  feedback: string[];
} => {
  const feedback: string[] = [];
  let score = 0;

  if (password.length >= 8) {
    score += 1;
  } else {
    feedback.push('密码至少需要8个字符');
  }

  if (/[a-z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('需要包含小写字母');
  }

  if (/[A-Z]/.test(password)) {
    score += 1;
  } else {
    feedback.push('需要包含大写字母');
  }

  if (/\d/.test(password)) {
    score += 1;
  } else {
    feedback.push('需要包含数字');
  }

  if (/[@$!%*?&]/.test(password)) {
    score += 1;
  } else {
    feedback.push('需要包含特殊字符 (@$!%*?&)');
  }

  return {
    isValid: score >= 4,
    score,
    feedback,
  };
};

// Validate username format
export const isValidUsername = (username: string): boolean => {
  const usernameRegex = /^[a-zA-Z0-9_]+$/;
  return usernameRegex.test(username) && username.length >= 3 && username.length <= 50;
};

// Validate category selection
export const isValidCategory = (category: string, allowedCategories: string[]): boolean => {
  return allowedCategories.includes(category);
};

// Validate strictness level
export const isValidStrictness = (strictness: string): strictness is 'low' | 'medium' | 'high' => {
  return ['low', 'medium', 'high'].includes(strictness);
};

// Validate file size in human readable format
export const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Validate image dimensions
export const validateImageDimensions = (
  file: File,
  maxWidth?: number,
  maxHeight?: number
): Promise<ValidationResult> => {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    
    img.onload = () => {
      URL.revokeObjectURL(url);
      const errors: FormErrors = {};
      
      if (maxWidth && img.width > maxWidth) {
        errors.width = `图片宽度不能超过 ${maxWidth}px，当前为 ${img.width}px`;
      }
      
      if (maxHeight && img.height > maxHeight) {
        errors.height = `图片高度不能超过 ${maxHeight}px，当前为 ${img.height}px`;
      }
      
      resolve({
        isValid: Object.keys(errors).length === 0,
        errors,
      });
    };
    
    img.onerror = () => {
      URL.revokeObjectURL(url);
      resolve({
        isValid: false,
        errors: { image: '无法读取图片文件' },
      });
    };
    
    img.src = url;
  });
};

// Validate review request data
export const validateReviewRequest = (data: {
  image?: string;
  category?: string;
  strictness?: string;
}): ValidationResult => {
  const errors: FormErrors = {};
  
  if (!data.image || data.image.trim() === '') {
    errors.image = '请先上传图片';
  }
  
  if (!data.category || data.category.trim() === '') {
    errors.category = '请选择广告类别';
  }
  
  if (!data.strictness || !isValidStrictness(data.strictness)) {
    errors.strictness = '请选择有效的审核严格程度';
  }
  
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
};

// Sanitize input to prevent XSS
export const sanitizeInput = (input: string): string => {
  return input
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
    .replace(/\//g, '&#x2F;');
};

// Validate URL format
export const isValidUrl = (url: string): boolean => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

// Validate S3 path format
export const isValidS3Path = (path: string): boolean => {
  const s3PathRegex = /^s3:\/\/[a-z0-9.-]+\/.*$/;
  return s3PathRegex.test(path);
};

// Validate CloudFront URL format
export const isValidCloudFrontUrl = (url: string): boolean => {
  const cloudFrontRegex = /^https:\/\/[a-z0-9.-]+\.cloudfront\.net\/.*$/;
  return cloudFrontRegex.test(url);
};
