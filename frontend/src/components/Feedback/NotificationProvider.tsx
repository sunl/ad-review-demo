import React, { createContext, useContext, useCallback, useState } from 'react';
import { notification, Button } from 'antd';
import { WifiOutlined, ReloadOutlined } from '@ant-design/icons';
import type { AppError } from '../../types';
import { ErrorType } from '../../types';
import { errorService } from '../../services/errorService';
import { networkErrorHandler } from '../../utils/networkErrorHandler';

export interface NotificationConfig {
  message: string;
  description?: string;
  duration?: number;
  className?: string;
  type?: 'success' | 'info' | 'warning' | 'error';
  action?: {
    label: string;
    onClick: () => void;
  };
}

interface NotificationContextType {
  showSuccess: (config: NotificationConfig) => void;
  showError: (config: NotificationConfig) => void;
  showWarning: (config: NotificationConfig) => void;
  showInfo: (config: NotificationConfig) => void;
  showAppError: (error: AppError) => void;
  showNetworkError: (error: AppError) => void;
  showRetryableError: (error: AppError, retryFn: () => void) => void;
  showDetailedError: (error: AppError, options?: {
    showAllActions?: boolean;
    autoHide?: boolean;
  }) => void;
  destroy: (key?: string) => void;
  destroyAll: () => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

interface NotificationProviderProps {
  children: React.ReactNode;
}

/**
 * 增强的通知提供者组件
 * 提供全局通知功能，支持错误处理、重试机制和网络状态提示
 */
export const NotificationProvider: React.FC<NotificationProviderProps> = ({ children }) => {
  const [networkStatus, setNetworkStatus] = useState(networkErrorHandler.getNetworkStatus());

  // 配置全局通知样式
  React.useEffect(() => {
    notification.config({
      placement: 'topRight',
      duration: 4.5,
      maxCount: 5,
    });

    // 监听网络状态变化
    const handleOnline = () => {
      setNetworkStatus(true);
      showSuccess({
        message: '网络连接已恢复',
        description: '您现在可以正常使用所有功能',
      });
    };

    const handleOffline = () => {
      setNetworkStatus(false);
      showWarning({
        message: '网络连接已断开',
        description: '部分功能可能无法正常使用，请检查网络连接',
      });
    };

    networkErrorHandler.addOnlineListener(handleOnline);
    networkErrorHandler.addOfflineListener(handleOffline);

    return () => {
      networkErrorHandler.removeOnlineListener(handleOnline);
      networkErrorHandler.removeOfflineListener(handleOffline);
    };
  }, []);

  const showSuccess = useCallback((config: NotificationConfig) => {
    const notificationConfig: any = {
      ...config,
      className: `notification-success ${config.className || ''}`,
    };

    // 添加操作按钮
    if (config.action) {
      notificationConfig.btn = (
        <Button
          type="primary"
          size="small"
          onClick={() => {
            config.action!.onClick();
            notification.destroy();
          }}
        >
          {config.action.label}
        </Button>
      );
      notificationConfig.duration = 0; // 有操作按钮时不自动关闭
    }

    notification.success(notificationConfig);
  }, []);

  const showError = useCallback((config: NotificationConfig) => {
    const notificationConfig: any = {
      ...config,
      duration: config.duration || 6, // 错误通知显示更长时间
      className: `notification-error ${config.className || ''}`,
    };

    // 添加操作按钮
    if (config.action) {
      notificationConfig.btn = (
        <Button
          type="primary"
          size="small"
          danger
          icon={<ReloadOutlined />}
          onClick={() => {
            config.action!.onClick();
            notification.destroy();
          }}
        >
          {config.action.label}
        </Button>
      );
      notificationConfig.duration = 0; // 有操作按钮时不自动关闭
    }

    notification.error(notificationConfig);
  }, []);

  const showWarning = useCallback((config: NotificationConfig) => {
    const notificationConfig: any = {
      ...config,
      className: `notification-warning ${config.className || ''}`,
    };

    // 添加操作按钮
    if (config.action) {
      notificationConfig.btn = (
        <Button
          type="primary"
          size="small"
          onClick={() => {
            config.action!.onClick();
            notification.destroy();
          }}
        >
          {config.action.label}
        </Button>
      );
      notificationConfig.duration = 0; // 有操作按钮时不自动关闭
    }

    notification.warning(notificationConfig);
  }, []);

  const showInfo = useCallback((config: NotificationConfig) => {
    const notificationConfig: any = {
      ...config,
      className: `notification-info ${config.className || ''}`,
    };

    // 添加操作按钮
    if (config.action) {
      notificationConfig.btn = (
        <Button
          type="primary"
          size="small"
          onClick={() => {
            config.action!.onClick();
            notification.destroy();
          }}
        >
          {config.action.label}
        </Button>
      );
      notificationConfig.duration = 0; // 有操作按钮时不自动关闭
    }

    notification.info(notificationConfig);
  }, []);

  const showAppError = useCallback((error: AppError) => {
    const userMessage = errorService.getUserFriendlyMessage(error);
    const recoveryActions = errorService.getRecoveryActions(error);
    
    let action: { label: string; onClick: () => void } | undefined;
    
    // 如果有恢复操作，显示主要操作按钮
    if (recoveryActions.length > 0) {
      const primaryAction = recoveryActions.find(a => a.primary) || recoveryActions[0];
      action = {
        label: primaryAction.label,
        onClick: primaryAction.action,
      };
    }

    showError({
      message: userMessage,
      description: error.message !== userMessage ? error.message : undefined,
      action,
    });
  }, [showError]);

  const showNetworkError = useCallback((error: AppError) => {
    const isOnline = networkErrorHandler.getNetworkStatus();
    
    if (!isOnline) {
      showError({
        message: '网络连接已断开',
        description: '请检查您的网络连接后重试',
        action: {
          label: '检查网络',
          onClick: () => {
            networkErrorHandler.checkNetworkStatus();
          }
        }
      });
    } else {
      showError({
        message: '网络请求失败',
        description: '请检查网络连接或稍后重试',
        action: {
          label: '重试',
          onClick: () => {
            window.location.reload();
          }
        }
      });
    }
  }, [showError]);

  const showRetryableError = useCallback((error: AppError, retryFn: () => void) => {
    const userMessage = errorService.getUserFriendlyMessage(error);
    const recoveryActions = errorService.getRecoveryActions(error);
    
    // 优先使用主要恢复操作，否则使用提供的重试函数
    const primaryAction = recoveryActions.find(action => action.primary);
    const actionToUse = primaryAction || { label: '重试', action: retryFn };
    
    showError({
      message: userMessage,
      description: error.retryable ? '点击重试按钮重新尝试操作' : '请尝试以下操作来解决问题',
      action: {
        label: actionToUse.label,
        onClick: actionToUse.action
      }
    });
  }, [showError]);

  const showDetailedError = useCallback((error: AppError, options?: {
    showAllActions?: boolean;
    autoHide?: boolean;
  }) => {
    const userMessage = errorService.getUserFriendlyMessage(error);
    const recoveryActions = errorService.getRecoveryActions(error);
    const { showAllActions = false, autoHide = true } = options || {};
    
    // 如果要显示所有操作，创建一个包含多个按钮的通知
    if (showAllActions && recoveryActions.length > 1) {
      const actionButtons = recoveryActions.map((action, index) => (
        <Button
          key={index}
          type={action.primary ? 'primary' : 'default'}
          size="small"
          onClick={() => {
            action.action();
            notification.destroy();
          }}
          style={{ marginRight: index < recoveryActions.length - 1 ? 8 : 0 }}
        >
          {action.label}
        </Button>
      ));

      notification.error({
        message: userMessage,
        description: error.message !== userMessage ? error.message : undefined,
        btn: <Space>{actionButtons}</Space>,
        duration: autoHide ? 8 : 0, // 更长的显示时间或不自动隐藏
        className: 'notification-error-detailed',
      });
    } else {
      // 显示单个主要操作
      const primaryAction = recoveryActions.find(action => action.primary) || recoveryActions[0];
      
      showError({
        message: userMessage,
        description: error.message !== userMessage ? error.message : undefined,
        action: primaryAction ? {
          label: primaryAction.label,
          onClick: primaryAction.action
        } : undefined
      });
    }
  }, [showError]);

  const destroy = useCallback((key?: string) => {
    if (key) {
      notification.destroy(key);
    }
  }, []);

  const destroyAll = useCallback(() => {
    notification.destroy();
  }, []);

  const value: NotificationContextType = {
    showSuccess,
    showError,
    showWarning,
    showInfo,
    showAppError,
    showNetworkError,
    showRetryableError,
    showDetailedError,
    destroy,
    destroyAll,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
      {/* 网络状态指示器 */}
      {!networkStatus && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            backgroundColor: '#faad14',
            color: 'white',
            padding: '8px 16px',
            textAlign: 'center',
            zIndex: 9999,
            fontSize: '14px',
          }}
        >
          <WifiOutlined style={{ marginRight: 8 }} />
          网络连接已断开，部分功能可能无法正常使用
        </div>
      )}
    </NotificationContext.Provider>
  );
};

/**
 * 使用通知的Hook
 */
export const useNotification = (): NotificationContextType => {
  const context = useContext(NotificationContext);
  if (!context) {
    throw new Error('useNotification must be used within a NotificationProvider');
  }
  return context;
};

export default NotificationProvider;