// Validation messages
export const VALIDATION_MESSAGES = {
  REQUIRED: '此字段为必填项',
  INVALID_EMAIL: '请输入有效的邮箱地址',
  INVALID_USERNAME: '用户名只能包含字母、数字和下划线，长度3-50个字符',
  WEAK_PASSWORD: '密码至少8位，包含大小写字母、数字和特殊字符',
  PASSWORD_MISMATCH: '两次输入的密码不一致',
  FILE_TOO_LARGE: '文件大小不能超过 5MB',
  FILE_TOO_SMALL: '文件大小不能小于 1KB',
  INVALID_FILE_TYPE: '只支持 JPG、PNG、GIF 格式的图片',
  INVALID_FILE_EXTENSION: '不支持的文件扩展名',
  EMPTY_FILE_NAME: '文件名不能为空',
  MIN_LENGTH: (min: number) => `最少需要${min}个字符`,
  MAX_LENGTH: (max: number) => `最多允许${max}个字符`,
} as const;

// API response messages
export const API_MESSAGES = {
  LOGIN_SUCCESS: '登录成功',
  LOGIN_FAILED: '登录失败，请检查用户名和密码',
  REGISTER_SUCCESS: '注册成功，请登录',
  REGISTER_FAILED: '注册失败，请重试',
  LOGOUT_SUCCESS: '退出成功',
  UPLOAD_SUCCESS: '文件上传成功',
  UPLOAD_FAILED: '文件上传失败，请重试',
  REVIEW_SUCCESS: '审核提交成功',
  REVIEW_FAILED: '审核提交失败，请重试',
  NETWORK_ERROR: '网络连接失败，请检查网络设置',
  SERVER_ERROR: '服务器错误，请稍后重试',
  UNAUTHORIZED: '未授权访问，请重新登录',
  FORBIDDEN: '权限不足，无法访问',
  NOT_FOUND: '请求的资源不存在',
  TIMEOUT: '请求超时，请重试',
  TOKEN_EXPIRED: '登录已过期，请重新登录',
  REFRESH_TOKEN_FAILED: '刷新令牌失败，请重新登录',
} as const;

// User interface messages
export const UI_MESSAGES = {
  LOADING: '加载中...',
  UPLOADING: '上传中...',
  PROCESSING: '处理中...',
  SAVING: '保存中...',
  DELETING: '删除中...',
  SUBMITTING: '提交中...',
  CONFIRMING: '确认中...',
  NO_DATA: '暂无数据',
  NO_RESULTS: '没有找到相关结果',
  EMPTY_LIST: '列表为空',
  OPERATION_SUCCESS: '操作成功',
  OPERATION_FAILED: '操作失败',
  CONFIRM_DELETE: '确定要删除吗？',
  CONFIRM_LOGOUT: '确定要退出登录吗？',
  UNSAVED_CHANGES: '有未保存的更改，确定要离开吗？',
  RETRY: '重试',
  CANCEL: '取消',
  CONFIRM: '确认',
  CLOSE: '关闭',
  BACK: '返回',
  NEXT: '下一步',
  PREVIOUS: '上一步',
  FINISH: '完成',
} as const;

// Review status messages
export const REVIEW_MESSAGES = {
  STATUS: {
    APPROVED: '审核通过',
    REJECTED: '审核拒绝',
    PENDING: '审核中',
  },
  STRICTNESS: {
    LOW: '宽松审核',
    MEDIUM: '标准审核',
    HIGH: '严格审核',
  },
  CATEGORY_REQUIRED: '请选择广告类别',
  STRICTNESS_REQUIRED: '请选择审核严格程度',
  IMAGE_REQUIRED: '请先上传图片',
  REVIEW_IN_PROGRESS: '正在审核中，请稍候...',
  REVIEW_COMPLETED: '审核完成',
  REVIEW_RETRY: '审核失败，点击重试',
} as const;

// File upload messages
export const UPLOAD_MESSAGES = {
  SELECT_FILE: '选择文件',
  DRAG_DROP: '拖拽文件到此处或点击选择',
  DRAG_DROP_HINT: '点击或拖拽文件到此区域上传',
  SELECT_OR_DROP_FILE: '选择文件或拖拽到此处',
  UPLOADING: '正在上传',
  UPLOAD_SUCCESS: '上传成功',
  UPLOAD_FAILED: '上传失败',
  UPLOAD_ERROR: '上传出错',
  UPLOAD_CANCELLED: '上传已取消',
  REMOVE_FILE: '移除文件',
  REPLACE_FILE: '替换文件',
  CLEAR_FILE: '清除文件',
  FILE_SELECTED: '文件已选择',
  START_UPLOAD: '开始上传',
  RETRY: '重试',
  SUPPORTED_FORMATS: '支持格式',
  MAX_SIZE: '最大大小',
  PROGRESS: (percent: number) => `上传进度: ${percent}%`,
} as const;

