// User and Authentication Types - Matching Backend OpenAPI Schema
export interface User {
  user_id: string;
  username: string;
  email: string;
  status: string;
  created_at: string | null;
}

export interface UserLogin {
  username: string;
  password: string;
}

export interface UserRegistration {
  username: string;
  email: string;
  password: string;
}

export interface RefreshTokenRequest {
  refresh_token: string;
  username?: string | null;
}

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
}

export interface UserResponse {
  user_id: string;
  username: string;
  email: string;
  status: string;
  created_at: string | null;
}

// Legacy aliases for backward compatibility
export type LoginData = UserLogin;
export type RegisterData = UserRegistration;

// File Upload Types
export interface UploadResult {
  s3Path: string;
  cloudFrontUrl: string;
  size: number;
  contentType: string;
  reviewResult?: ReviewResult | null; // 审核结果
  isReviewing?: boolean; // 是否正在审核中
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

// Ad Review Types - Matching Backend OpenAPI Schema
export type StrictnessLevel = 'low' | 'medium' | 'high';
export type ReviewStatus = 'APPROVED' | 'REJECTED' | 'PENDING';

export interface AdContent {
  image: string; // S3 path or URL - 广告图片S3路径或URL
  category: string; // 广告类别，最大长度100字符
  strictness?: StrictnessLevel; // 审核严格程度，默认为medium
}

export interface AdReviewRequest {
  ad_content: AdContent; // 广告内容
}

export interface ReviewResult {
  review_id: string; // 审核ID
  status: ReviewStatus; // 审核状态
  reason?: string | null; // 审核理由
  confidence_score?: number | null; // 置信度分数 (0-1)
  reviewed_at: string; // 审核时间 (ISO 8601 format)
  user_id: string; // 提交用户ID
}

// Form Validation Types
export interface ValidationRule {
  required?: boolean;
  minLength?: number;
  maxLength?: number;
  pattern?: RegExp;
  message?: string;
  maxSize?: number; // For file validation
  allowedTypes?: string[]; // For file validation
  custom?: (value: any) => boolean | string; // Custom validation function
}

export interface ValidationRules {
  [key: string]: ValidationRule;
}

export interface FormErrors {
  [key: string]: string;
}

export interface ValidationResult {
  isValid: boolean;
  errors: FormErrors;
}

// Specific validation rules for different forms
export const USER_VALIDATION_RULES: ValidationRules = {
  username: {
    required: true,
    minLength: 3,
    maxLength: 50,
    pattern: /^[a-zA-Z0-9_]+$/,
    message: '用户名只能包含字母、数字和下划线，长度3-50个字符',
  },
  email: {
    required: true,
    pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
    message: '请输入有效的邮箱地址',
  },
  password: {
    required: true,
    minLength: 8,
    pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
    message: '密码至少8位，包含大小写字母、数字和特殊字符',
  },
  confirmPassword: {
    required: true,
    message: '密码确认不匹配',
  },
};

export const FILE_VALIDATION_RULES: ValidationRules = {
  file: {
    required: true,
    maxSize: 5 * 1024 * 1024, // 5MB
    allowedTypes: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'],
    message: '请选择有效的图片文件（JPG、PNG、GIF），大小不超过5MB',
  },
};

export const REVIEW_VALIDATION_RULES: ValidationRules = {
  category: {
    required: true,
    maxLength: 100,
    message: '请选择广告类别',
  },
  strictness: {
    required: true,
    message: '请选择审核严格程度',
  },
  image: {
    required: true,
    message: '请先上传图片',
  },
};

// API Response Types - Matching Backend Error Format
export interface ApiResponse<T = unknown> {
  data: T;
  message?: string;
  success: boolean;
}

export interface ValidationError {
  loc: (string | number)[]; // 错误位置
  msg: string; // 错误消息
  type: string; // 错误类型
}

export interface HTTPValidationError {
  detail: ValidationError[]; // 验证错误详情数组
}

export interface ApiError {
  message: string;
  status: number;
  code?: string;
  details?: unknown | HTTPValidationError;
}

// Standard HTTP error responses
export interface ErrorResponse {
  detail?: string | HTTPValidationError;
  message?: string;
}

// State Management Types
export interface AuthState {
  user: UserResponse | null;
  tokens: TokenResponse | null;
  isLoading: boolean;
  error: string | null;
  isAuthenticated: boolean;
  
