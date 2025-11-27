import React, { useState, useCallback, useEffect } from 'react';
import { Card, Button, Image, Typography, Space, Spin, Alert } from 'antd';
import { DeleteOutlined, ReloadOutlined, EyeOutlined, CloudDownloadOutlined } from '@ant-design/icons';
import { ImagePreviewProps } from '../../types';
import { UPLOAD_MESSAGES } from '../../utils/messages';
import { useResponsive } from '../../hooks/useResponsive';
import { useOfflineSupport } from '../../utils/offlineSupport';
import { useCachedImage } from '../../utils/imageCache';

const { Text, Title } = Typography;

/**
 * 图片预览组件
 * 在页面左半部分显示上传的图片，支持CloudFront URL加载、删除和重新上传功能
 */
export const ImagePreview: React.FC<ImagePreviewProps> = ({
  imageUrl,
  s3Path,
  onRemove,
  loading = false,
  alt = '预览图片',
}) => {
  const [imageLoading, setImageLoading] = useState(true);
  const [imageError, setImageError] = useState(false);
  const [previewVisible, setPreviewVisible] = useState(false);
  const { isMobile, isTablet, isTouch } = useResponsive();
  const { isOnline, networkQuality } = useOfflineSupport();
  
  // 使用缓存的图片
  const { cachedUrl, loading: cacheLoading, error: cacheError } = useCachedImage(
    imageUrl, 
    networkQuality === 'slow' || !isOnline // 在慢网络或离线时预加载
  );
  
  // 使用缓存的URL或原始URL
  const displayUrl = cachedUrl || imageUrl;

  // 处理图片加载完成
  const handleImageLoad = useCallback(() => {
    setImageLoading(false);
    setImageError(false);
  }, []);

  // 处理图片加载错误
  const handleImageError = useCallback(() => {
    setImageLoading(false);
    setImageError(true);
  }, []);

  // 处理删除图片
  const handleRemove = useCallback(() => {
    onRemove();
  }, [onRemove]);

  // 处理预览图片
  const handlePreview = useCallback(() => {
    setPreviewVisible(true);
  }, []);

  // 获取文件名从S3路径
  const getFileName = (path: string): string => {
    if (!path) return 'Unknown';
    
    // 从S3路径或URL中提取文件名
    const parts = path.split('/');
    const fileName = parts[parts.length - 1];
    
    // 如果文件名包含时间戳前缀，尝试提取原始名称
    const match = fileName.match(/^\d+_[a-f0-9]+_(.+)$/);
    return match ? match[1] : fileName;
  };

  // 格式化文件大小（如果有的话）
  const formatFileSize = (bytes?: number): string => {
    if (!bytes) return '';
    
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  // 如果没有图片URL，显示空状态
  if (!imageUrl) {
    return (
      <Card
        className="image-preview-card"
        style={{
          height: isMobile ? '200px' : isTablet ? '300px' : '400px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ textAlign: 'center', color: '#999' }}>
          <EyeOutlined 
            style={{ 
              fontSize: isMobile ? '32px' : '48px', 
              marginBottom: isMobile ? '12px' : '16px' 
            }} 
          />
          <div>
            <Text type="secondary" style={{ fontSize: isMobile ? '14px' : '16px' }}>
              暂无图片预览
            </Text>
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="image-preview-container">
      <Card
        className="image-preview-card"
        title={
          <div style={{ 
            display: 'flex', 
            justifyContent: 'space-between', 
            alignItems: 'center',
            flexWrap: isMobile ? 'wrap' : 'nowrap',
            gap: isMobile ? '8px' : '0'
          }}>
            <Title level={isMobile ? 5 : 4} style={{ margin: 0, fontSize: isMobile ? '16px' : '18px' }}>
              图片预览
            </Title>
            <Space size={isMobile ? 'small' : 'middle'}>
              <Button
                icon={<EyeOutlined />}
                onClick={handlePreview}
                disabled={loading || imageError}
                size={isMobile ? 'small' : 'middle'}
                style={{
                  ...(isMobile && {
                    padding: '4px 8px',
                    height: '32px',
                    fontSize: '12px',
                  }),
                }}
              >
                {isMobile ? '大图' : '查看大图'}
              </Button>
              <Button
                icon={<DeleteOutlined />}
                onClick={handleRemove}
                disabled={loading}
                danger
                size={isMobile ? 'small' : 'middle'}
                style={{
                  ...(isMobile && {
                    padding: '4px 8px',
                    height: '32px',
                    fontSize: '12px',
                  }),
                }}
              >
                删除
              </Button>
            </Space>
          </div>
        }
        style={{ 
          width: '100%',
          ...(isTouch && {
            WebkitTapHighlightColor: 'transparent',
          }),
        }}
      >
        {/* 加载状态 */}
        {loading && (
          <div
            style={{
              height: isMobile ? '200px' : isTablet ? '250px' : '300px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <Spin 
              size={isMobile ? 'default' : 'large'} 
              tip={isMobile ? '加载中...' : '加载中...'} 
            />
          </div>
        )}

        {/* 图片加载错误 */}
        {(imageError || cacheError) && !loading && (
          <div style={{ height: isMobile ? '200px' : isTablet ? '250px' : '300px' }}>
            <Alert
              message="图片加载失败"
              description={
                !isOnline 
                  ? "离线状态下无法加载图片，请连接网络后重试"
                  : isMobile 
                    ? "无法加载图片" 
                    : "无法加载图片，请检查网络连接或重新上传"
              }
              type="error"
              showIcon
              action={
                <Space>
                  <Button
                    size="small"
                    icon={<ReloadOutlined />}
                    onClick={() => {
                      setImageError(false);
                      setImageLoading(true);
                    }}
                  >
                    重试
                  </Button>
                  {!isOnline && cachedUrl && (
                    <Button
                      size="small"
                      icon={<CloudDownloadOutlined />}
                      onClick={() => {
                        // 尝试使用缓存版本
                        setImageError(false);
                        setImageLoading(false);
                      }}
                    >
                      使用缓存
                    </Button>
                  )}
                </Space>
              }
            />
          </div>
        )}

        {/* 图片显示 */}
        {!loading && !imageError && !cacheError && (
          <div className="image-preview-content">
            <div
              style={{
                position: 'relative',
                textAlign: 'center',
                marginBottom: '16px',
              }}
            >
              {/* 图片加载指示器 */}
              {(imageLoading || cacheLoading) && (
                <div
                  style={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    zIndex: 1,
                  }}
                >
                  <Spin 
                    size="large" 
                    tip={cacheLoading ? "缓存中..." : "加载中..."}
                  />
                </div>
              )}

              {/* 缓存状态指示器 */}
              {cachedUrl && !cacheLoading && (
                <div
                  style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    background: 'rgba(0, 0, 0, 0.6)',
                    color: 'white',
                    padding: '4px 8px',
                    borderRadius: '4px',
                    fontSize: '12px',
                    zIndex: 2,
                  }}
                >
                  已缓存
                </div>
              )}

              {/* 图片 */}
              <Image
                src={displayUrl}
                alt={alt}
                style={{
                  maxWidth: '100%',
                  maxHeight: isMobile ? '200px' : isTablet ? '250px' : '300px',
                  objectFit: 'contain',
                  borderRadius: isMobile ? '6px' : '8px',
                  opacity: (imageLoading || cacheLoading) ? 0.3 : 1,
                  transition: 'opacity 0.3s ease',
                  cursor: isTouch ? 'pointer' : 'default',
                }}
                onLoad={handleImageLoad}
                onError={handleImageError}
                preview={{
                  visible: previewVisible,
                  onVisibleChange: setPreviewVisible,
                  mask: false, // 禁用默认的预览遮罩，使用自定义按钮
                }}
              />
            </div>

            {/* 图片信息 */}
            <div className="image-info">
              <Space 
                direction="vertical" 
                size={isMobile ? 'small' : 'middle'} 
                style={{ width: '100%' }}
              >
                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  alignItems: isMobile ? 'flex-start' : 'center',
                  flexDirection: isMobile ? 'column' : 'row',
                  gap: isMobile ? '4px' : '0'
                }}>
                  <Text type="secondary" style={{ fontSize: isMobile ? '12px' : '14px' }}>
                    文件名:
                  </Text>
                  <Text 
                    style={{ 
                      fontSize: isMobile ? '12px' : '14px',
                      wordBreak: 'break-all'
                    }}
                  >
                    {getFileName(s3Path)}
                  </Text>
                </div>
                
                {s3Path && !isMobile && (
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <Text type="secondary" style={{ fontSize: '14px' }}>存储路径:</Text>
                    <Text
                      ellipsis={{ tooltip: s3Path }}
                      style={{ maxWidth: isTablet ? '150px' : '200px' }}
                      code
                    >
                      {s3Path}
                    </Text>
                  </div>
                )}

                <div style={{ 
                  display: 'flex', 
                  justifyContent: 'space-between',
                  alignItems: 'center'
                }}>
                  <Text type="secondary" style={{ fontSize: isMobile ? '12px' : '14px' }}>
                    状态:
                  </Text>
                  <Space size="small">
                    <Text 
                      type="success" 
                      style={{ fontSize: isMobile ? '12px' : '14px' }}
                    >
                      已上传
                    </Text>
                    {cachedUrl && (
                      <Text 
                        type="secondary" 
                        style={{ fontSize: isMobile ? '10px' : '12px' }}
                      >
                        (已缓存)
                      </Text>
                    )}
                    {!isOnline && (
                      <Text 
                        type="warning" 
                        style={{ fontSize: isMobile ? '10px' : '12px' }}
                      >
                        (离线)
                      </Text>
                    )}
                  </Space>
                </div>
              </Space>
            </div>
          </div>
        )}
      </Card>

      {/* 操作提示 */}
      {!isMobile && (
        <div style={{ marginTop: '16px', textAlign: 'center' }}>
          <Text type="secondary" style={{ fontSize: '12px' }}>
            点击"查看大图"可以查看完整尺寸的图片
          </Text>
        </div>
      )}

      {/* 响应式样式 */}
      <style jsx>{`
        .image-preview-container {
          width: 100%;
        }

        .image-preview-card {
          transition: all 0.3s ease;
        }

        .image-preview-content {
          width: 100%;
        }

        .image-info {
          background: #fafafa;
          padding: 12px;
          border-radius: 6px;
          margin-top: 12px;
        }

        /* 移动端优化 */
        @media (max-width: 767px) {
          .image-preview-card .ant-card-head {
            padding: 12px 16px !important;
          }

          .image-preview-card .ant-card-body {
            padding: 12px 16px !important;
          }

          .image-info {
            padding: 8px 12px !important;
            margin-top: 8px !important;
          }
        }

        /* 平板端优化 */
        @media (min-width: 768px) and (max-width: 1023px) {
          .image-preview-card .ant-card-head {
            padding: 14px 20px !important;
          }

          .image-preview-card .ant-card-body {
            padding: 14px 20px !important;
          }
        }

        /* 触摸设备优化 */
        @media (hover: none) and (pointer: coarse) {
          .image-preview-card {
            -webkit-tap-highlight-color: transparent;
          }

          .image-preview-card .ant-btn:active {
            transform: scale(0.95);
          }
        }

        /* 高分辨率屏幕优化 */
        @media (-webkit-min-device-pixel-ratio: 2), (min-resolution: 192dpi) {
          .image-preview-card {
            border-width: 0.5px;
          }
        }

        /* 横屏移动设备 */
        @media (max-width: 767px) and (orientation: landscape) {
          .image-preview-card .ant-card-body {
            padding: 8px 16px !important;
          }
        }

        /* 可访问性优化 */
        @media (prefers-reduced-motion: reduce) {
          .image-preview-card,
          .image-preview-content img {
            transition: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default ImagePreview;