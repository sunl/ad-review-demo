import React, { CSSProperties } from 'react';
import { useResponsive, useResponsiveValue } from '../../hooks/useResponsive';

interface ResponsiveContainerProps {
  children: React.ReactNode;
  className?: string;
  style?: CSSProperties;
  maxWidth?: {
    mobile?: number | string;
    tablet?: number | string;
    desktop?: number | string;
    large?: number | string;
    default: number | string;
  };
  padding?: {
    mobile?: number | string;
    tablet?: number | string;
    desktop?: number | string;
    large?: number | string;
    default: number | string;
  };
  margin?: {
    mobile?: number | string;
    tablet?: number | string;
    desktop?: number | string;
    large?: number | string;
    default: number | string;
  };
  center?: boolean;
  fluid?: boolean;
}

/**
 * 响应式容器组件
 * 提供响应式的最大宽度、内边距和外边距
 */
export const ResponsiveContainer: React.FC<ResponsiveContainerProps> = ({
  children,
  className = '',
  style = {},
  maxWidth,
  padding,
  margin,
  center = true,
  fluid = false,
}) => {
  const { screenSize, isMobile, isTouch } = useResponsive();

  // 获取响应式值
  const responsiveMaxWidth = useResponsiveValue(
    maxWidth || {
      mobile: '100%',
      tablet: '100%',
      desktop: '1200px',
      large: '1400px',
      default: '100%',
    }
  );

  const responsivePadding = useResponsiveValue(
    padding || {
      mobile: '12px',
      tablet: '16px',
      desktop: '24px',
      large: '32px',
      default: '16px',
    }
  );

  const responsiveMargin = useResponsiveValue(
    margin || {
      mobile: '0',
      tablet: '0 auto',
      desktop: '0 auto',
      large: '0 auto',
      default: '0 auto',
    }
  );

  const containerStyle: CSSProperties = {
    width: '100%',
    maxWidth: fluid ? '100%' : responsiveMaxWidth,
    padding: responsivePadding,
    margin: center ? responsiveMargin : '0',
    boxSizing: 'border-box',
    // 触摸设备优化
    ...(isTouch && {
      WebkitTapHighlightColor: 'transparent',
      touchAction: 'manipulation',
    }),
    // 移动端优化
    ...(isMobile && {
      WebkitOverflowScrolling: 'touch',
      overflowX: 'hidden',
    }),
    ...style,
  };

  return (
    <div
      className={`
        responsive-container
        responsive-container--${screenSize}
        ${isTouch ? 'responsive-container--touch' : ''}
        ${className}
      `}
      style={containerStyle}
    >
      {children}
      
      {/* 响应式样式 */}
      <style jsx>{`
        .responsive-container {
          transition: padding 0.3s ease, margin 0.3s ease;
        }

        .responsive-container--mobile {
          --container-padding: 12px;
          --container-margin: 0;
        }

        .responsive-container--tablet {
          --container-padding: 16px;
          --container-margin: 0 auto;
        }

        .responsive-container--desktop {
          --container-padding: 24px;
          --container-margin: 0 auto;
        }

        .responsive-container--large {
          --container-padding: 32px;
          --container-margin: 0 auto;
        }

        .responsive-container--touch {
          -webkit-tap-highlight-color: transparent;
          touch-action: manipulation;
        }

        /* 移动端特殊处理 */
        @media (max-width: 767px) {
          .responsive-container {
            padding-left: max(12px, env(safe-area-inset-left));
            padding-right: max(12px, env(safe-area-inset-right));
          }
        }

        /* 平板端特殊处理 */
        @media (min-width: 768px) and (max-width: 1023px) {
          .responsive-container {
            padding-left: max(16px, env(safe-area-inset-left));
            padding-right: max(16px, env(safe-area-inset-right));
          }
        }

        /* 桌面端特殊处理 */
        @media (min-width: 1024px) {
          .responsive-container {
            padding-left: max(24px, env(safe-area-inset-left));
            padding-right: max(24px, env(safe-area-inset-right));
          }
        }

        /* 大屏幕特殊处理 */
        @media (min-width: 1440px) {
          .responsive-container {
            padding-left: max(32px, env(safe-area-inset-left));
            padding-right: max(32px, env(safe-area-inset-right));
          }
        }

        /* 横屏移动设备 */
        @media (max-width: 767px) and (orientation: landscape) {
          .responsive-container {
            padding-top: 8px;
            padding-bottom: 8px;
          }
        }

        /* 高分辨率屏幕优化 */
        @media (-webkit-min-device-pixel-ratio: 2), (min-resolution: 192dpi) {
          .responsive-container {
            -webkit-font-smoothing: antialiased;
            -moz-osx-font-smoothing: grayscale;
          }
        }
      `}</style>
    </div>
  );
};

export default ResponsiveContainer;