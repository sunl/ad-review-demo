import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { message } from 'antd';
import { s3DirectUploadService } from '../services/s3DirectUploadService';
import { adReviewService } from '../services/adReviewService';
import type { UploadResult, UploadProgress, AdReviewRequest } from '../types';

/**
 * 简化的仪表板页面 - 只保留广告审核功能
 */
export const SimpleDashboard: React.FC = () => {
  const navigate = useNavigate();
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadedImages, setUploadedImages] = useState<UploadResult[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('电饭煲');
  const [reviewingImages, setReviewingImages] = useState<Set<number>>(new Set());
  const [lastReviewAttempt, setLastReviewAttempt] = useState<number>(0);
  const [connectionStatus, setConnectionStatus] = useState<'unknown' | 'connected' | 'disconnected'>('unknown');

  // 检查登录状态
  useEffect(() => {
    const token = localStorage.getItem('ad_review_access_token');
    if (!token) {
      navigate('/login', { replace: true });
    }
  }, [navigate]);

  // 处理文件选择
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
      setError(null);
    }
  };

  // 处理文件上传
  const handleUpload = async () => {
    if (!selectedFile) return;

    setIsUploading(true);
    setUploadProgress(0);
    setError(null);

    try {
      // 使用真实的S3上传服务
      const result = await s3DirectUploadService.uploadFile(selectedFile, {
        objectPrefix: 'ad-images/',
        onProgress: (progress: UploadProgress) => {
          setUploadProgress(progress.percentage);
        }
      });

      // 添加到上传图片列表
      setUploadedImages(prev => [...prev, result]);
      
      // 清除选择的文件
      setSelectedFile(null);
      
      // 重置文件输入
      const fileInput = document.getElementById('file-input') as HTMLInputElement;
      if (fileInput) {
        fileInput.value = '';
      }

      console.log('✅ 文件上传成功:', result);
    } catch (err: any) {
      console.error('❌ 上传失败:', err);
      setError(err.message || '上传失败');
    } finally {
      setIsUploading(false);
      setUploadProgress(0);
    }
  };

  // 处理图片审核
  const handleReviewImage = async (imageIndex: number) => {
    const image = uploadedImages[imageIndex];
    if (!image || reviewingImages.has(imageIndex)) return;

    // 防止重复点击 - 3秒内不允许重复请求
    const now = Date.now();
    if (now - lastReviewAttempt < 3000) {
      console.log('⚠️ 请求过于频繁，请稍后再试');
      setError('请求过于频繁，请稍后再试');
      return;
    }
    setLastReviewAttempt(now);

    // 添加到审核中的图片集合
    setReviewingImages(prev => new Set(prev).add(imageIndex));
    
    // 清除之前的错误
    setError(null);
    
    try {
      console.log('🔍 开始审核图片:', {
        imageIndex,
        s3Path: image.s3Path,
        category: selectedCategory,
        cloudFrontUrl: image.cloudFrontUrl,
        apiBaseUrl: import.meta.env.VITE_API_BASE_URL || '' // 显示API地址用于调试
      });

      // 构建审核请求
      const reviewRequest: AdReviewRequest = {
        ad_content: {
          image: image.s3Path,
          category: selectedCategory,
          strictness: 'medium'
        }
      };

      console.log('📤 发送审核请求:', reviewRequest);

      // 调用后端审核接口
      const reviewResult = await adReviewService.reviewAd(reviewRequest);
      
      console.log('✅ 审核完成:', reviewResult);
      
      // 更新图片的审核结果
      setUploadedImages(prev => 
        prev.map((img, idx) => 
          idx === imageIndex 
            ? { ...img, reviewResult, isReviewing: false }
            : img
        )
      );

    } catch (err: any) {
      console.error('❌ 审核失败详情:', {
        error: err,
        message: err.message,
        status: err.status,
        response: err.response,
        stack: err.stack
      });
      
      // 更详细的错误信息
      let errorMessage = '审核失败';
      if (err.message?.includes('Network Error') || err.message?.includes('网络连接失败')) {
        errorMessage = '无法连接到审核服务器，请检查网络连接';
      } else if (err.status === 401) {
        errorMessage = '认证失败，请重新登录';
      } else if (err.status === 422) {
        errorMessage = '请求参数错误，请检查图片和类别设置';
      } else if (err.status === 504) {
        errorMessage = '服务器响应超时，请稍后再试';
      } else if (err.status >= 500) {
        errorMessage = '服务器内部错误，请联系管理员';
      } else if (err.message) {
        errorMessage = `审核失败: ${err.message}`;
      }
      
      // 显示错误弹窗
      message.error({
        content: errorMessage,
        duration: 6, // 显示6秒
        style: {
          marginTop: '20vh',
        },
      });
      
      setError(errorMessage);
      
      // 更新图片状态为审核失败
      setUploadedImages(prev => 
        prev.map((img, idx) => 
          idx === imageIndex 
            ? { ...img, isReviewing: false }
            : img
        )
      );
    } finally {
      // 从审核中的图片集合中移除
      setReviewingImages(prev => {
        const newSet = new Set(prev);
        newSet.delete(imageIndex);
        return newSet;
      });
    }
  };

  // 处理清除所有图片
  const handleClearAllImages = () => {
    if (uploadedImages.length === 0) return;
    
    if (confirm('确定要清除所有已上传的图片吗？')) {
      setUploadedImages([]);
      setReviewingImages(new Set());
    }
  };

  // 处理退出登录
  const handleLogout = () => {
    if (confirm('确定要退出登录吗？')) {
      localStorage.removeItem('ad_review_access_token');
      localStorage.removeItem('ad_review_refresh_token');
      navigate('/login', { replace: true });
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      backgroundColor: '#f5f5f5',
      fontFamily: 'Arial, sans-serif'
    }}>
      {/* 顶部导航 */}
      <div style={{
        backgroundColor: 'white',
        padding: '15px 25px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center'
      }}>
        <h1 style={{ 
          margin: 0,
          color: '#333',
          fontSize: '24px'
        }}>
          📊 广告审核系统
        </h1>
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

      {/* 主要内容 */}
      <div style={{
        display: 'flex',
        padding: '30px',
        gap: '30px',
        maxWidth: '1200px',
        margin: '0 auto'
      }}>
        {/* 左侧：上传的图片列表 */}
        <div style={{
          flex: '1.5',
          backgroundColor: 'white',
          borderRadius: '8px',
          padding: '30px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
        }}>
          <h2 style={{ marginBottom: '20px', color: '#333' }}>📷 已上传图片</h2>
          
          {uploadedImages.length === 0 ? (
            <div style={{
              textAlign: 'center',
              padding: '40px 20px',
              color: '#999',
              border: '2px dashed #ddd',
              borderRadius: '8px'
            }}>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>📁</div>
              <p>暂无上传的图片</p>
              <p style={{ fontSize: '14px' }}>请在右侧上传图片进行审核</p>
            </div>
          ) : (
            <div style={{
              display: 'flex',
              flexDirection: 'column',
              gap: '20px'
            }}>
              {uploadedImages.map((uploadResult, index) => (
                <div key={index} style={{
                  border: '1px solid #ddd',
                  borderRadius: '8px',
                  overflow: 'hidden',
                  backgroundColor: '#fafafa',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
                }}>
                  {/* 图片显示区域 */}
                  <div style={{ position: 'relative' }}>
                    <img
                      src={uploadResult.cloudFrontUrl}
                      alt="上传的图片"
                      style={{
                        width: '100%',
                        height: 'auto',
                        display: 'block',
                        cursor: 'pointer',
                        backgroundColor: '#f8f9fa'
                      }}
                      onError={() => {
                        console.error('图片加载失败:', uploadResult.cloudFrontUrl);
                      }}
                      onClick={() => {
                        window.open(uploadResult.cloudFrontUrl, '_blank');
                      }}
                    />
                    
                    {/* 审核按钮 */}
                    <div style={{
                      position: 'absolute',
                      top: '10px',
                      right: '10px'
                    }}>
                      <button
                        onClick={() => handleReviewImage(index)}
                        disabled={reviewingImages.has(index) || uploadResult.isReviewing}
                        style={{
                          padding: '8px 12px',
                          backgroundColor: reviewingImages.has(index) || uploadResult.isReviewing 
                            ? '#ccc' 
                            : uploadResult.reviewResult 
                              ? '#52c41a' 
                              : '#1890ff',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          fontSize: '12px',
                          fontWeight: 'bold',
                          cursor: reviewingImages.has(index) || uploadResult.isReviewing ? 'not-allowed' : 'pointer',
                          boxShadow: '0 2px 4px rgba(0,0,0,0.2)'
                        }}
                      >
                        {reviewingImages.has(index) || uploadResult.isReviewing 
                          ? '🔄 审核中...' 
                          : uploadResult.reviewResult 
                            ? '✅ 已审核' 
                            : '🔍 开始审核'}
                      </button>
                    </div>
                  </div>

                  {/* 审核结果显示区域 */}
                  <div style={{
                    padding: '15px',
                    borderTop: '1px solid #eee',
                    backgroundColor: 'white'
                  }}>
                    {uploadResult.reviewResult ? (
                      <div>
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          marginBottom: '10px'
                        }}>
                          <span style={{
                            display: 'inline-block',
                            padding: '4px 8px',
                            borderRadius: '4px',
                            fontSize: '12px',
                            fontWeight: 'bold',
                            backgroundColor: uploadResult.reviewResult.status === 'APPROVED' 
                              ? '#f6ffed' 
                              : uploadResult.reviewResult.status === 'REJECTED'
                                ? '#fff2f0'
                                : '#fff7e6',
                            color: uploadResult.reviewResult.status === 'APPROVED' 
                              ? '#389e0d' 
                              : uploadResult.reviewResult.status === 'REJECTED'
                                ? '#cf1322'
                                : '#d46b08'
                          }}>
                            {uploadResult.reviewResult.status === 'APPROVED' 
                              ? '✅ 审核通过' 
                              : uploadResult.reviewResult.status === 'REJECTED'
                                ? '❌ 审核拒绝'
                                : '⏳ 审核中'}
                          </span>
                        </div>
                        
                        {uploadResult.reviewResult.confidence_score && (
                          <div style={{ marginBottom: '8px', fontSize: '14px' }}>
                            <strong>置信度:</strong> {(uploadResult.reviewResult.confidence_score * 100).toFixed(1)}%
                          </div>
                        )}
                        
                        {uploadResult.reviewResult.reason && (
                          <div style={{ marginBottom: '8px', fontSize: '14px' }}>
                            <strong>审核结果:</strong>
                            <div style={{ whiteSpace: 'pre-line', marginTop: '4px' }}>
                              {uploadResult.reviewResult.reason}
                            </div>
                          </div>
                        )}
                        
                        <div style={{ fontSize: '12px', color: '#666' }}>
                          审核时间: {new Date(uploadResult.reviewResult.reviewed_at).toLocaleString('zh-CN')}
                        </div>
                      </div>
                    ) : reviewingImages.has(index) || uploadResult.isReviewing ? (
                      <div style={{
                        textAlign: 'center',
                        padding: '20px',
                        color: '#666'
                      }}>
                        <div style={{ fontSize: '24px', marginBottom: '8px' }}>🔄</div>
                        <div>正在审核中...</div>
                        <div style={{ fontSize: '12px', marginTop: '4px' }}>
                          请稍候，AI正在分析图片内容
                        </div>
                      </div>
                    ) : (
                      <div style={{
                        textAlign: 'center',
                        padding: '20px',
                        color: '#999',
                        border: '1px dashed #ddd',
                        borderRadius: '4px'
                      }}>
                        <div style={{ fontSize: '24px', marginBottom: '8px' }}>📋</div>
                        <div>尚未审核</div>
                        <div style={{ fontSize: '12px', marginTop: '4px' }}>
                          点击右上角按钮开始审核
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 右侧：广告审核功能 */}
        <div style={{
          flex: '0.5',
          backgroundColor: 'white',
          borderRadius: '8px',
          padding: '30px',
          boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
        }}>
          <h2 style={{ marginBottom: '20px', color: '#333' }}>🔍 广告审核</h2>
          
          {/* 文件选择区域 */}
          <div style={{ marginBottom: '20px' }}>
            <input
              id="file-input"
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

          {/* 选中文件信息 */}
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

          {/* 广告类别选择 */}
          <div style={{ marginBottom: '20px' }}>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              fontWeight: 'bold',
              color: '#333'
            }}>
              广告类别:
            </label>
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #ddd',
                borderRadius: '6px',
                fontSize: '14px',
                backgroundColor: 'white',
                cursor: 'pointer'
              }}
            >
              <option value="电饭煲">电饭煲</option>
              <option value="手机">手机</option>
              <option value="笔记本电脑">笔记本电脑</option>
              <option value="服装">服装</option>
              <option value="化妆品">化妆品</option>
              <option value="食品">食品</option>
              <option value="家具">家具</option>
              <option value="汽车">汽车</option>
              <option value="其他">其他</option>
            </select>
          </div>

          {/* 按钮组 - 分两行显示 */}
          <div style={{ marginBottom: '20px' }}>
            {/* 第一行：上传图片按钮 */}
            <button
              onClick={handleUpload}
              disabled={!selectedFile || isUploading}
              style={{
                width: '100%',
                padding: '15px',
                backgroundColor: (!selectedFile || isUploading) ? '#ccc' : '#1890ff',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: (!selectedFile || isUploading) ? 'not-allowed' : 'pointer',
                marginBottom: '10px'
              }}
            >
              {isUploading ? `🔄 上传中... ${uploadProgress}%` : '📤 上传图片'}
            </button>
            
            {/* 第二行：清除图片按钮 */}
            <button
              onClick={handleClearAllImages}
              disabled={uploadedImages.length === 0 || isUploading}
              style={{
                width: '100%',
                padding: '15px',
                backgroundColor: (uploadedImages.length === 0 || isUploading) ? '#ccc' : '#ff4d4f',
                color: 'white',
                border: 'none',
                borderRadius: '6px',
                fontSize: '16px',
                fontWeight: 'bold',
                cursor: (uploadedImages.length === 0 || isUploading) ? 'not-allowed' : 'pointer'
              }}
            >
              🗑️ 清除图片
            </button>
          </div>

          {/* 上传进度 */}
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
                  backgroundColor: '#1890ff',
                  transition: 'width 0.3s ease'
                }} />
              </div>
            </div>
          )}

          {/* 错误提示 */}
          {error && (
            <div style={{
              backgroundColor: '#fff2f0',
              border: '1px solid #ffccc7',
              borderRadius: '6px',
              padding: '12px',
              color: '#a8071a',
              marginBottom: '20px'
            }}>
              <strong>❌ 错误:</strong> {error}
              <button
                onClick={() => setError(null)}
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

          {/* 使用说明 */}
          <div style={{
            backgroundColor: '#f6ffed',
            border: '1px solid #b7eb8f',
            borderRadius: '6px',
            padding: '15px',
            fontSize: '14px',
            color: '#389e0d'
          }}>
            <p style={{ margin: '0 0 8px 0', fontWeight: 'bold' }}>
              📋 使用说明:
            </p>
            <ul style={{ margin: 0, paddingLeft: '20px' }}>
              <li>选择广告类别，然后上传要审核的图片</li>
              <li>支持 JPG、PNG、GIF 格式，最大5MB</li>
              <li>上传成功后点击图片右上角的"开始审核"按钮</li>
              <li>审核结果将显示在图片下方的结果框中</li>
              <li>点击图片可以查看大图</li>
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
};

export default SimpleDashboard;