import React, { useState, useEffect } from 'react';
import { Grid, Row, Col } from 'antd';
import { MenuOutlined } from '@ant-design/icons';

const { useBreakpoint } = Grid;

interface ResponsiveLayoutProps {
  children?: React.ReactNode;
  leftContent?: React.ReactNode;
  rightContent?: React.ReactNode;
  className?: string;
  leftSpan?: number;
  rightSpan?: number;
  gutter?: number | [number, number];
  reverseOnMobile?: boolean;
  collapsible?: boolean;
}

/**
 * 响应式布局组件
 * 根据屏幕尺寸自动调整布局方式
 * 桌面端：左右分栏布局
 * 移动端：垂直堆叠布局
 */
export const ResponsiveLayout: React.FC<ResponsiveLayoutProps> = ({
  children,
  leftContent,
  rightContent,
  className = '',
  leftSpan = 12,
  rightSpan = 12,
  gutter = [16, 16],
  reverseOnMobile = false,
  collapsible = false,
}) => {
  const screens = useBreakpoint();
  const [collapsed, setCollapsed] = useState(false);
  
  // 判断是否为移动设备
  const isMobile = !screens.md;
  const isTablet = screens.md && !screens.lg;
  const isDesktop = screens.lg;

  // 响应式断点处理
  useEffect(() => {
    if (isMobile && collapsible) {
      setCollapsed(true);
    } else {
      setCollapsed(false);
    }
  }, [isMobile, collapsible]);

  // 获取响应式列配置
  const getColProps = (isLeft: boolean) => {
    if (isMobile) {
      return {
        xs: 24,
        sm: 24,
        order: reverseOnMobile && !isLeft ? 1 : isLeft ? 1 : 2,
      };
    }
    
    if (isTablet) {
      return {
        md: isLeft ? 24 : 24, // 平板上垂直堆叠
        order: isLeft ? 1 : 2,
      };
    }
    
    // 桌面端
    return {
      lg: isLeft ? leftSpan : rightSpan,
      xl: isLeft ? leftSpan : rightSpan,
      order: isLeft ? 1 : 2,
    };
  };

  // 如果使用children模式
  if (children && !leftContent && !rightContent) {
    return (
      <div
        className={`
          responsive-layout
          ${isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop'}
          ${className}
        `}
        style={{
          width: '100%',
          minHeight: '100%',
          padding: isMobile ? '12px' : isTablet ? '16px' : '24px',
        }}
      >
        {children}
      </div>
    );
  }

  return (
    <div
      className={`
        responsive-layout
        ${isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop'}
        ${className}
      `}
      style={{
        width: '100%',
        minHeight: '100%',
        padding: isMobile ? '12px' : isTablet ? '16px' : '24px',
      }}
    >
      <Row 
        gutter={gutter}
        style={{
          minHeight: '100%',
          margin: 0,
        }}
      >
        {/* 左侧内容 */}
        {leftContent && (
          <Col 
            {...getColProps(true)}
            style={{
              marginBottom: isMobile ? 16 : 0,
            }}
          >
            <div
              className="layout-left"
              style={{
                height: '100%',
                padding: isMobile ? '8px' : '12px',
                background: '#fff',
                borderRadius: '8px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              }}
            >
              {leftContent}
            </div>
          </Col>
        )}

        {/* 右侧内容 */}
        {rightContent && (
          <Col 
            {...getColProps(false)}
            style={{
              marginBottom: isMobile ? 16 : 0,
            }}
          >
            <div
              className="layout-right"
              style={{
                height: '100%',
                padding: isMobile ? '8px' : '12px',
                background: '#fff',
                borderRadius: '8px',
                boxShadow: '0 2px 8px rgba(0,0,0,0.06)',
              }}
            >
              {rightContent}
            </div>
          </Col>
        )}
      </Row>

      {/* 移动端样式 */}
      <style jsx>{`
        .responsive-layout.mobile {
          --layout-padding: 12px;
          --card-padding: 8px;
          --font-size-base: 14px;
        }
        
        .responsive-layout.tablet {
          --layout-padding: 16px;
          --card-padding: 12px;
          --font-size-base: 14px;
        }
        
        .responsive-layout.desktop {
          --layout-padding: 24px;
          --card-padding: 16px;
          --font-size-base: 14px;
        }

        .layout-left,
        .layout-right {
          transition: all 0.3s ease;
        }

        @media (max-width: 768px) {
          .layout-left,
          .layout-right {
            margin-bottom: 16px;
            box-shadow: 0 1px 4px rgba(0,0,0,0.08);
          }
          
          .layout-right:last-child {
            margin-bottom: 0;
          }
        }

        @media (max-width: 576px) {
          .responsive-layout {
            padding: 8px !important;
          }
          
          .layout-left,
          .layout-right {
            padding: 8px !important;
            border-radius: 6px;
          }
        }
      `}</style>
    </div>
  );
};

export default ResponsiveLayout;