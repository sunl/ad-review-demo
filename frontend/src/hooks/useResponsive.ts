import { useState, useEffect } from 'react';
import { Grid } from 'antd';

const { useBreakpoint } = Grid;

export interface ResponsiveInfo {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  isLargeDesktop: boolean;
  screenSize: 'mobile' | 'tablet' | 'desktop' | 'large';
  width: number;
  height: number;
}

export interface TouchInfo {
  isTouch: boolean;
  maxTouchPoints: number;
  orientation: 'portrait' | 'landscape';
}

/**
 * 响应式设计Hook
 * 提供屏幕尺寸、设备类型和触摸信息
 */
export const useResponsive = (): ResponsiveInfo & TouchInfo => {
  const screens = useBreakpoint();
  const [dimensions, setDimensions] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1200,
    height: typeof window !== 'undefined' ? window.innerHeight : 800,
  });

  // 更新窗口尺寸
  useEffect(() => {
    const handleResize = () => {
      setDimensions({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // 判断设备类型
  const isMobile = !screens.md || dimensions.width < 768;
  const isTablet = screens.md && !screens.lg && dimensions.width >= 768 && dimensions.width < 1024;
  const isDesktop = screens.lg && dimensions.width >= 1024 && dimensions.width < 1440;
  const isLargeDesktop = screens.xl && dimensions.width >= 1440;

  // 获取屏幕尺寸类别
  const getScreenSize = (): 'mobile' | 'tablet' | 'desktop' | 'large' => {
    if (isMobile) return 'mobile';
    if (isTablet) return 'tablet';
    if (isLargeDesktop) return 'large';
    return 'desktop';
  };

  // 触摸设备检测
  const isTouch = typeof window !== 'undefined' && (
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0 ||
    (navigator as any).msMaxTouchPoints > 0
  );

  const maxTouchPoints = typeof navigator !== 'undefined' 
    ? navigator.maxTouchPoints || (navigator as any).msMaxTouchPoints || 0
    : 0;

  // 屏幕方向
  const orientation = dimensions.width > dimensions.height ? 'landscape' : 'portrait';

  return {
    isMobile,
    isTablet,
    isDesktop,
    isLargeDesktop,
    screenSize: getScreenSize(),
    width: dimensions.width,
    height: dimensions.height,
    isTouch,
    maxTouchPoints,
    orientation,
  };
};

/**
 * 响应式值Hook
 * 根据屏幕尺寸返回不同的值
 */
export const useResponsiveValue = <T>(values: {
  mobile?: T;
  tablet?: T;
  desktop?: T;
  large?: T;
  default: T;
}): T => {
  const { screenSize } = useResponsive();
  
  return values[screenSize] ?? values.default;
};

/**
 * 媒体查询Hook
 * 监听特定的媒体查询条件
 */
export const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const mediaQuery = window.matchMedia(query);
    setMatches(mediaQuery.matches);

    const handleChange = (event: MediaQueryListEvent) => {
      setMatches(event.matches);
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [query]);

  return matches;
};

/**
 * 预定义的媒体查询
 */
export const useCommonMediaQueries = () => {
  const isSmallMobile = useMediaQuery('(max-width: 480px)');
  const isMobile = useMediaQuery('(max-width: 767px)');
  const isTablet = useMediaQuery('(min-width: 768px) and (max-width: 1023px)');
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  const isLargeScreen = useMediaQuery('(min-width: 1440px)');
  const isPortrait = useMediaQuery('(orientation: portrait)');
  const isLandscape = useMediaQuery('(orientation: landscape)');
  const prefersReducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  const prefersDarkMode = useMediaQuery('(prefers-color-scheme: dark)');

  return {
    isSmallMobile,
    isMobile,
    isTablet,
    isDesktop,
    isLargeScreen,
    isPortrait,
    isLandscape,
    prefersReducedMotion,
    prefersDarkMode,
  };
};

export default useResponsive;