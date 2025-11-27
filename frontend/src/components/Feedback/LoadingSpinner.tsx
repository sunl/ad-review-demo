import React from 'react';
import { Spin } from 'antd';
import { LoadingOutlined } from '@ant-design/icons';

export interface LoadingSpinnerProps {
  size?: 'small' | 'default' | 'large';
  tip?: string;
  spinning?: boolean;
  children?: React.ReactNode;
  className?: string;
  style?: React.CSSProperties;
  customIcon?: React.ReactNode;
}

/**
 * 加载指示器组件
 * 支持不同样式和大小的加载状态显示
 * 可以包装其他组件或独立使用
 */
export const LoadingSpinner: React.FC<LoadingSpinnerProps> = ({
  size = 'default',
  tip,
  spinning = true,
  children,
  className = '',
  style,
  customIcon,
  ...props
}) => {
  // 根据大小设置图标尺寸
  const getIconSize = () => {
    switch (size) {
      case 'small':
        return 14;
      case 'large':
        return 24;
      default:
        return 18;
    }
  };

  // 自定义加载图标
  const indicator = customIcon || (
    <LoadingOutlined 
      style={{ 
        fontSize: getIconSize(),
        color: '#1890ff'
      }} 
      spin 
    />
  );

  return (
    <Spin
      indicator={indicator}
      size={size}
      tip={tip}
      spinning={spinning}
      className={`${className}`}
      style={style}
      {...props}
    >
      {children}
    </Spin>
  );
};

export default LoadingSpinner;