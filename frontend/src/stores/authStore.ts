import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { AuthState, UserLogin, UserRegistration, TokenResponse, UserResponse } from '../types';
import { authService } from '../services/authService';
import { STORAGE_KEYS } from '../utils/constants';

/**
 * 认证状态管理Store
 * 使用Zustand管理用户认证状态，包括登录、注册、退出和令牌管理
 */
export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      // 初始状态
      user: null,
      tokens: null,
      isLoading: false,
      error: null,
      isAuthenticated: false,

      // 登录操作
      login: async (data: UserLogin) => {
        set({ isLoading: true, error: null });
        
        try {
          // 调用认证服务进行登录
          const tokens = await authService.login(data);
          
          // 获取用户信息
          const user = await authService.getCurrentUser();
          
          set({
            tokens,
            user,
            isAuthenticated: true,
            isLoading: false,
            error: null,
          });
        } catch (error: any) {
          const errorMessage = error?.response?.data?.detail || 
                              error?.response?.data?.message || 
                              error?.message || 
                              '登录失败，请检查用户名和密码';
          
          set({
            tokens: null,
            user: null,
            isAuthenticated: false,
            isLoading: false,
            error: errorMessage,
          });
          
          throw error;
        }
      },

      // 注册操作
      register: async (data: UserRegistration) => {
        set({ isLoading: true, error: null });
        
        try {
          // 调用认证服务进行注册
          const user = await authService.register(data);
          
          set({
            isLoading: false,
            error: null,
          });
          
          // 注册成功后不自动登录，返回用户信息
          return user;
        } catch (error: any) {
          const errorMessage = error?.response?.data?.detail || 
                              error?.response?.data?.message || 
                              error?.message || 
                              '注册失败，请检查输入信息';
          
          set({
            isLoading: false,
            error: errorMessage,
          });
          
          throw error;
        }
      },

      // 退出操作
      logout: async () => {
        set({ isLoading: true, error: null });
        
        try {
          // 调用认证服务进行退出
          await authService.logout();
          
          set({
            user: null,
            tokens: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
          });
        } catch (error: any) {
          // 即使退出API调用失败，也要清除本地状态
          set({
            user: null,
            tokens: null,
            isAuthenticated: false,
            isLoading: false,
            error: null,
          });
          
          console.warn('Logout API call failed, but local state cleared:', error);
        }
      },

      // 刷新令牌操作
      refreshToken: async () => {
        const { tokens } = get();
        
        if (!tokens?.refresh_token) {
          throw new Error('No refresh token available');
        }

        set({ isLoading: true, error: null });
        
        try {
          // 调用认证服务刷新令牌
          const newTokens = await authService.refreshToken(tokens.refresh_token);
          
          set({
            tokens: newTokens,
            isLoading: false,
            error: null,
          });
          
          return newTokens;
        } catch (error: any) {
          // 刷新失败，清除认证状态
          const errorMessage = error?.response?.data?.detail || 
                              error?.response?.data?.message || 
                              error?.message || 
                              '令牌刷新失败，请重新登录';
          
          set({
            user: null,
            tokens: null,
            isAuthenticated: false,
            isLoading: false,
            error: errorMessage,
          });
          
          throw error;
        }
      },

      // 清除错误
      clearError: () => {
        set({ error: null });
      },

      // 设置用户信息
      setUser: (user: UserResponse) => {
        set({ user });
      },

      // 设置令牌
      setTokens: (tokens: TokenResponse) => {
        set({ 
          tokens, 
          isAuthenticated: true 
        });
      },

      // 初始化认证状态 - 简化版本
      initializeAuth: async () => {
        const state = get();
        
        // 如果已经在初始化中，直接返回
        if (state.isLoading) {
          return;
        }
        
        const { tokens } = state;
        
        if (!tokens?.access_token) {
          // 没有访问令牌，设置为未认证状态
          set({
            user: null,
            tokens: null,
            isAuthenticated: false,
            isLoading: false,
          });
          return;
        }

        // 简单检查：如果有令牌就认为已认证
        set({
          isAuthenticated: true,
          isLoading: false,
        });
      },

      // 检查令牌是否即将过期并自动刷新
      checkAndRefreshToken: async () => {
        const { tokens, isAuthenticated } = get();
        
        if (!isAuthenticated || !tokens) {
          return false;
        }

        // 检查访问令牌是否即将过期（5分钟内）
        if (authService.isAccessTokenExpiringSoon(5)) {
          try {
            await get().refreshToken();
            return true;
          } catch (error) {
            console.error('Auto token refresh failed:', error);
            return false;
          }
        }
        
        return true;
      },
    }),
    {
      name: STORAGE_KEYS.AUTH_STATE, // 持久化存储的键名
      storage: createJSONStorage(() => localStorage),
      // 只持久化必要的状态，不持久化loading和error
      partialize: (state) => ({
        user: state.user,
        tokens: state.tokens,
        isAuthenticated: state.isAuthenticated,
      }),
      // 从持久化存储恢复状态时的处理
      onRehydrateStorage: () => (state) => {
        if (state) {
          // 检查是否在登录页面
          const isLoginPage = window.location.pathname.includes('/login') || 
                             window.location.pathname === '/' ||
                             window.location.pathname.includes('/register');
          
          if (isLoginPage) {
            console.log('[AuthStore] 登录页面，不恢复认证状态');
            // 在登录页面不恢复认证状态，避免自动刷新
            return;
          }
          
          console.log('[AuthStore] 状态已从本地存储恢复');
          if (state.tokens?.access_token) {
            console.log('[AuthStore] 检测到已保存的令牌，在非登录页面可以进行验证');
          }
        }
      },
    }
  )
);

// 导出认证相关的选择器函数，用于组件中选择性订阅状态
export const useAuth = () => useAuthStore((state) => ({
  user: state.user,
  tokens: state.tokens,
  isAuthenticated: state.isAuthenticated,
  isLoading: state.isLoading,
  error: state.error,
}));

export const useAuthActions = () => useAuthStore((state) => ({
  login: state.login,
  register: state.register,
  logout: state.logout,
  refreshToken: state.refreshToken,
  clearError: state.clearError,
  initializeAuth: state.initializeAuth,
  checkAndRefreshToken: state.checkAndRefreshToken,
}));

// 导出用于获取当前认证状态的工具函数
export const getAuthState = () => useAuthStore.getState();
export const isUserAuthenticated = () => useAuthStore.getState().isAuthenticated;
export const getCurrentUser = () => useAuthStore.getState().user;
export const getAccessToken = () => useAuthStore.getState().tokens?.access_token;

export default useAuthStore;