import { BaseApiService } from './baseApiService';
import type { 
  UserLogin, 
  UserRegistration, 
  TokenResponse, 
  UserResponse, 
  RefreshTokenRequest,
  AuthService as IAuthService 
} from '../types';
import { API_CONFIG, STORAGE_KEYS, SUCCESS_MESSAGES } from '../utils/constants';

/**
 * 认证服务实现
 * 处理用户注册、登录、退出和令牌管理
 */
export class AuthService extends BaseApiService implements IAuthService {
  constructor() {
    super();
  }

  /**
   * 用户注册
   */
  async register(data: UserRegistration): Promise<UserResponse> {
    this.validateRequiredParams(data, ['username', 'email', 'password']);
    
    this.logApiCall('POST', API_CONFIG.ENDPOINTS.AUTH.REGISTER, data);
    
    try {
      const response = await this.post<UserResponse>(
        API_CONFIG.ENDPOINTS.AUTH.REGISTER,
        data
      );
      
      this.logApiCall('POST', API_CONFIG.ENDPOINTS.AUTH.REGISTER + ' - SUCCESS');
      return response;
    } catch (error) {
      this.logApiError('POST', API_CONFIG.ENDPOINTS.AUTH.REGISTER, error as any);
      throw error;
    }
  }

  /**
   * 用户登录
   */
  async login(data: UserLogin): Promise<TokenResponse> {
    this.validateRequiredParams(data, ['username', 'password']);
    
    this.logApiCall('POST', API_CONFIG.ENDPOINTS.AUTH.LOGIN, { username: data.username });
    
    try {
      const response = await this.post<TokenResponse>(
        API_CONFIG.ENDPOINTS.AUTH.LOGIN,
        data
      );
      
      // 存储令牌到本地存储
      this.setTokens(response);
      
      this.logApiCall('POST', API_CONFIG.ENDPOINTS.AUTH.LOGIN + ' - SUCCESS');
      return response;
    } catch (error) {
      this.logApiError('POST', API_CONFIG.ENDPOINTS.AUTH.LOGIN, error as any);
      throw error;
    }
  }

  /**
   * 用户退出
   */
  async logout(): Promise<void> {
    this.logApiCall('POST', API_CONFIG.ENDPOINTS.AUTH.LOGOUT);
    
    try {
      // 获取当前的刷新令牌
      const refreshToken = this.getRefreshToken();
      
      if (refreshToken) {
        // 调用后端退出接口撤销令牌
        await this.post(API_CONFIG.ENDPOINTS.AUTH.LOGOUT, {
          refresh_token: refreshToken
        });
      }
      
      // 清除本地存储的令牌和用户信息
      this.clearTokens();
      
      this.logApiCall('POST', API_CONFIG.ENDPOINTS.AUTH.LOGOUT + ' - SUCCESS');
    } catch (error) {
      // 即使后端调用失败，也要清除本地令牌
      this.clearTokens();
      this.logApiError('POST', API_CONFIG.ENDPOINTS.AUTH.LOGOUT, error as any);
      
      // 不抛出错误，因为本地清理已完成
      console.warn('Logout API call failed, but local tokens cleared:', error);
    }
  }

  /**
   * 刷新访问令牌
   */
  async refreshToken(refreshToken?: string): Promise<TokenResponse> {
    const token = refreshToken || this.getRefreshToken();
    
    if (!token) {
      throw new Error('No refresh token available');
    }

    this.logApiCall('POST', API_CONFIG.ENDPOINTS.AUTH.REFRESH);
    
    try {
      const requestData: RefreshTokenRequest = {
        refresh_token: token
      };

      const response = await this.post<TokenResponse>(
        API_CONFIG.ENDPOINTS.AUTH.REFRESH,
        requestData
      );
      
      // 更新本地存储的令牌
      this.setTokens(response);
      
      this.logApiCall('POST', API_CONFIG.ENDPOINTS.AUTH.REFRESH + ' - SUCCESS');
      return response;
    } catch (error) {
      // 刷新失败，清除所有令牌
      this.clearTokens();
      this.logApiError('POST', API_CONFIG.ENDPOINTS.AUTH.REFRESH, error as any);
      throw error;
    }
  }

  /**
   * 获取当前用户信息
   */
  async getCurrentUser(): Promise<UserResponse> {
    this.logApiCall('GET', API_CONFIG.ENDPOINTS.AUTH.PROFILE);
    
    try {
      const response = await this.get<UserResponse>(API_CONFIG.ENDPOINTS.AUTH.PROFILE);
      
      // 缓存用户信息到本地存储
      this.setUserInfo(response);
      
      this.logApiCall('GET', API_CONFIG.ENDPOINTS.AUTH.PROFILE + ' - SUCCESS');
      return response;
    } catch (error) {
      this.logApiError('GET', API_CONFIG.ENDPOINTS.AUTH.PROFILE, error as any);
      throw error;
    }
  }

