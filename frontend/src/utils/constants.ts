// API Configuration
export const API_CONFIG = {
  BASE_URL: import.meta.env.VITE_API_BASE_URL || '',
  TIMEOUT: parseInt(import.meta.env.VITE_API_TIMEOUT) || 30000,
  RETRY_ATTEMPTS: 1, // 减少重试次数，避免反复请求
  RETRY_DELAY: 2000, // milliseconds - 增加重试间隔
  ENDPOINTS: {
    AUTH: {
      REGISTER: '/api/v1/auth/register',
      LOGIN: '/api/v1/auth/login',
      LOGOUT: '/api/v1/auth/logout',
      REFRESH: '/api/v1/auth/refresh',
      PROFILE: '/api/v1/auth/profile',
    },
    ADS: {
      REVIEW: '/api/v1/ads/review',
    },
    HEALTH: {
      ROOT: '/',
      HEALTH: '/health',
      STATUS: '/status',
      METRICS: '/metrics',
    },
  },
} as const;

// AWS Configuration
export const AWS_CONFIG = {
  IMAGE_DOMAIN: import.meta.env.VITE_AWS_IMAGE_DOMAIN || '',
} as const;

// Application Configuration
export const APP_CONFIG = {
  NAME: import.meta.env.VITE_APP_NAME || 'Ad Review Frontend',
  VERSION: import.meta.env.VITE_APP_VERSION || '1.0.0',
  DEBUG_MODE: import.meta.env.VITE_DEBUG_MODE === 'true',
} as const;

// File Upload Configuration
export const UPLOAD_CONFIG = {
  MAX_SIZE: 5 * 1024 * 1024, // 5MB
  MIN_SIZE: 1024, // 1KB minimum
  ALLOWED_TYPES: ['image/jpeg', 'image/jpg', 'image/png', 'image/gif'],
  ALLOWED_EXTENSIONS: ['.jpg', '.jpeg', '.png', '.gif'],
  CHUNK_SIZE: 1024 * 1024, // 1MB chunks for large file uploads
  QUALITY: 0.8, // Image compression quality
  MAX_WIDTH: 2048, // Maximum image width for compression
  MAX_HEIGHT: 2048, // Maximum image height for compression
} as const;

// Ad Review Configuration
export const REVIEW_CONFIG = {
  CATEGORIES: [
    '电饭煲',
    '手机',
    '笔记本电脑',
    '服装',
    '化妆品',
    '食品',
    '家具',
    '汽车',
    '其他',
  ],
  STRICTNESS_LEVELS: [
    { value: 'low' as const, label: '低', description: '宽松审核，允许更多创意表达' },
    { value: 'medium' as const, label: '中', description: '标准审核，平衡创意与规范' },
    { value: 'high' as const, label: '高', description: '严格审核，确保完全合规' },
  ],
  DEFAULT_STRICTNESS: 'medium' as const,
  POLLING_INTERVAL: 2000, // milliseconds for checking review status
  MAX_RETRY_ATTEMPTS: 3,
  CONFIDENCE_THRESHOLD: {
    HIGH: 0.8,
    MEDIUM: 0.6,
    LOW: 0.4,
  },
  STATUS_COLORS: {
    APPROVED: '#52c41a',
    REJECTED: '#f5222d',
    PENDING: '#faad14',
  },
} as const;

// Local Storage Keys
export const STORAGE_KEYS = {
  ACCESS_TOKEN: 'ad_review_access_token',
  REFRESH_TOKEN: 'ad_review_refresh_token',
  USER_INFO: 'ad_review_user_info',
  AUTH_STATE: 'ad_review_auth_state',
  THEME: 'ad_review_theme',
  LANGUAGE: 'ad_review_language',
  UPLOAD_HISTORY: 'ad_review_upload_history',
  REVIEW_HISTORY: 'ad_review_review_history',
} as const;

// Route Paths
export const ROUTES = {
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/',
  PROFILE: '/profile',
  HISTORY: '/history',
  NOT_FOUND: '/404',
} as const;

// UI Configuration
export const UI_CONFIG = {
  DEBOUNCE_DELAY: 300, // milliseconds
  ANIMATION_DURATION: 200, // milliseconds
  NOTIFICATION_DURATION: 4000, // milliseconds
  LOADING_DELAY: 200, // milliseconds before showing loading spinner
  BREAKPOINTS: {
    MOBILE: 768,
    TABLET: 1024,
    DESKTOP: 1200,
  },
  THEME: {
    PRIMARY_COLOR: '#1890ff',
    SUCCESS_COLOR: '#52c41a',
    WARNING_COLOR: '#faad14',
    ERROR_COLOR: '#f5222d',
  },
} as const;

