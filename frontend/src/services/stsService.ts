import { httpClient } from './httpClient';

// STS相关类型定义
export interface S3Credentials {
  access_key_id: string;
  secret_access_key: string;
  session_token: string;
  expiration: string;
}

export interface S3UploadTokenRequest {
  bucket_name?: string | null;
  object_prefix?: string | null;
  duration_seconds?: number | null;
}

export interface S3UploadTokenResponse {
  credentials: S3Credentials;
  bucket_name: string;
  region: string;
  object_prefix: string;
  upload_url: string;
  expires_at: string;
}

export interface S3UploadPolicy {
  allowed_file_types: string[];
  max_file_size: number;
  allowed_extensions: string[];
}

/**
 * STS服务 - 处理临时凭证获取和S3上传策略
 */
export class STSService {
  /**
   * 获取S3上传策略
   */
  async getUploadPolicy(): Promise<S3UploadPolicy> {
    try {
      const response = await httpClient.get<S3UploadPolicy>('/api/v1/s3/upload-policy');
      return response;
    } catch (error) {
      console.error('获取上传策略失败:', error);
      throw new Error('获取上传策略失败');
    }
  }

  /**
   * 获取S3上传临时凭证
   */
  async getUploadToken(request: S3UploadTokenRequest = {}): Promise<S3UploadTokenResponse> {
    try {
      // bucket 名称由后端决定，不使用前端默认值
      const bucketName = request.bucket_name;
      
      // 生成基于用户名的对象前缀
      const objectPrefix = this.generateUserObjectPrefix(request.object_prefix);
      
      console.log('🚀 发送 STS 请求:', {
        bucket_name: bucketName,
        object_prefix: objectPrefix,
        duration_seconds: request.duration_seconds || 3600,
      });
      
      const response = await httpClient.post<S3UploadTokenResponse>(
        '/api/v1/s3/upload-token',
        {
          bucket_name: bucketName,
          object_prefix: objectPrefix,
          duration_seconds: request.duration_seconds || 3600, // 默认1小时
        }
      );
      
      console.log('📥 收到 STS 响应:', response);
      console.log('📋 响应类型:', typeof response);
      console.log('📋 响应数据:', response);
      
      if (!response) {
        throw new Error('API 返回空响应');
      }
      
      // 检查是否返回了加速终端节点
      const isAccelerateEndpoint = response.upload_url.includes('s3-accelerate');
      
      console.log('✅ STS临时凭证获取成功:', {
        bucket: response.bucket_name,
        region: response.region,
        prefix: response.object_prefix,
        upload_url: response.upload_url,
        accelerated: isAccelerateEndpoint ? '🚀 支持传输加速' : '📡 标准终端节点',
        expires_at: response.expires_at,
      });
      
      return response;
    } catch (error) {
      console.error('获取STS临时凭证失败:', error);
      throw new Error('获取上传凭证失败，请重试');
    }
  }

  /**
   * 验证凭证是否过期
   */
  isCredentialsExpired(expirationTime: string): boolean {
    const expiration = new Date(expirationTime);
    const now = new Date();
    // 提前5分钟判断过期，避免边界情况
    const bufferTime = 5 * 60 * 1000; // 5分钟
    
    return (expiration.getTime() - now.getTime()) <= bufferTime;
  }

  /**
   * 获取凭证剩余有效时间（秒）
   */
  getCredentialsRemainingTime(expirationTime: string): number {
    const expiration = new Date(expirationTime);
    const now = new Date();
    const remainingMs = expiration.getTime() - now.getTime();
    
    return Math.max(0, Math.floor(remainingMs / 1000));
  }

  /**
   * 生成基于用户名的对象前缀
   */
  private generateUserObjectPrefix(basePrefix?: string | null): string {
    const defaultPrefix = basePrefix || 'ad-images/';
    
    // 获取当前用户信息
    const userInfo = this.getCurrentUser();
    const username = userInfo?.username || 'anonymous';
    
    // 确保前缀以 / 结尾
    const normalizedPrefix = defaultPrefix.endsWith('/') ? defaultPrefix : `${defaultPrefix}/`;
    
    // 返回包含用户名的前缀，但不包含具体文件名
    // 格式: ad-images/username/
    return `${normalizedPrefix}${username}/`;
  }

  /**
   * 获取当前用户信息
   */
  private getCurrentUser(): { username: string } | null {
    try {
      // 从 localStorage 获取用户信息
      const userStr = localStorage.getItem('ad_review_user');
      if (userStr) {
        const user = JSON.parse(userStr);
        // 优先使用 username，如果没有则使用 user_id 的一部分
        if (user.username) {
          return { username: user.username };
        }
      }
      
      // 如果没有用户信息，尝试从 token 解析
      const token = localStorage.getItem('ad_review_access_token');
      if (token) {
        try {
          const payload = JSON.parse(atob(token.split('.')[1]));
          
          // 优先使用 username 字段
          if (payload.username) {
            return { username: payload.username };
          }
          
          // 如果 sub 是 UUID，尝试从其他字段获取用户名
          if (payload.sub) {
            // 检查是否是 UUID 格式
            const isUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(payload.sub);
            
            if (!isUUID) {
              // 如果不是 UUID，直接使用
              return { username: payload.sub };
            } else {
              // 如果是 UUID，尝试从 email 提取用户名或使用 UUID 的前8位
              if (payload.email) {
                const emailUsername = payload.email.split('@')[0];
                return { username: emailUsername };
              }
              
              // 最后使用 UUID 的前8位作为用户名
              return { username: payload.sub.substring(0, 8) };
            }
          }
        } catch {
          // JWT 解析失败，使用默认值
        }
      }
      
      return null;
    } catch {
      return null;
    }
  }
}

// 创建并导出STS服务实例
export const stsService = new STSService();
export default stsService;