  /**
   * 检查用户是否已认证
   */
  isAuthenticated(): boolean {
    const accessToken = this.getAccessToken();
    const refreshToken = this.getRefreshToken();
    
    if (!accessToken || !refreshToken) {
      return false;
    }

    // 检查访问令牌是否过期
    try {
      const payload = this.parseJwtPayload(accessToken);
      const currentTime = Math.floor(Date.now() / 1000);
      
      // 如果访问令牌未过期，认为已认证
      if (payload.exp > currentTime) {
        return true;
      }
      
      // 如果访问令牌过期但有刷新令牌，检查刷新令牌
      const refreshPayload = this.parseJwtPayload(refreshToken);
      return refreshPayload.exp > currentTime;
    } catch {
      // 如果无法解析令牌，认为未认证
      return false;
    }
  }

  /**
   * 检查访问令牌是否即将过期
   */
  isAccessTokenExpiringSoon(thresholdMinutes: number = 5): boolean {
    const accessToken = this.getAccessToken();
    
    if (!accessToken) {
      return true;
    }

    try {
      const payload = this.parseJwtPayload(accessToken);
      const currentTime = Math.floor(Date.now() / 1000);
      const timeUntilExpiry = payload.exp - currentTime;
      
      return timeUntilExpiry < (thresholdMinutes * 60);
    } catch {
      return true;
    }
  }

  /**
   * 获取用户信息（从缓存或API）
   */
  async getUserInfo(forceRefresh: boolean = false): Promise<UserResponse | null> {
    if (!this.isAuthenticated()) {
      return null;
    }

    // 如果不强制刷新，先尝试从缓存获取
    if (!forceRefresh) {
      const cachedUser = this.getCachedUserInfo();
      if (cachedUser) {
        return cachedUser;
      }
    }

    try {
      return await this.getCurrentUser();
    } catch {
      return null;
    }
  }

  /**
   * 验证密码强度
   */
  validatePassword(password: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (password.length < 8) {
      errors.push('密码长度至少8位');
    }
    
    if (!/[a-z]/.test(password)) {
      errors.push('密码必须包含小写字母');
    }
    
    if (!/[A-Z]/.test(password)) {
      errors.push('密码必须包含大写字母');
    }
    
    if (!/\d/.test(password)) {
      errors.push('密码必须包含数字');
    }
    
    if (!/[@$!%*?&]/.test(password)) {
      errors.push('密码必须包含特殊字符(@$!%*?&)');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 验证用户名格式
   */
  validateUsername(username: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (username.length < 3) {
      errors.push('用户名长度至少3位');
    }
    
    if (username.length > 50) {
      errors.push('用户名长度不能超过50位');
    }
    
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
      errors.push('用户名只能包含字母、数字和下划线');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * 验证邮箱格式
   */
  validateEmail(email: string): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      errors.push('请输入有效的邮箱地址');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  // 私有方法

  /**
   * 解析JWT载荷
   */
  private parseJwtPayload(token: string): any {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    
    return JSON.parse(jsonPayload);
  }

  /**
   * 获取访问令牌
   */
  private getAccessToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.ACCESS_TOKEN);
  }

  /**
   * 获取刷新令牌
   */
  private getRefreshToken(): string | null {
    return localStorage.getItem(STORAGE_KEYS.REFRESH_TOKEN);
  }

  /**
   * 设置令牌到本地存储
   */
  private setTokens(tokens: TokenResponse): void {
    localStorage.setItem(STORAGE_KEYS.ACCESS_TOKEN, tokens.access_token);
    localStorage.setItem(STORAGE_KEYS.REFRESH_TOKEN, tokens.refresh_token);
  }

  /**
   * 清除本地存储的令牌和用户信息
   */
  private clearTokens(): void {
    localStorage.removeItem(STORAGE_KEYS.ACCESS_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.REFRESH_TOKEN);
    localStorage.removeItem(STORAGE_KEYS.USER_INFO);
  }

  /**
   * 设置用户信息到本地存储
   */
  private setUserInfo(user: UserResponse): void {
    localStorage.setItem(STORAGE_KEYS.USER_INFO, JSON.stringify(user));
  }

  /**
   * 从本地存储获取缓存的用户信息
   */
  private getCachedUserInfo(): UserResponse | null {
    try {
      const cached = localStorage.getItem(STORAGE_KEYS.USER_INFO);
      return cached ? JSON.parse(cached) : null;
    } catch {
      return null;
    }
  }
}

// 创建并导出认证服务实例
export const authService = new AuthService();
export default authService;