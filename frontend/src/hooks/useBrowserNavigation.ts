import { useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../stores/authStore';

/**
 * 浏览器导航Hook
 * 处理浏览器前进后退按钮、页面刷新等导航事件
 */
export const useBrowserNavigation = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { isAuthenticated, user } = useAuth();

  /**
   * 处理浏览器前进后退按钮
   */
  useEffect(() => {
    const handlePopState = (event: PopStateEvent) => {
      // 检查当前路径是否需要认证
      const protectedPaths = ['/dashboard'];
      const isProtectedPath = protectedPaths.some(path => 
        location.pathname.startsWith(path)
      );

      // 如果访问受保护的路径但未认证，重定向到登录页
      if (isProtectedPath && (!isAuthenticated || !user)) {
        navigate('/login', { 
          state: { from: location.pathname },
          replace: true 
        });
      }
    };

    window.addEventListener('popstate', handlePopState);

    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, [navigate, location.pathname, isAuthenticated, user]);

  /**
   * 处理页面刷新时的状态恢复
   */
  useEffect(() => {
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      // 如果有未保存的数据，提示用户
      // 这里可以根据应用状态决定是否显示提示
      const hasUnsavedData = false; // 根据实际情况判断

      if (hasUnsavedData) {
        event.preventDefault();
        event.returnValue = '您有未保存的更改，确定要离开吗？';
        return event.returnValue;
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, []);

  /**
   * 处理页面可见性变化
   * 当用户切换标签页或最小化窗口时触发
   */
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        // 页面重新可见时，可以检查认证状态或刷新数据
        console.log('Page became visible, checking auth state...');
      } else {
        // 页面隐藏时，可以暂停某些操作
        console.log('Page became hidden, pausing operations...');
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  /**
   * 处理在线/离线状态变化
   */
  useEffect(() => {
    const handleOnline = () => {
      console.log('Connection restored');
      // 可以在这里重新同步数据或重试失败的请求
    };

    const handleOffline = () => {
      console.log('Connection lost');
      // 可以在这里显示离线提示或缓存用户操作
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return {
    // 可以返回一些状态或方法供组件使用
    isOnline: navigator.onLine,
    isVisible: document.visibilityState === 'visible',
  };
};

export default useBrowserNavigation;