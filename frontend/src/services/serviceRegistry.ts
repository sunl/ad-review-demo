import type { AuthService as IAuthService, S3Service as IS3Service, APIService } from '../types';
import { AuthService } from './authService';
import { S3Service } from './s3Service';
import { AdReviewService } from './adReviewService';
import { STSService } from './stsService';
import { S3DirectUploadService } from './s3DirectUploadService';

/**
 * 服务注册表
 * 管理所有API服务实例，提供依赖注入和服务发现功能
 */
class ServiceRegistry {
  private services: Map<string, any> = new Map();
  private singletons: Map<string, any> = new Map();

  /**
   * 注册服务
   */
  register<T>(name: string, serviceClass: new (...args: any[]) => T, ...args: any[]): void {
    this.services.set(name, { serviceClass, args });
  }

  /**
   * 注册单例服务
   */
  registerSingleton<T>(name: string, serviceClass: new (...args: any[]) => T, ...args: any[]): void {
    this.services.set(name, { serviceClass, args, singleton: true });
  }

  /**
   * 获取服务实例
   */
  get<T>(name: string): T {
    // 检查是否已有单例实例
    if (this.singletons.has(name)) {
      return this.singletons.get(name);
    }

    const serviceConfig = this.services.get(name);
    if (!serviceConfig) {
      throw new Error(`Service '${name}' not found in registry`);
    }

    const { serviceClass, args, singleton } = serviceConfig;
    const instance = new serviceClass(...args);

    // 如果是单例，缓存实例
    if (singleton) {
      this.singletons.set(name, instance);
    }

    return instance;
  }

  /**
   * 检查服务是否已注册
   */
  has(name: string): boolean {
    return this.services.has(name);
  }

  /**
   * 注销服务
   */
  unregister(name: string): void {
    this.services.delete(name);
    this.singletons.delete(name);
  }

  /**
   * 清空所有服务
   */
  clear(): void {
    this.services.clear();
    this.singletons.clear();
  }

  /**
   * 获取所有已注册的服务名称
   */
  getRegisteredServices(): string[] {
    return Array.from(this.services.keys());
  }

  /**
   * 重置单例实例（用于测试）
   */
  resetSingletons(): void {
    this.singletons.clear();
  }
}

// 创建全局服务注册表实例
export const serviceRegistry = new ServiceRegistry();

// 服务名称常量
export const SERVICE_NAMES = {
  AUTH_SERVICE: 'authService',
  API_SERVICE: 'apiService',
  S3_SERVICE: 's3Service',
  STS_SERVICE: 'stsService',
  S3_DIRECT_UPLOAD_SERVICE: 's3DirectUploadService',
  UPLOAD_SERVICE: 'uploadService',
  NOTIFICATION_SERVICE: 'notificationService',
} as const;

// 注册服务实例
serviceRegistry.registerSingleton(SERVICE_NAMES.AUTH_SERVICE, AuthService);
serviceRegistry.registerSingleton(SERVICE_NAMES.S3_SERVICE, S3Service);
serviceRegistry.registerSingleton(SERVICE_NAMES.API_SERVICE, AdReviewService);
serviceRegistry.registerSingleton(SERVICE_NAMES.STS_SERVICE, STSService);
serviceRegistry.registerSingleton(SERVICE_NAMES.S3_DIRECT_UPLOAD_SERVICE, S3DirectUploadService);

// 类型安全的服务获取函数
export function getAuthService(): IAuthService {
  return serviceRegistry.get<IAuthService>(SERVICE_NAMES.AUTH_SERVICE);
}

export function getApiService(): APIService {
  return serviceRegistry.get<APIService>(SERVICE_NAMES.API_SERVICE);
}

export function getS3Service(): IS3Service {
  return serviceRegistry.get<IS3Service>(SERVICE_NAMES.S3_SERVICE);
}

export function getSTSService(): STSService {
  return serviceRegistry.get<STSService>(SERVICE_NAMES.STS_SERVICE);
}

export function getS3DirectUploadService(): S3DirectUploadService {
  return serviceRegistry.get<S3DirectUploadService>(SERVICE_NAMES.S3_DIRECT_UPLOAD_SERVICE);
}

export default serviceRegistry;