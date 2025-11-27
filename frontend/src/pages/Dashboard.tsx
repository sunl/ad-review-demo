import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useUploadStore } from '../stores/uploadStore';

/**
 * 仪表板页面组件 - 广告审核系统主页
 * 提供图片上传、预览和审核功能的主界面
 */
export const Dashboard: React.FC = () => {
  const navigate = useNavigate();
  const {
    file,
    s3Path,
    previewUrl,
    progress,
    isUploading,
    error: uploadError,
    setFile,
    uploadFile,
    clearUpload,
    clearError: clearUploadError,
  } = useUploadStore();

  const [dragOver, setDragOver] = useState(false);

  // 暂时注释掉认证检查，避免循环重定向
  // useEffect(() => {
  //   const token = localStorage.getItem('access_token');
  //   if (!token) {
  //     window.location.href = '/login';
  //   }
  // }, []);

  // 处理文件选择
  const handleFileSelect = (selectedFile: File) => {
    setFile(selectedFile);
  };

  // 处理文件上传
  const handleUpload = async () => {
    if (!file) return;
    
    try {
      await uploadFile();
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  // 处理拖拽事件
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOver(false);

    const files = Array.from(e.dataTransfer.files);
    if (files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  // 处理文件输入变化
  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFileSelect(files[0]);
    }
  };

  // 处理退出登录
  const handleLogout = () => {
    if (confirm('确定要退出登录吗？')) {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      navigate('/login', { replace: true });
    }
  };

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

  return (
    <div style={{ 
      minHeight: '100vh', 
      backgroundColor: '#f5f5f5',
      fontFamily: 'Arial, sans-serif',
      padding: '20px'
    }}>
      {/* 顶部导航 */}
      <div style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: '30px',
        backgroundColor: 'white',
        padding: '15px 25px',
        borderRadius: '8px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
      }}>
        <h1 style={{ 
          margin: 0,
          color: '#333',
          fontSize: '24px'
        }}>
          📊 广告审核系统
        </h1>
        <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
          <a
            href="/s3-test"
            style={{
              padding: '8px 16px',
              backgroundColor: '#1890ff',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold',
              textDecoration: 'none'
            }}
          >
            🧪 S3上传测试
          </a>
          <button
            onClick={handleLogout}
            style={{
              padding: '8px 16px',
              backgroundColor: '#ff4d4f',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              cursor: 'pointer',
              fontSize: '14px',
              fontWeight: 'bold'
            }}
          >
            退出登录
          </button>
        </div>
      </div>

      {/* 主要内容区域 */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: '1fr 1fr',
        gap: '30px',
        maxWidth: '1200px',
        margin: '0 auto'
      }}>
        {/* 左侧：图片上传和预览 */}
        <div>
          {/* 图片上传区域 */}
          {!s3Path && (
            <div style={{
              backgroundColor: 'white',
              borderRadius: '8px',
              padding: '30px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
              marginBottom: '20px'
            }}>
              <h2 style={{ marginBottom: '20px', color: '#333' }}>📤 图片上传</h2>
              
              {/* 隐藏的文件输入 */}
              <input
                type="file"
                accept="image/*"
                onChange={handleFileInputChange}
                style={{ display: 'none' }}
                id="file-input"
              />

              {/* 上传区域 */}
              <div
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                onClick={() => document.getElementById('file-input')?.click()}
                style={{
                  border: `2px dashed ${dragOver ? '#1890ff' : '#d9d9d9'}`,
                  borderRadius: '8px',
                  padding: '40px 20px',
                  textAlign: 'center',
                  backgroundColor: dragOver ? '#f0f8ff' : '#fafafa',
                  cursor: 'pointer',
                  transition: 'all 0.3s ease',
                  minHeight: '200px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center'
                }}
              >
                <div style={{ fontSize: '48px', marginBottom: '16px', color: '#d9d9d9' }}>
                  📁
                </div>
                <h3 style={{ margin: '0 0 8px 0', color: '#666' }}>
                  {file ? '文件已选择' : '选择或拖拽图片文件'}
                </h3>
                {file && (
                  <p style={{ margin: '8px 0', color: '#666' }}>
                    {file.name} ({formatFileSize(file.size)})
                  </p>
                )}
                <p style={{ margin: '8px 0', color: '#999', fontSize: '14px' }}>
                  支持 JPG、PNG、GIF 格式，最大 5MB
                </p>
              </div>

              {/* 上传按钮 */}
              {file && !s3Path && (
                <div style={{ marginTop: '20px', textAlign: 'center' }}>
                  <button
                    onClick={handleUpload}
                    disabled={isUploading}
                    style={{
                      padding: '12px 24px',
                      backgroundColor: isUploading ? '#ccc' : '#1890ff',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      cursor: isUploading ? 'not-allowed' : 'pointer',
                      fontSize: '16px',
                      fontWeight: 'bold',
                      marginRight: '10px'
                    }}
                  >
                    {isUploading ? `🔄 上传中... ${progress}%` : '🚀 开始上传'}
                  </button>
                  <button
                    onClick={clearUpload}
                    disabled={isUploading}
                    style={{
                      padding: '12px 24px',
                      backgroundColor: '#f5f5f5',
                      color: '#666',
                      border: '1px solid #d9d9d9',
                      borderRadius: '6px',
                      cursor: isUploading ? 'not-allowed' : 'pointer',
                      fontSize: '16px'
                    }}
                  >
                    清除
                  </button>
                </div>
              )}

              {/* 上传进度 */}
              {isUploading && (
                <div style={{ marginTop: '20px' }}>
                  <div style={{
                    width: '100%',
                    height: '8px',
                    backgroundColor: '#f0f0f0',
                    borderRadius: '4px',
                    overflow: 'hidden'
                  }}>
                    <div style={{
                      width: `${progress}%`,
                      height: '100%',
                      backgroundColor: '#1890ff',
                      transition: 'width 0.3s ease'
                    }} />
                  </div>
                  <p style={{ textAlign: 'center', marginTop: '8px', color: '#666' }}>
                    上传进度: {progress}%
                  </p>
                </div>
              )}

              {/* 错误提示 */}
              {uploadError && (
                <div style={{
                  marginTop: '20px',
                  padding: '12px',
                  backgroundColor: '#fff2f0',
                  border: '1px solid #ffccc7',
                  borderRadius: '6px',
                  color: '#a8071a'
                }}>
                  <strong>❌ 上传失败:</strong> {uploadError}
                  <button
                    onClick={clearUploadError}
                    style={{
                      float: 'right',
                      background: 'none',
                      border: 'none',
                      color: '#a8071a',
                      cursor: 'pointer',
                      fontSize: '16px'
                    }}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 图片预览 */}
          {s3Path && previewUrl && (
            <div style={{
              backgroundColor: 'white',
              borderRadius: '8px',
              padding: '30px',
              boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
            }}>
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                marginBottom: '20px'
              }}>
                <h2 style={{ margin: 0, color: '#333' }}>🖼️ 图片预览</h2>
                <button
                  onClick={clearUpload}
                  style={{
                    padding: '8px 16px',
                    backgroundColor: '#ff4d4f',
                    color: 'white',
                    border: 'none',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontSize: '14px'
                  }}
                >
                  删除图片
                </button>
              </div>
              
              <div style={{ textAlign: 'center', marginBottom: '20px' }}>
                <img
                  src={previewUrl}
                  alt="预览图片"
                  style={{
                    maxWidth: '100%',
                    maxHeight: '300px',
                    objectFit: 'contain',
                    borderRadius: '8px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                  }}
                />
              </div>

              <div style={{
                backgroundColor: '#f8f9fa',
                padding: '15px',
                borderRadius: '6px',
                fontSize: '14px'
              }}>
                <p style={{ margin: '0 0 8px 0' }}>
                  <strong>存储路径:</strong> {s3Path}
                </p>
                <p style={{ margin: '0', color: '#52c41a' }}>
                  ✅ 图片上传成功！可以开始审核了。
                </p>
              </div>
            </div>
          )}
        </div>

        {/* 右侧：审核配置和结果 */}
        <div>
          <div style={{
            backgroundColor: 'white',
            borderRadius: '8px',
            padding: '30px',
            boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
          }}>
            <h2 style={{ marginBottom: '20px', color: '#333' }}>🔍 广告审核</h2>
            
            {!s3Path ? (
              <div style={{
                textAlign: 'center',
                padding: '40px 20px',
                color: '#999'
              }}>
                <div style={{ fontSize: '48px', marginBottom: '16px' }}>⏳</div>
                <p>请先上传图片，然后开始审核</p>
              </div>
            ) : (
              <div>
                <div style={{
                  backgroundColor: '#f0f8ff',
                  padding: '20px',
                  borderRadius: '6px',
                  marginBottom: '20px',
                  textAlign: 'center'
                }}>
                  <h3 style={{ color: '#1890ff', marginBottom: '10px' }}>🎉 准备就绪</h3>
                  <p style={{ margin: 0, color: '#666' }}>
                    图片已成功上传到云端，现在可以开始AI智能审核了！
                  </p>
                </div>

                <div style={{
                  display: 'grid',
                  gap: '15px'
                }}>
                  <div>
                    <label style={{ 
                      display: 'block', 
                      marginBottom: '8px', 
                      fontWeight: 'bold',
                      color: '#333'
                    }}>
                      审核类别:
                    </label>
                    <select style={{
                      width: '100%',
                      padding: '10px',
                      border: '1px solid #d9d9d9',
                      borderRadius: '6px',
                      fontSize: '14px'
                    }}>
                      <option value="general">通用广告</option>
                      <option value="food">食品饮料</option>
                      <option value="fashion">时尚服装</option>
                      <option value="electronics">电子产品</option>
                      <option value="healthcare">医疗健康</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ 
                      display: 'block', 
                      marginBottom: '8px', 
                      fontWeight: 'bold',
                      color: '#333'
                    }}>
                      审核严格度:
                    </label>
                    <select style={{
                      width: '100%',
                      padding: '10px',
                      border: '1px solid #d9d9d9',
                      borderRadius: '6px',
                      fontSize: '14px'
                    }}>
                      <option value="low">宽松</option>
                      <option value="medium">标准</option>
                      <option value="high">严格</option>
                    </select>
                  </div>

                  <button
                    style={{
                      width: '100%',
                      padding: '15px',
                      backgroundColor: '#52c41a',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      fontSize: '16px',
                      fontWeight: 'bold',
                      cursor: 'pointer',
                      marginTop: '10px'
                    }}
                  >
                    🚀 开始AI审核
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;