// Error Messages
export const ERROR_MESSAGES = {
  NETWORK_ERROR: '网络连接失败，请检查网络设置',
  AUTHENTICATION_ERROR: '认证失败，请重新登录',
  VALIDATION_ERROR: '输入数据格式不正确',
  UPLOAD_ERROR: '文件上传失败，请重试',
  API_ERROR: '服务器错误，请稍后重试',
  UNKNOWN_ERROR: '未知错误，请联系技术支持',
  FILE_TOO_LARGE: '文件大小超过限制',
  FILE_TYPE_NOT_SUPPORTED: '不支持的文件类型',
  TOKEN_EXPIRED: '登录已过期，请重新登录',
  PERMISSION_DENIED: '权限不足',
  TIMEOUT_ERROR: '请求超时，请重试',
  CONNECTION_LOST: '网络连接已断开',
  SERVICE_UNAVAILABLE: '服务暂时不可用',
  RATE_LIMITED: '请求过于频繁，请稍后重试',
  MAINTENANCE_MODE: '系统正在维护中',
} as const;

// HTTP Status Code Messages
export const HTTP_STATUS_MESSAGES = {
  200: '请求成功',
  201: '创建成功',
  400: '请求参数错误',
  401: '未授权访问',
  403: '权限不足',
  404: '资源不存在',
  408: '请求超时',
  409: '资源冲突',
  422: '数据验证失败',
  429: '请求过于频繁',
  500: '服务器内部错误',
  502: '网关错误',
  503: '服务不可用',
  504: '网关超时',
} as const;

// Success Messages
export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: '登录成功',
  REGISTER_SUCCESS: '注册成功',
  LOGOUT_SUCCESS: '退出成功',
  UPLOAD_SUCCESS: '文件上传成功',
  REVIEW_SUCCESS: '审核提交成功',
  PROFILE_UPDATE_SUCCESS: '个人信息更新成功',
} as const;

// HTTP Status Codes
export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  UNPROCESSABLE_ENTITY: 422,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
  SERVICE_UNAVAILABLE: 503,
} as const;

// Form Validation Constants
export const FORM_VALIDATION = {
  USERNAME: {
    MIN_LENGTH: 3,
    MAX_LENGTH: 50,
    PATTERN: /^[a-zA-Z0-9_]+$/,
  },
  PASSWORD: {
    MIN_LENGTH: 8,
    PATTERN: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/,
  },
  EMAIL: {
    PATTERN: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  CATEGORY: {
    MAX_LENGTH: 100,
  },
} as const;

// Performance Configuration
export const PERFORMANCE_CONFIG = {
  DEBOUNCE_DELAY: 300,
  THROTTLE_DELAY: 100,
  CACHE_TTL: 5 * 60 * 1000, // 5 minutes
  MAX_CONCURRENT_UPLOADS: 3,
  CHUNK_UPLOAD_SIZE: 1024 * 1024, // 1MB
  IMAGE_COMPRESSION_QUALITY: 0.8,
  LAZY_LOAD_THRESHOLD: 100, // pixels
} as const;

// Security Configuration
export const SECURITY_CONFIG = {
  TOKEN_REFRESH_THRESHOLD: 5 * 60 * 1000, // 5 minutes before expiry
  MAX_LOGIN_ATTEMPTS: 5,
  LOCKOUT_DURATION: 15 * 60 * 1000, // 15 minutes
  SESSION_TIMEOUT: 24 * 60 * 60 * 1000, // 24 hours
  CSRF_HEADER_NAME: 'X-CSRF-Token',
} as const;

// Feature Flags
export const FEATURE_FLAGS = {
  ENABLE_ANALYTICS: import.meta.env.VITE_ENABLE_ANALYTICS === 'true',
  ENABLE_ERROR_REPORTING: import.meta.env.VITE_ENABLE_ERROR_REPORTING === 'true',
  ENABLE_OFFLINE_MODE: import.meta.env.VITE_ENABLE_OFFLINE_MODE === 'true',
  ENABLE_DARK_MODE: import.meta.env.VITE_ENABLE_DARK_MODE === 'true',
  ENABLE_MULTI_LANGUAGE: import.meta.env.VITE_ENABLE_MULTI_LANGUAGE === 'true',
} as const;

// Re-export all message constants
export {
  VALIDATION_MESSAGES,
  API_MESSAGES,
  UI_MESSAGES,
  REVIEW_MESSAGES,
  UPLOAD_MESSAGES,
  FORM_LABELS,
  PLACEHOLDERS,
  TOOLTIPS,
  A11Y_LABELS,
} from './messages';