// Form field labels
export const FORM_LABELS = {
  USERNAME: '用户名',
  EMAIL: '邮箱',
  PASSWORD: '密码',
  CONFIRM_PASSWORD: '确认密码',
  CATEGORY: '广告类别',
  STRICTNESS: '审核严格程度',
  FILE: '文件',
  IMAGE: '图片',
  REMEMBER_ME: '记住我',
  FORGOT_PASSWORD: '忘记密码？',
  LOGIN: '登录',
  REGISTER: '注册',
  LOGOUT: '退出',
  SUBMIT: '提交',
  RESET: '重置',
  CLEAR: '清空',
} as const;

// Placeholder texts
export const PLACEHOLDERS = {
  USERNAME: '请输入用户名',
  EMAIL: '请输入邮箱地址',
  PASSWORD: '请输入密码',
  CONFIRM_PASSWORD: '请再次输入密码',
  SEARCH: '搜索...',
  SELECT_CATEGORY: '请选择类别',
  SELECT_STRICTNESS: '请选择严格程度',
} as const;

// Tooltip texts
export const TOOLTIPS = {
  USERNAME: '用户名只能包含字母、数字和下划线，长度3-50个字符',
  PASSWORD: '密码至少8位，包含大小写字母、数字和特殊字符',
  STRICTNESS: {
    LOW: '宽松审核：允许更多创意表达',
    MEDIUM: '标准审核：平衡创意与规范',
    HIGH: '严格审核：确保完全合规',
  },
  FILE_UPLOAD: '支持JPG、PNG、GIF格式，大小不超过5MB',
} as const;

// Error code messages
export const ERROR_CODE_MESSAGES = {
  // Authentication errors
  INVALID_CREDENTIALS: '用户名或密码错误',
  USER_NOT_FOUND: '用户不存在',
  USER_ALREADY_EXISTS: '用户已存在',
  EMAIL_ALREADY_EXISTS: '邮箱已被注册',
  WEAK_PASSWORD: '密码强度不够',
  
  // Token errors
  TOKEN_EXPIRED: '登录已过期，请重新登录',
  INVALID_TOKEN: '无效的访问令牌',
  REFRESH_TOKEN_EXPIRED: '刷新令牌已过期',
  
  // Upload errors
  FILE_TOO_LARGE: '文件大小超过限制',
  INVALID_FILE_TYPE: '不支持的文件类型',
  UPLOAD_FAILED: '文件上传失败',
  S3_ACCESS_DENIED: 'S3访问被拒绝',
  
  // Review errors
  INVALID_CATEGORY: '无效的广告类别',
  INVALID_STRICTNESS: '无效的审核严格程度',
  REVIEW_FAILED: '审核请求失败',
  AGENT_UNAVAILABLE: '审核服务暂时不可用',
  
  // Network errors
  NETWORK_TIMEOUT: '网络请求超时',
  CONNECTION_FAILED: '网络连接失败',
  SERVER_ERROR: '服务器内部错误',
  SERVICE_UNAVAILABLE: '服务暂时不可用',
  
  // Validation errors
  REQUIRED_FIELD: '此字段为必填项',
  INVALID_FORMAT: '格式不正确',
  VALUE_TOO_SHORT: '输入内容太短',
  VALUE_TOO_LONG: '输入内容太长',
} as const;

// HTTP status code messages
export const HTTP_STATUS_MESSAGES = {
  200: '请求成功',
  201: '创建成功',
  400: '请求参数错误',
  401: '未授权访问',
  403: '权限不足',
  404: '资源不存在',
  409: '资源冲突',
  422: '数据验证失败',
  429: '请求过于频繁',
  500: '服务器内部错误',
  502: '网关错误',
  503: '服务不可用',
  504: '网关超时',
} as const;

// Progress messages
export const PROGRESS_MESSAGES = {
  INITIALIZING: '正在初始化...',
  CONNECTING: '正在连接...',
  UPLOADING: (percent: number) => `上传中 ${percent}%`,
  PROCESSING: '正在处理...',
  REVIEWING: '正在审核...',
  COMPLETING: '即将完成...',
  COMPLETED: '已完成',
  FAILED: '操作失败',
  CANCELLED: '已取消',
} as const;

// Accessibility labels
export const A11Y_LABELS = {
  CLOSE_BUTTON: '关闭',
  MENU_BUTTON: '菜单',
  SEARCH_BUTTON: '搜索',
  UPLOAD_BUTTON: '上传文件',
  DELETE_BUTTON: '删除',
  EDIT_BUTTON: '编辑',
  SAVE_BUTTON: '保存',
  CANCEL_BUTTON: '取消',
  LOADING_SPINNER: '正在加载',
  ERROR_ICON: '错误',
  SUCCESS_ICON: '成功',
  WARNING_ICON: '警告',
  INFO_ICON: '信息',
  RETRY_BUTTON: '重试',
  REFRESH_BUTTON: '刷新',
  LOGOUT_BUTTON: '退出登录',
  PROFILE_BUTTON: '个人资料',
  SETTINGS_BUTTON: '设置',
  HELP_BUTTON: '帮助',
} as const;