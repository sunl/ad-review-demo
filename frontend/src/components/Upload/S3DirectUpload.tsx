import React, { useCallback, useState } from 'react';
import { Upload, Button, Progress, Alert, Card, Space, Typography, Tag } from 'antd';
import { InboxOutlined, CloudUploadOutlined, ReloadOutlined, DeleteOutlined } from '@ant-design/icons';
import { useUploadStore } from '../../stores/uploadStore';
import { s3DirectUploadService } from '../../services/s3DirectUploadService';

const { Dragger } = Upload;
const { Text, Title } = Typography;

interface S3DirectUploadProps {
  onUploadSuccess?: (result: any) => void;
  onUploadError?: (error: string) => void;
  disabled?: boolean;
  objectPrefix?: string;
}

/**
 * S3直接上传组件 - 使用STS临时凭证
 */
export const S3DirectUpload: React.FC<S3DirectUploadProps> = ({
  onUploadSuccess,
  onUploadError,
  disabled = false,
  objectPrefix = 'ad-images/',
}) => {
  const {
    file,
    s3Path,
    previewUrl,
    progress,
    isUploading,
    error,
    uploadResult,
    setFile,
    uploadFile,
    retryUpload,
    clearUpload,
    clearError,
    hasFileToUpload,
    hasUploadedFile,
    getCredentialsStatus,
  } = useUploadStore();

  const [credentialsInfo, setCredentialsInfo] = useState<any>(null);

  // 处理文件选择
  const handleFileSelect = useCallback((file: File) => {
    if (!file) return false;
    
    console.log('📁 选择文件:', file.name, file.type, file.size);
    
    // 清除之前的错误
    clearError();
    
    // 设置文件（会自动验证）
    setFile(file);
    
    // 更新凭证状态信息
    const status = getCredentialsStatus();
    setCredentialsInfo(status);
    
    return false; // 阻止默认上传行为
  }, [setFile, clearError, getCredentialsStatus]);

  // 处理上传
  const handleUpload = useCallback(async () => {
    if (!hasFileToUpload()) {
      onUploadError?.('请先选择文件');
      return;
    }

    try {
      const result = await uploadFile();
      onUploadSuccess?.(result);
    } catch (error: any) {
      const errorMessage = error?.message || '上传失败';
      onUploadError?.(errorMessage);
    }
  }, [hasFileToUpload, uploadFile, onUploadSuccess, onUploadError]);

  // 处理重试上传
  const handleRetryUpload = useCallback(async () => {
    try {
      const result = await retryUpload();
      onUploadSuccess?.(result);
    } catch (error: any) {
      const errorMessage = error?.message || '重试上传失败';
      onUploadError?.(errorMessage);
    }
  }, [retryUpload, onUploadSuccess, onUploadError]);

  // 处理清除
  const handleClear = useCallback(() => {
    clearUpload();
    setCredentialsInfo(null);
  }, [clearUpload]);

  // 获取凭证状态信息
  const handleRefreshCredentialsInfo = useCallback(() => {
    const status = getCredentialsStatus();
    setCredentialsInfo(status);
  }, [getCredentialsStatus]);

  // 渲染上传区域
  const renderUploadArea = () => {
    if (hasUploadedFile()) {
      return (
        <Card>
          <Space direction="vertical" style={{ width: '100%' }}>
            <div style={{ textAlign: 'center' }}>
              <img
                src={previewUrl || ''}
                alt="上传的图片"
                style={{
                  maxWidth: '100%',
                  maxHeight: '300px',
                  objectFit: 'contain',
                }}
              />
            </div>
            
            <Space wrap>
              <Tag color="success">上传成功</Tag>
              <Text type="secondary">S3路径: {s3Path}</Text>
            </Space>
            
            <Space>
              <Button 
                icon={<DeleteOutlined />} 
                onClick={handleClear}
                disabled={disabled}
              >
                重新选择
              </Button>
              <Button 
                type="link" 
                href={previewUrl || ''} 
                target="_blank"
                disabled={!previewUrl}
              >
                查看原图
              </Button>
            </Space>
          </Space>
        </Card>
      );
    }

    return (
      <Dragger
        name="file"
        multiple={false}
        accept="image/*"
        beforeUpload={handleFileSelect}
        showUploadList={false}
        disabled={disabled || isUploading}
        customRequest={() => {}}
      >
        <p className="ant-upload-drag-icon">
          <InboxOutlined />
        </p>
        <p className="ant-upload-text">
          点击或拖拽文件到此区域上传
        </p>
        <p className="ant-upload-hint">
          支持 JPG、PNG、GIF 格式，文件大小不超过 5MB
        </p>
      </Dragger>
    );
  };

  // 渲染上传控制
  const renderUploadControls = () => {
    if (!hasFileToUpload() || hasUploadedFile()) {
      return null;
    }

    return (
      <Space direction="vertical" style={{ width: '100%' }}>
        {/* 文件信息 */}
        <Card size="small">
          <Space direction="vertical" style={{ width: '100%' }}>
            <Text strong>选中文件: {file?.name}</Text>
            <Text type="secondary">
              大小: {file ? (file.size / 1024 / 1024).toFixed(2) : 0} MB
            </Text>
            <Text type="secondary">
              类型: {file?.type}
            </Text>
          </Space>
        </Card>

        {/* 上传进度 */}
        {isUploading && (
          <Progress 
            percent={progress} 
            status={progress === 100 ? 'success' : 'active'}
            strokeColor={{
              '0%': '#108ee9',
              '100%': '#87d068',
            }}
          />
        )}

        {/* 上传按钮 */}
        <Space>
          <Button
            type="primary"
            icon={<CloudUploadOutlined />}
            onClick={handleUpload}
            loading={isUploading}
            disabled={disabled}
          >
            {isUploading ? '上传中...' : '开始上传'}
          </Button>
          
          <Button
            icon={<DeleteOutlined />}
            onClick={handleClear}
            disabled={disabled || isUploading}
          >
            取消
          </Button>
        </Space>
      </Space>
    );
  };

  // 渲染错误信息
  const renderError = () => {
    if (!error) return null;

    return (
      <Alert
        message="上传失败"
        description={error}
        type="error"
        showIcon
        closable
        onClose={clearError}
        action={
          <Space>
            <Button 
              size="small" 
              icon={<ReloadOutlined />}
              onClick={handleRetryUpload}
              disabled={disabled || isUploading}
            >
              重试
            </Button>
          </Space>
        }
      />
    );
  };

  // 渲染凭证状态信息（开发模式）
  const renderCredentialsInfo = () => {
    if (!import.meta.env.VITE_DEBUG_MODE || !credentialsInfo) {
      return null;
    }

    return (
      <Card size="small" title="STS凭证状态" style={{ marginTop: 16 }}>
        <Space direction="vertical" size="small">
          <Text>
            状态: {credentialsInfo.hasCredentials ? (
              <Tag color={credentialsInfo.isExpired ? 'red' : 'green'}>
                {credentialsInfo.isExpired ? '已过期' : '有效'}
              </Tag>
            ) : (
              <Tag color="default">未获取</Tag>
            )}
          </Text>
          
          {credentialsInfo.hasCredentials && (
            <>
              <Text>剩余时间: {Math.floor(credentialsInfo.remainingTime / 60)} 分钟</Text>
              <Text type="secondary">过期时间: {credentialsInfo.expiresAt}</Text>
            </>
          )}
          
          <Button 
            size="small" 
            onClick={handleRefreshCredentialsInfo}
          >
            刷新状态
          </Button>
        </Space>
      </Card>
    );
  };

  return (
    <div>
      <Title level={4}>图片上传</Title>
      
      {renderUploadArea()}
      
      <div style={{ marginTop: 16 }}>
        {renderError()}
        {renderUploadControls()}
        {renderCredentialsInfo()}
      </div>
    </div>
  );
};

export default S3DirectUpload;