  // Actions
  login: (data: UserLogin) => Promise<void>;
  register: (data: UserRegistration) => Promise<UserResponse>;
  logout: () => Promise<void>;
  refreshToken: () => Promise<TokenResponse>;
  clearError: () => void;
  setUser: (user: UserResponse) => void;
  setTokens: (tokens: TokenResponse) => void;
  initializeAuth: () => Promise<void>;
  checkAndRefreshToken: () => Promise<boolean>;
}

export interface UploadState {
  file: File | null;
  s3Path: string | null;
  previewUrl: string | null;
  progress: number;
  isUploading: boolean;
  error: string | null;
  
  // Actions
  setFile: (file: File) => void;
  uploadFile: () => Promise<UploadResult>;
  retryUpload: () => Promise<UploadResult>;
  clearUpload: () => void;
  clearError: () => void;
  setProgress: (progress: number) => void;
  setUploadResult: (result: UploadResult) => void;
  deleteUploadedFile: () => Promise<void>;
  resetFile: () => void;
  compressImage: (quality?: number) => Promise<File>;
  
  // Utility methods
  hasFileToUpload: () => boolean;
  hasUploadedFile: () => boolean;
  getFileInfo: () => any;
  validateCurrentFile: () => ValidationResult;
  getUploadHistory: () => any[];
  addToUploadHistory: (result: UploadResult) => void;
}

export interface ReviewState {
  currentReview: ReviewResult | null;
  reviewHistory: ReviewResult[];
  isReviewing: boolean;
  error: string | null;
  selectedCategory: string;
  selectedStrictness: StrictnessLevel;
  
  // Actions
  submitReview: (request: AdReviewRequest) => Promise<void>;
  loadHistory: () => Promise<void>;
  clearCurrentReview: () => void;
  clearError: () => void;
  setCategory: (category: string) => void;
  setStrictness: (strictness: StrictnessLevel) => void;
}

// Component Props Types
export interface LoginFormProps {
  onSuccess: () => void;
  onError: (error: string) => void;
  loading?: boolean;
}

export interface RegisterFormProps {
  onSuccess: () => void;
  onError: (error: string) => void;
  loading?: boolean;
}

export interface UploadAreaProps {
  onUploadStart: () => void;
  onUploadProgress: (progress: UploadProgress) => void;
  onUploadSuccess: (result: UploadResult) => void;
  onUploadError: (error: string) => void;
  disabled?: boolean;
  accept?: string;
  maxSize?: number;
}

export interface ImagePreviewProps {
  imageUrl: string;
  s3Path: string;
  onRemove: () => void;
  loading?: boolean;
  alt?: string;
}

export interface ReviewResultProps {
  result: ReviewResult | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}

export interface ReviewConfigProps {
  categories: string[];
  selectedCategory: string;
  selectedStrictness: StrictnessLevel;
  onCategoryChange: (category: string) => void;
  onStrictnessChange: (strictness: StrictnessLevel) => void;
  onSubmit: () => void;
  disabled?: boolean;
  loading?: boolean;
}

export interface LoadingSpinnerProps {
  size?: 'small' | 'default' | 'large';
  tip?: string;
  spinning?: boolean;
  children?: React.ReactNode;
}

export interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>;
}

// Service Interface Types
export interface AuthService {
  register(data: UserRegistration): Promise<UserResponse>;
  login(data: UserLogin): Promise<TokenResponse>;
  logout(): Promise<void>;
  refreshToken(refreshToken: string): Promise<TokenResponse>;
  getCurrentUser(): Promise<UserResponse>;
  isAuthenticated(): boolean;
}

export interface S3Service {
  uploadImage(file: File, onProgress?: (progress: UploadProgress) => void): Promise<UploadResult>;
  generatePreviewUrl(s3Path: string): string;
  deleteImage(s3Path: string): Promise<void>;
  validateFile(file: File): ValidationResult;
}

export interface APIService {
  reviewAd(request: AdReviewRequest): Promise<ReviewResult>;
  getReviewHistory(): Promise<ReviewResult[]>;
  getReviewById(id: string): Promise<ReviewResult>;
}

// Environment Configuration Types
export interface EnvironmentConfig {
  // API Configuration
  API_BASE_URL: string;
  API_TIMEOUT: number;
  
  // AWS Configuration
  AWS_REGION: string;
  AWS_S3_BUCKET: string;
  AWS_CLOUDFRONT_DOMAIN: string;
  AWS_ACCESS_KEY_ID: string;
  AWS_SECRET_ACCESS_KEY: string;
  
  // Application Configuration
  APP_NAME: string;
  APP_VERSION: string;
  DEBUG_MODE: boolean;
}

