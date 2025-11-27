import React, { useCallback, useState, useRef } from 'react';
import { Upload, Button, Progress, Alert, Typography } from 'antd';
import { InboxOutlined, CloudUploadOutlined, DeleteOutlined } from '@ant-design/icons';
import { useUploadStore } from '../../stores/uploadStore';
import { UploadAreaProps } from '../../types';
import { UPLOAD_CONFIG } from '../../utils/constants';
import { UPLOAD_MESSAGES } from '../../utils/messages';
import { useResponsive } from '../../hooks/useResponsive';

const { Dragger } = Upload;
const { Text, Title } = Typography;

/**
 * 图片上传区域组件
 * 支持拖拽上传、点击选择文件、文件验证、上传进度显示
 */
export const UploadArea: React.FC<UploadAreaProps> = ({
  onUploadStart,
  onUploadProgress,
  onUploadSuccess,
  onUploadError,
  disabled = false,
  accept = UPLOAD_CONFIG.ALLOWED_TYPES.join(','),
  maxSize = UPLOAD_CONFIG.MAX_SIZE,
}) => {
  const {
    file,
    progress,
    isUploading,
    error,
    previewUrl,
    s3Path,
    setFile,
    uploadFile,
    clearUpload,
    clearError,
    retryUpload,
  } = useUploadStore();

  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { isMobile, isTablet, isTouch } = useResponsive();

  // 处理文件选择
  const handleFileSelect = useCallback(
    (selectedFile: File) => {
      clearError();
      setFile(selectedFile);
      onUploadStart?.();

      // 自动开始上传
      setTimeout(async () => {
        try {
          const result = await uploadFile();
          onUploadSuccess?.(result);
        } catch (err: any) {
          onUploadError?.(err.message);
        }
      }, 100);
    },
    [setFile, uploadFile, onUploadStart, onUploadSuccess, onUploadError, clearError]
  );

  // 处理拖拽事件
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!disabled) {
      setDragOver(true);
    }
  }, [disabled]);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  }, []);

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
      setDragOver(false);

      if (disabled) return;

      const files = Array.from(e.dataTransfer.files);
      if (files.length > 0) {
        const selectedFile = files[0];
        handleFileSelect(selectedFile);
      }
    },
    [disabled, handleFileSelect]
  );

  // 处理点击选择文件
  const handleClick = useCallback(() => {
    if (!disabled && fileInputRef.current) {
      fileInputRef.current.click();
    }
  }, [disabled]);

  // 处理文件输入变化
  const handleFileInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = e.target.files;
      if (files && files.length > 0) {
        handleFileSelect(files[0]);
      }
      // 清空input值，允许重复选择同一文件
      e.target.value = '';
    },
    [handleFileSelect]
  );

  // 处理重试上传
  const handleRetry = useCallback(async () => {
    try {
      clearError();
      onUploadStart?.();
      const result = await retryUpload();
      onUploadSuccess?.(result);
    } catch (err: any) {
      onUploadError?.(err.message);
    }
  }, [retryUpload, onUploadStart, onUploadSuccess, onUploadError, clearError]);

  // 处理清除上传
  const handleClear = useCallback(() => {
    clearUpload();
  }, [clearUpload]);

  // 格式化文件大小
  const formatFileSize = (bytes: number): string => {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = bytes;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(1)} ${units[unitIndex]}`;
  };

  // 获取上传状态文本
  const getStatusText = (): string => {
    if (isUploading) {
      return `${UPLOAD_MESSAGES.UPLOADING} ${progress}%`;
    }
    if (s3Path) {
      return UPLOAD_MESSAGES.UPLOAD_SUCCESS;
    }
    if (error) {
      return UPLOAD_MESSAGES.UPLOAD_FAILED;
    }
    if (file && !s3Path) {
      return UPLOAD_MESSAGES.FILE_SELECTED;
    }
    return UPLOAD_MESSAGES.SELECT_OR_DROP_FILE;
  };

  // 获取上传区域样式类名
  const getUploadAreaClassName = (): string => {
    const baseClass = 'upload-area';
    const classes = [baseClass];

    if (dragOver) classes.push(`${baseClass}--drag-over`);
    if (disabled) classes.push(`${baseClass}--disabled`);
    if (isUploading) classes.push(`${baseClass}--uploading`);
    if (s3Path) classes.push(`${baseClass}--success`);
    if (error) classes.push(`${baseClass}--error`);

    return classes.join(' ');
  };

  return (
    <div className="upload-container">
      {/* 隐藏的文件输入 */}
      <input
        ref={fileInputRef}
        type="file"
        accept={accept}
        onChange={handleFileInputChange}
        style={{ display: 'none' }}
        disabled={disabled}
      />

      {/* 主上传区域 */}
      <div
        className={getUploadAreaClassName()}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        style={{
          border: `2px dashed ${dragOver ? '#1890ff' : '#d9d9d9'}`,
          borderRadius: isMobile ? '6px' : '8px',
          padding: isMobile ? '24px 16px' : isTablet ? '32px 20px' : '40px 20px',
          textAlign: 'center',
          backgroundColor: dragOver ? '#f0f8ff' : '#fafafa',
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'all 0.3s ease',
          minHeight: isMobile ? '160px' : isTablet ? '180px' : '200px',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          alignItems: 'center',
          // 触摸设备优化
          ...(isTouch && {
            WebkitTapHighlightColor: 'transparent',
            touchAction: 'manipulation',
          }),
          // 移动端优化
          ...(isMobile && {
            fontSize: '14px',
          }),
        }}
      >
        {/* 上传图标 */}
        <div style={{ marginBottom: isMobile ? '12px' : '16px' }}>
          {isUploading ? (
            <CloudUploadOutlined 
              style={{ 
                fontSize: isMobile ? '36px' : isTablet ? '42px' : '48px', 
                color: '#1890ff' 
              }} 
            />
          ) : (
            <InboxOutlined 
              style={{ 
                fontSize: isMobile ? '36px' : isTablet ? '42px' : '48px', 
                color: '#d9d9d9' 
              }} 
            />
          )}
        </div>

        {/* 状态文本 */}
        <Title 
          level={isMobile ? 5 : 4} 
          style={{ 
            margin: '0 0 8px 0', 
            color: '#666',
            fontSize: isMobile ? '16px' : isTablet ? '18px' : '20px'
          }}
        >
          {getStatusText()}
        </Title>

        {/* 文件信息 */}
        {file && (
          <div style={{ marginBottom: '16px' }}>
            <Text type="secondary">
              {file.name} ({formatFileSize(file.size)})
            </Text>
          </div>
        )}

        {/* 上传进度 */}
        {isUploading && (
          <div style={{ 
            width: '100%', 
            maxWidth: isMobile ? '250px' : '300px', 
            marginBottom: isMobile ? '12px' : '16px' 
          }}>
            <Progress
              percent={progress}
              status="active"
              strokeColor="#1890ff"
              showInfo={true}
              size={isMobile ? 'small' : 'default'}
            />
          </div>
        )}

        {/* 提示文本 */}
        {!file && !isUploading && (
          <div style={{ textAlign: 'center', lineHeight: isMobile ? '1.4' : '1.6' }}>
            <Text type="secondary" style={{ fontSize: isMobile ? '14px' : '16px' }}>
              {isMobile ? '点击选择文件' : UPLOAD_MESSAGES.DRAG_DROP_HINT}
            </Text>
            <br />
            <Text type="secondary" style={{ fontSize: isMobile ? '11px' : '12px' }}>
              {UPLOAD_MESSAGES.SUPPORTED_FORMATS}: {UPLOAD_CONFIG.ALLOWED_EXTENSIONS.join(', ')}
            </Text>
            <br />
            <Text type="secondary" style={{ fontSize: isMobile ? '11px' : '12px' }}>
              {UPLOAD_MESSAGES.MAX_SIZE}: {formatFileSize(maxSize)}
            </Text>
          </div>
        )}
      </div>

      {/* 错误提示 */}
      {error && (
        <Alert
          message={UPLOAD_MESSAGES.UPLOAD_ERROR}
          description={error}
          type="error"
          showIcon
          closable
          onClose={clearError}
          style={{ marginTop: '16px' }}
          action={
            <Button size="small" danger onClick={handleRetry} loading={isUploading}>
              {UPLOAD_MESSAGES.RETRY}
            </Button>
          }
        />
      )}

      {/* 成功状态和操作按钮 */}
      {s3Path && !error && (
        <div style={{ marginTop: '16px', textAlign: 'center' }}>
          <Alert
            message={UPLOAD_MESSAGES.UPLOAD_SUCCESS}
            type="success"
            showIcon
            style={{ marginBottom: '16px' }}
          />
          <Button
            icon={<DeleteOutlined />}
            onClick={handleClear}
            disabled={isUploading}
          >
            {UPLOAD_MESSAGES.CLEAR_FILE}
          </Button>
        </div>
      )}

      {/* 上传按钮（备用） */}
      {file && !s3Path && !isUploading && !error && (
        <div style={{ marginTop: '16px', textAlign: 'center' }}>
          <Button
            type="primary"
            icon={<CloudUploadOutlined />}
            onClick={handleRetry}
            size={isMobile ? 'middle' : 'large'}
            style={{
              height: isMobile ? '40px' : '48px',
              fontSize: isMobile ? '14px' : '16px',
              minWidth: isMobile ? '120px' : '140px',
            }}
          >
            {UPLOAD_MESSAGES.START_UPLOAD}
          </Button>
        </div>
      )}

      {/* 响应式样式 */}
      <style jsx>{`
        .upload-container {
          width: 100%;
        }

        .upload-area {
          position: relative;
          overflow: hidden;
        }

        .upload-area--drag-over {
          border-color: #1890ff !important;
          background-color: #f0f8ff !important;
        }

        .upload-area--disabled {
          opacity: 0.6;
          cursor: not-allowed !important;
        }

        .upload-area--uploading {
          pointer-events: none;
        }

        .upload-area--success {
          border-color: #52c41a;
          background-color: #f6ffed;
        }

        .upload-area--error {
          border-color: #ff4d4f;
          background-color: #fff2f0;
        }

        /* 移动端优化 */
        @media (max-width: 767px) {
          .upload-area {
            min-height: 140px !important;
            padding: 20px 12px !important;
          }

          .upload-area:active {
            background-color: #e6f7ff !important;
            transform: scale(0.98);
          }
        }

        /* 平板端优化 */
        @media (min-width: 768px) and (max-width: 1023px) {
          .upload-area {
            min-height: 160px !important;
            padding: 28px 16px !important;
          }
        }

        /* 触摸设备优化 */
        @media (hover: none) and (pointer: coarse) {
          .upload-area {
            -webkit-tap-highlight-color: transparent;
            touch-action: manipulation;
          }

          .upload-area:active {
            background-color: #e6f7ff !important;
          }
        }

        /* 高分辨率屏幕优化 */
        @media (-webkit-min-device-pixel-ratio: 2), (min-resolution: 192dpi) {
          .upload-area {
            border-width: 1px;
          }
        }

        /* 横屏移动设备 */
        @media (max-width: 767px) and (orientation: landscape) {
          .upload-area {
            min-height: 120px !important;
            padding: 16px 12px !important;
          }
        }

        /* 可访问性优化 */
        @media (prefers-reduced-motion: reduce) {
          .upload-area {
            transition: none !important;
          }
        }
      `}</style>
    </div>
  );
};

export default UploadArea;