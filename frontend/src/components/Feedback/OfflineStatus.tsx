import React from 'react';
import { Alert, Button, Space, Tooltip, Progress } from 'antd';
import { WifiOutlined, ReloadOutlined, CloudSyncOutlined, ClearOutlined } from '@ant-design/icons';
import { useNetworkStatus, useServiceWorker } from '../../utils/serviceWorker';
import { useOfflineSupport } from '../../utils/offlineSupport';

/**
 * 离线状态提示组件
 */
export const OfflineStatus: React.FC = () => {
  const isOnline = useNetworkStatus();
  const { hasUpdate, updateServiceWorker } = useServiceWorker();
  const { 
    status: offlineStatus, 
    clearCache, 
    forceSync,
    networkQuality,
    cacheStats 
  } = useOfflineSupport();

  if (isOnline && !hasUpdate && networkQuality !== 'slow') {
    return null;
  }

  const getCacheUsagePercent = () => {
    if (!cacheStats?.imageCache) return 0;
    return Math.round(cacheStats.imageCache.usage * 100);
  };

  const getTotalCacheSize = () => {
    if (!cacheStats) return 0;
    const imageSize = cacheStats.imageCache?.totalSize || 0;
    const requestSize = (cacheStats.requestCache?.size || 0) * 1024; // 估算请求缓存大小
    const swCacheSize = Object.values(cacheStats.serviceWorkerCache || {})
      .reduce((sum, count) => sum + (count * 50), 0); // 估算SW缓存大小
    
    return imageSize + requestSize + swCacheSize;
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  return (
    <div className="fixed top-0 left-0 right-0 z-50">
      {!isOnline && (
        <Alert
          message="网络连接已断开"
          description={
            <div>
              <p>您当前处于离线状态，部分功能可能不可用。应用将在网络恢复后自动同步。</p>
              {cacheStats && (
                <div className="mt-2 text-sm">
                  <p>缓存状态: 图片 {cacheStats.imageCache.itemCount} 个, 请求 {cacheStats.requestCache.size} 个</p>
                  <Progress 
                    percent={getCacheUsagePercent()} 
                    size="small" 
                    format={(percent) => `缓存使用率 ${percent}%`}
                  />
                </div>
              )}
            </div>
          }
          type="warning"
          showIcon
          icon={<WifiOutlined />}
          banner
          action={
            <Space>
              <Button
                size="small"
                type="text"
                onClick={() => window.location.reload()}
                icon={<ReloadOutlined />}
              >
                重试连接
              </Button>
              <Tooltip title="清除所有缓存">
                <Button
                  size="small"
                  type="text"
                  onClick={clearCache}
                  icon={<ClearOutlined />}
                >
                  清除缓存
                </Button>
              </Tooltip>
            </Space>
          }
        />
      )}

      {networkQuality === 'slow' && isOnline && (
        <Alert
          message="网络连接较慢"
          description={
            <div>
              <p>检测到网络连接质量较差，建议在WiFi环境下使用以获得更好体验。</p>
              <div className="mt-2 text-sm">
                <p>总缓存大小: {formatBytes(getTotalCacheSize())}</p>
                <p>缓存命中可以提升加载速度</p>
              </div>
            </div>
          }
          type="warning"
          showIcon
          banner
          action={
            <Space>
              <Button
                size="small"
                type="text"
                onClick={() => window.location.reload()}
                icon={<ReloadOutlined />}
              >
                重新检测
              </Button>
              <Tooltip title="预加载关键资源">
                <Button
                  size="small"
                  type="text"
                  onClick={() => preloadImages([])}
                  icon={<CloudSyncOutlined />}
                >
                  优化缓存
                </Button>
              </Tooltip>
            </Space>
          }
        />
      )}
      
      {hasUpdate && (
        <Alert
          message="应用更新可用"
          description="发现新版本，点击更新以获得最新功能和修复。"
          type="info"
          showIcon
          banner
          action={
            <Space>
              <Button
                size="small"
                type="primary"
                onClick={updateServiceWorker}
              >
                立即更新
              </Button>
            </Space>
          }
        />
      )}

      {isOnline && offlineStatus?.lastSyncTime && (
        <div className="fixed bottom-4 right-4 z-50">
          <Tooltip title={`上次同步: ${offlineStatus.lastSyncTime.toLocaleString()}`}>
            <Button
              size="small"
              type="default"
              onClick={forceSync}
              icon={<CloudSyncOutlined />}
              className="shadow-lg"
            >
              同步数据
            </Button>
          </Tooltip>
        </div>
      )}
    </div>
  );
};

/**
 * 网络状态指示器
 */
export const NetworkIndicator: React.FC = () => {
  const isOnline = useNetworkStatus();
  const { networkQuality, status } = useOfflineSupport();
  
  const getStatusColor = () => {
    if (!isOnline) return 'text-red-600';
    if (networkQuality === 'slow') return 'text-yellow-600';
    return 'text-green-600';
  };

  const getStatusText = () => {
    if (!isOnline) return '离线';
    if (networkQuality === 'slow') return '网络较慢';
    return '在线';
  };

  return (
    <Tooltip title={
      status ? (
        <div>
          <p>网络状态: {getStatusText()}</p>
          <p>缓存: 图片 {status.cacheStats.imageCache.itemCount} 个</p>
          {status.lastSyncTime && (
            <p>上次同步: {status.lastSyncTime.toLocaleString()}</p>
          )}
        </div>
      ) : undefined
    }>
      <div className={`inline-flex items-center space-x-1 text-sm cursor-pointer ${getStatusColor()}`}>
        <WifiOutlined />
        <span>{getStatusText()}</span>
      </div>
    </Tooltip>
  );
};