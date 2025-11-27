import { useEffect, useRef } from 'react';
import { useAuth, useAuthActions } from '../stores/authStore';
import { useNavigation } from './useNavigation';

/**
 * 路由守卫Hook
 * 处理认证状态检查、令牌刷新和页面访问控制
 */
export const useRouteGuard = () => {
  const { isAuthenticated, isLoading, user, tokens } = useAuth();
  const { initializeAuth, checkAndRefreshToken } = useAuthActions();
  const { handleAuthError } = useNavigation();
  
  // 使用 ref 来避免函数依赖导致的重复执行
  const initializeAuthRef = useRef(initializeAuth);
  const checkAndRefreshTokenRef = useRef(checkAndRefreshToken);
  const handleAuthErrorRef = useRef(handleAuthError);
  
  // 更新 refs
  useEffect(() => {
    initializeAuthRef.current = initializeAuth;
    checkAndRefreshTokenRef.current = checkAndRefreshToken;
    handleAuthErrorRef.current = handleAuthError;
  });

  /**
   * 初始化认证状态
   * 在应用启动时检查本地存储的令牌并验证有效性
   */
  useEffect(() => {
    // 检查是否在登录页面
    const isLoginPage = window.location.pathname.includes('/login') || 
                       window.location.pathname === '/' ||
                       window.location.pathname.includes('/register');
    
    if (isLoginPage) {
      console.log('[useRouteGuard] 登录页面，跳过认证初始化');
      return;
    }

    console.log('[useRouteGuard] 非登录页面，开始认证初始化');
    
    const initAuth = async () => {
      try {
        await initializeAuthRef.current();
      } catch (error) {
        console.error('Auth initialization failed:', error);
        handleAuthErrorRef.current();
      }
    };

    initAuth();
  }, []); // 只在组件挂载时执行一次

  /**
   * 定期检查和刷新令牌
   * 在用户活跃时自动刷新即将过期的令牌
   */
  useEffect(() => {
    // 检查是否在登录页面
    const isLoginPage = window.location.pathname.includes('/login') || 
                       window.location.pathname === '/' ||
                       window.location.pathname.includes('/register');
    
    if (isLoginPage) {
      console.log('[useRouteGuard] 登录页面，跳过自动令牌刷新');
      return;
    }

    if (!isAuthenticated || !tokens) {
      return;
    }

    console.log('[useRouteGuard] 非登录页面，启用自动令牌刷新');

    // 设置定时器，每5分钟检查一次令牌状态
    const tokenCheckInterval = setInterval(async () => {
      try {
        const refreshed = await checkAndRefreshTokenRef.current();
        if (!refreshed) {
          // 令牌刷新失败，可能已过期
          handleAuthErrorRef.current();
        }
      } catch (error) {
        console.error('Token refresh check failed:', error);
        handleAuthErrorRef.current();
      }
    }, 5 * 60 * 1000); // 5分钟

    return () => {
      clearInterval(tokenCheckInterval);
    };
  }, [isAuthenticated, tokens]); // 只依赖状态值，不依赖函数

  /**
   * 监听页面可见性变化
   * 当页面重新获得焦点时检查认证状态
   */
  useEffect(() => {
    // 检查是否在登录页面
    const isLoginPage = window.location.pathname.includes('/login') || 
                       window.location.pathname === '/' ||
                       window.location.pathname.includes('/register');
    
    if (isLoginPage) {
      console.log('[useRouteGuard] 登录页面，跳过页面可见性变化时的令牌刷新');
      return;
    }

    console.log('[useRouteGuard] 非登录页面，启用页面可见性变化时的令牌刷新');

    const handleVisibilityChange = async () => {
      if (document.visibilityState === 'visible' && isAuthenticated) {
        try {
          await checkAndRefreshTokenRef.current();
        } catch (error) {
          console.error('Token refresh on visibility change failed:', error);
          handleAuthErrorRef.current();
        }
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [isAuthenticated]); // 只依赖状态值

  /**
   * 监听存储变化
   * 处理多标签页之间的认证状态同步
   */
  useEffect(() => {
    const handleStorageChange = (event: StorageEvent) => {
      // 如果认证相关的存储被清除（如在其他标签页退出登录）
      if (event.key?.includes('auth') && !event.newValue) {
        handleAuthErrorRef.current();
      }
    };

    window.addEventListener('storage', handleStorageChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
    };
  }, []); // 不依赖任何变量

  return {
    isAuthenticated,
    isLoading,
    user,
    tokens,
  };
};

export default useRouteGuard;