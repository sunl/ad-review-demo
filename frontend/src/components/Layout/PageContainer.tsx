import React from 'react';
import { Typography, Breadcrumb } from 'antd';
import { HomeOutlined } from '@ant-design/icons';

const { Title } = Typography;

interface BreadcrumbItem {
  title: string;
  href?: string;
  icon?: React.ReactNode;
}

interface PageContainerProps {
  title?: string;
  subtitle?: string;
  breadcrumbs?: BreadcrumbItem[];
  children: React.ReactNode;
  className?: string;
  extra?: React.ReactNode;
}

/**
 * 页面容器组件
 * 提供统一的页面布局，包含标题、面包屑导航和内容区域
 * 确保页面间的一致性
 */
export const PageContainer: React.FC<PageContainerProps> = ({
  title,
  subtitle,
  breadcrumbs,
  children,
  className = '',
  extra,
}) => {
  return (
    <div className={`w-full ${className}`}>
      {/* 面包屑导航 */}
      {breadcrumbs && breadcrumbs.length > 0 && (
        <Breadcrumb className="mb-4">
          <Breadcrumb.Item href="/">
            <HomeOutlined />
            <span>首页</span>
          </Breadcrumb.Item>
          {breadcrumbs.map((item, index) => (
            <Breadcrumb.Item key={index} href={item.href}>
              {item.icon}
              <span>{item.title}</span>
            </Breadcrumb.Item>
          ))}
        </Breadcrumb>
      )}

      {/* 页面头部 */}
      {(title || extra) && (
        <div className="flex items-center justify-between mb-6">
          <div>
            {title && (
              <Title level={2} className="!mb-0">
                {title}
              </Title>
            )}
            {subtitle && (
              <Typography.Text type="secondary" className="text-base">
                {subtitle}
              </Typography.Text>
            )}
          </div>
          {extra && <div>{extra}</div>}
        </div>
      )}

      {/* 页面内容 */}
      <div className="w-full">{children}</div>
    </div>
  );
};

export default PageContainer;