// Error Types
export enum ErrorType {
  NETWORK_ERROR = 'NETWORK_ERROR',
  AUTHENTICATION_ERROR = 'AUTHENTICATION_ERROR',
  VALIDATION_ERROR = 'VALIDATION_ERROR',
  UPLOAD_ERROR = 'UPLOAD_ERROR',
  API_ERROR = 'API_ERROR',
  PERMISSION_ERROR = 'PERMISSION_ERROR',
  TIMEOUT_ERROR = 'TIMEOUT_ERROR',
  FILE_ERROR = 'FILE_ERROR',
  UNKNOWN_ERROR = 'UNKNOWN_ERROR',
}

export interface AppError {
  type: ErrorType;
  message: string;
  details?: unknown;
  timestamp: Date;
  code?: string;
  statusCode?: number;
  retryable?: boolean;
}

export interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: React.ErrorInfo | null;
}

// HTTP Error Types
export interface HttpError extends Error {
  status: number;
  statusText: string;
  response?: {
    data: any;
    status: number;
    statusText: string;
    headers: Record<string, string>;
  };
}

// Validation Error Types
export interface FieldError {
  field: string;
  message: string;
  code?: string;
}

export interface ValidationErrorDetails {
  fields: FieldError[];
  general?: string[];
}

// Upload Error Types
export interface UploadError extends Error {
  code: 'FILE_TOO_LARGE' | 'INVALID_TYPE' | 'UPLOAD_FAILED' | 'NETWORK_ERROR';
  file?: File;
  progress?: number;
}

// Additional Frontend-Specific Types
export interface AppConfig {
  api: {
    baseUrl: string;
    timeout: number;
    retryAttempts: number;
    retryDelay: number;
  };
  aws: {
    region: string;
    s3Bucket: string;
    cloudFrontDomain: string;
    accessKeyId: string;
    secretAccessKey: string;
  };
  upload: {
    maxSize: number;
    minSize: number;
    allowedTypes: string[];
    allowedExtensions: string[];
    chunkSize: number;
    quality: number;
    maxWidth: number;
    maxHeight: number;
  };
  review: {
    categories: string[];
    strictnessLevels: Array<{
      value: StrictnessLevel;
      label: string;
      description: string;
    }>;
    defaultStrictness: StrictnessLevel;
    pollingInterval: number;
    maxRetryAttempts: number;
  };
}

// HTTP Request/Response Types
export interface RequestConfig {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  headers?: Record<string, string>;
  params?: Record<string, any>;
  data?: any;
  timeout?: number;
  retries?: number;
}

export interface ResponseData<T = any> {
  data: T;
  status: number;
  statusText: string;
  headers: Record<string, string>;
}

// Form State Management Types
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
}

// Notification Types
export interface Notification {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title?: string;
  message: string;
  duration?: number;
  closable?: boolean;
  action?: {
    label: string;
    onClick: () => void;
  };
}

// Route Types
export interface RouteConfig {
  path: string;
  component: React.ComponentType<any>;
  exact?: boolean;
  protected?: boolean;
  redirect?: string;
  meta?: {
    title?: string;
    description?: string;
    requiresAuth?: boolean;
    roles?: string[];
  };
}

// Theme Types
export interface ThemeConfig {
  colors: {
    primary: string;
    secondary: string;
    success: string;
    warning: string;
    error: string;
    info: string;
    background: string;
    surface: string;
    text: {
      primary: string;
      secondary: string;
      disabled: string;
    };
  };
  spacing: {
    xs: string;
    sm: string;
    md: string;
    lg: string;
    xl: string;
  };
  breakpoints: {
    mobile: number;
    tablet: number;
    desktop: number;
  };
  typography: {
    fontFamily: string;
    fontSize: {
      xs: string;
      sm: string;
      md: string;
      lg: string;
      xl: string;
    };
    fontWeight: {
      light: number;
      normal: number;
      medium: number;
      bold: number;
    };
  };
}

// Utility Types
export type DeepPartial<T> = {
  [P in keyof T]?: T[P] extends object ? DeepPartial<T[P]> : T[P];
};

export type Optional<T, K extends keyof T> = Omit<T, K> & Partial<Pick<T, K>>;

export type RequiredFields<T, K extends keyof T> = T & Required<Pick<T, K>>;

export type AsyncState<T> = {
  data: T | null;
  loading: boolean;
  error: string | null;
};

export type PaginatedResponse<T> = {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
};

export type SortOrder = 'asc' | 'desc';

export type SortConfig<T> = {
  field: keyof T;
  order: SortOrder;
};

export type FilterConfig<T> = {
  [K in keyof T]?: T[K] | T[K][] | { min?: T[K]; max?: T[K] };
};

// Re-export environment types
export type { ImportMetaEnv, ImportMeta, RuntimeConfig } from './env';
export { validateEnvironment } from './env';
