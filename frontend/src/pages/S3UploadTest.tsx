import React, { useState } from 'react';
import { Link } from 'react-router-dom';

/**
 * S3上传测试页面
 */
export const S3UploadTest: React.FC = () => {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadResult, setUploadResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setError(null);
      setUploadResult(null);
    }
  };

  const handleUpload = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadProgress(0);
    setError(null);

    try {
      // 模拟上传进度
      const progressInterval = setInterval(() => {
        setUploadProgress(prev => {
          if (prev >= 90) {
            clearInterval(progressInterval);
            return 90;
          }
          return prev + 10;
        });
      }, 200);

      // 这里应该调用实际的S3上传服务
      await new Promise(resolve => setTimeout(resolve, 2000));
      
      clearInterval(progressInterval);
      setUploadProgress(100);
      setUploadResult(`s3://test-bucket/${selectedFile.name}`);
    } catch (err: any) {
      setError(err.message || '上传失败');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      backgroundColor: '#f5f5f5',
      fontFamily: 'Arial, sans-serif',
      padding: '20px'
    }}>
      <div style={{
        maxWidth: '600px',
        margin: '0 auto',
        backgroundColor: 'white',
        borderRadius: '8px',
        padding: '30px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: '30px'
        }}>
          <h1 style={{ margin: 0, color: '#333' }}>🧪 S3上传测试</h1>
          <Link
            to="/dashboard"
            style={{
              padding: '8px 16px',
              backgroundColor: '#1890ff',
              color: 'white',
              textDecoration: 'none',
              borderRadius: '6px',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
          >
            返回仪表板
          </Link>
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{ 
            display: 'block', 
            marginBottom: '8px', 
            fontWeight: 'bold',
            color: '#333'
          }}>
            选择文件:
          </label>
          <input
            type="file"
            accept="image/*"
            onChange={handleFileSelect}
            style={{
              width: '100%',
              padding: '12px',
              border: '2px solid #ddd',
              borderRadius: '6px',
              fontSize: '14px',
              cursor: 'pointer'
            }}
          />
        </div>

        {selectedFile && (
          <div style={{
            backgroundColor: '#f0f8ff',
            padding: '15px',
            borderRadius: '6px',
            marginBottom: '20px'
          }}>
            <p style={{ margin: '0 0 8px 0', fontWeight: 'bold' }}>
              已选择文件:
            </p>
            <p style={{ margin: '0', color: '#666', fontSize: '14px' }}>
              {selectedFile.name} ({(selectedFile.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          </div>
        )}

        <button
          onClick={handleUpload}
          disabled={!selectedFile || isUploading}
          style={{
            width: '100%',
            padding: '15px',
            backgroundColor: (!selectedFile || isUploading) ? '#ccc' : '#52c41a',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            fontSize: '16px',
            fontWeight: 'bold',
            cursor: (!selectedFile || isUploading) ? 'not-allowed' : 'pointer',
            marginBottom: '20px'
          }}
        >
          {isUploading ? `🔄 上传中... ${uploadProgress}%` : '🚀 开始上传'}
        </button>

        {isUploading && (
          <div style={{ marginBottom: '20px' }}>
            <div style={{
              width: '100%',
              height: '8px',
              backgroundColor: '#f0f0f0',
              borderRadius: '4px',
              overflow: 'hidden'
            }}>
              <div style={{
                width: `${uploadProgress}%`,
                height: '100%',
                backgroundColor: '#52c41a',
                transition: 'width 0.3s ease'
              }} />
            </div>
          </div>
        )}

        {uploadResult && (
          <div style={{
            backgroundColor: '#f6ffed',
            border: '1px solid #b7eb8f',
            borderRadius: '6px',
            padding: '15px',
            color: '#389e0d',
            marginBottom: '20px'
          }}>
            <p style={{ margin: '0 0 8px 0', fontWeight: 'bold' }}>
              ✅ 上传成功!
            </p>
            <p style={{ margin: 0, fontSize: '14px', fontFamily: 'monospace' }}>
              {uploadResult}
            </p>
          </div>
        )}

        {error && (
          <div style={{
            backgroundColor: '#fff2f0',
            border: '1px solid #ffccc7',
            borderRadius: '6px',
            padding: '15px',
            color: '#a8071a',
            marginBottom: '20px'
          }}>
            <p style={{ margin: '0 0 8px 0', fontWeight: 'bold' }}>
              ❌ 上传失败:
            </p>
            <p style={{ margin: 0, fontSize: '14px' }}>
              {error}
            </p>
          </div>
        )}

        <div style={{
          backgroundColor: '#e6f7ff',
          border: '1px solid #91d5ff',
          borderRadius: '6px',
          padding: '15px',
          fontSize: '14px',
          color: '#0050b3'
        }}>
          <p style={{ margin: '0 0 8px 0', fontWeight: 'bold' }}>
            💡 测试说明:
          </p>
          <ul style={{ margin: 0, paddingLeft: '20px' }}>
            <li>此页面用于测试S3文件上传功能</li>
            <li>当前为模拟上传，实际项目中会连接真实的S3服务</li>
            <li>支持图片格式：JPG、PNG、GIF</li>
          </ul>
        </div>
      </div>
    </div>
  );
};

export default S3UploadTest;