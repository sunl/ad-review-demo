import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { Spin } from 'antd';
import { useRouteGuard } from '../../hooks/useRouteGuard';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

/**
 * 路由守卫组件
 * 保护需要认证的页面，未认证用户将被重定向到登录页面
 * 自动处理令牌刷新和认证状态恢复
 */
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children }) => {
  const { isAuthenticated, isLoading, user } = useRouteGuard();
  const location = useLocation();

  // 正在加载认证状态
  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Spin size="large" tip="正在验证身份..." />
      </div>
    );
  }

  // 未认证，重定向到登录页面
  if (!isAuthenticated || !user) {
    return (
      <Navigate
        to="/login"
        state={{ from: location.pathname }}
        replace
      />
    );
  }

  // 已认证，渲染子组件
  return <>{children}</>;
};

export default ProtectedRoute;