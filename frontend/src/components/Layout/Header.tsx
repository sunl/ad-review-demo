import React from 'react';
import { Layout, Button, Avatar, Dropdown, Space, Typography, theme } from 'antd';
import { UserOutlined, LogoutOutlined, SettingOutlined } from '@ant-design/icons';
import { useAuth } from '../../stores/authStore';
import { useNavigation } from '../../hooks/useNavigation';

const { Header: AntHeader } = Layout;
const { Text } = Typography;

/**
 * 头部导航组件
 * 显示应用标题、用户信息和退出按钮
 * 提供用户操作菜单
 */
export const Header: React.FC = () => {
  const { user, isLoading } = useAuth();
  const { handleLogout } = useNavigation();
  const {
    token: { colorBgContainer },
  } = theme.useToken();

  // 用户菜单项
  const userMenuItems = [
    {
      key: 'profile',
      icon: <UserOutlined />,
      label: '个人信息',
      onClick: () => {
        // TODO: 导航到个人信息页面
        console.log('Navigate to profile');
      },
    },
    {
      key: 'settings',
      icon: <SettingOutlined />,
      label: '设置',
      onClick: () => {
        // TODO: 导航到设置页面
        console.log('Navigate to settings');
      },
    },
    {
      type: 'divider',
    },
    {
      key: 'logout',
      icon: <LogoutOutlined />,
      label: '退出登录',
      onClick: handleLogout,
    },
  ];

  return (
    <AntHeader
      className="flex items-center justify-between px-6 shadow-sm"
      style={{
        background: colorBgContainer,
        borderBottom: '1px solid #f0f0f0',
      }}
    >
      {/* 应用标题 */}
      <div className="flex items-center">
        <Typography.Title level={3} className="!mb-0 !text-blue-600">
          广告审核系统
        </Typography.Title>
      </div>

      {/* 用户信息区域 */}
      <div className="flex items-center">
        {user ? (
          <Dropdown
            menu={{ items: userMenuItems }}
            placement="bottomRight"
            trigger={['click']}
          >
            <Button
              type="text"
              className="flex items-center h-auto p-2 hover:bg-gray-50"
              loading={isLoading}
            >
              <Space>
                <Avatar
                  size="small"
                  icon={<UserOutlined />}
                  className="bg-blue-500"
                />
                <div className="flex flex-col items-start">
                  <Text strong className="text-sm">
                    {user.username}
                  </Text>
                  <Text type="secondary" className="text-xs">
                    {user.email}
                  </Text>
                </div>
              </Space>
            </Button>
          </Dropdown>
        ) : (
          <Button
            type="primary"
            icon={<LogoutOutlined />}
            onClick={handleLogout}
            loading={isLoading}
          >
            退出登录
          </Button>
        )}
      </div>
    </AntHeader>
  );
};

export default Header;