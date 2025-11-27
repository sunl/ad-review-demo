import React from 'react';
import { Layout, theme } from 'antd';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { useAuth } from '../../stores/authStore';

const { Content } = Layout;

/**
 * 主布局组件
 * 提供应用的整体布局结构，包含头部导航和内容区域
 * 支持响应式设计，适配桌面和移动设备
 */
export const MainLayout: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const {
    token: { colorBgContainer, borderRadiusLG },
  } = theme.useToken();

  return (
    <Layout className="min-h-screen">
      {/* 头部导航 - 仅在用户已认证时显示 */}
      {isAuthenticated && <Header />}
      
      {/* 主内容区域 */}
      <Content
        className={`
          ${isAuthenticated ? 'p-6' : 'p-0'}
          transition-all duration-300 ease-in-out
        `}
        style={{
          background: isAuthenticated ? colorBgContainer : 'transparent',
          borderRadius: isAuthenticated ? borderRadiusLG : 0,
          minHeight: isAuthenticated ? 'calc(100vh - 64px)' : '100vh',
        }}
      >
        {/* 路由出口 - 渲染当前路由对应的页面组件 */}
        <Outlet />
      </Content>
    </Layout>
  );
};

export default MainLayout;