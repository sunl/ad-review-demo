import { useNavigate, useLocation } from 'react-router-dom';
import { useCallback } from 'react';
import { useAuthActions } from '../stores/authStore';

/**
 * 导航Hook
 * 提供页面导航和状态管理的统一接口
 */
export const useNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { logout } = useAuthActions();

  /**
   * 导航到登录页面
   * @param from - 来源页面路径，用于登录后重定向
   */
  const navigateToLogin = useCallback((from?: string) => {
    const redirectPath = from || location.pathname;
    navigate('/login', { 
      state: { from: redirectPath },
      replace: true 
    });
  }, [navigate, location.pathname]);

  /**
   * 导航到注册页面
   */
  const navigateToRegister = useCallback(() => {
    navigate('/register');
  }, [navigate]);

  /**
   * 导航到主页
   * @param replace - 是否替换当前历史记录
   */
  const navigateToDashboard = useCallback((replace = false) => {
    navigate('/dashboard', { replace });
  }, [navigate]);

  /**
   * 登录成功后的导航处理
   * 如果有来源页面，则导航到来源页面，否则导航到主页
   */
  const handleLoginSuccess = useCallback(() => {
    const from = location.state?.from || '/dashboard';
    navigate(from, { replace: true });
  }, [navigate, location.state]);

  /**
   * 注册成功后的导航处理
   * 导航到登录页面
   */
  const handleRegisterSuccess = useCallback(() => {
    navigate('/login', { 
      state: { message: '注册成功，请登录您的账户' },
      replace: true 
    });
  }, [navigate]);

  /**
   * 退出登录处理
   * 清除认证状态并导航到登录页面
   */
  const handleLogout = useCallback(async () => {
    try {
      await logout();
      navigateToLogin();
    } catch (error) {
      console.error('Logout failed:', error);
      // 即使退出失败，也要导航到登录页面
      navigateToLogin();
    }
  }, [logout, navigateToLogin]);

  /**
   * 处理认证错误
   * 当令牌过期或认证失败时调用
   */
  const handleAuthError = useCallback(() => {
    navigateToLogin();
  }, [navigateToLogin]);

  /**
   * 返回上一页
   * 如果没有历史记录，则导航到主页
   */
  const goBack = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
    } else {
      navigateToDashboard(true);
    }
  }, [navigate, navigateToDashboard]);

  /**
   * 检查当前是否在指定路径
   */
  const isCurrentPath = useCallback((path: string) => {
    return location.pathname === path;
  }, [location.pathname]);

  return {
    // 基础导航方法
    navigate,
    location,
    navigateToLogin,
    navigateToRegister,
    navigateToDashboard,
    
    // 业务逻辑导航方法
    handleLoginSuccess,
    handleRegisterSuccess,
    handleLogout,
    handleAuthError,
    
    // 工具方法
    goBack,
    isCurrentPath,
  };
};

export default useNavigation;