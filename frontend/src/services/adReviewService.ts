import { BaseApiService } from './baseApiService';
import {
  AdReviewRequest,
  ReviewResult,
  APIService,
  StrictnessLevel,
  ReviewStatus
} from '../types';
import { API_CONFIG, REVIEW_CONFIG } from '../utils/constants';

/**
 * 广告审核API服务实现
 * 处理广告内容审核请求，获取审核结果和历史记录
 */
export class AdReviewService extends BaseApiService implements APIService {
  constructor() {
    super();
  }

  /**
   * 提交广告审核请求
   */
  async reviewAd(request: AdReviewRequest): Promise<ReviewResult> {
    // 验证请求参数
    this.validateReviewRequest(request);

    this.logApiCall('POST', API_CONFIG.ENDPOINTS.ADS.REVIEW, request);

    try {
      // 使用更长的超时时间和特殊配置
      const response = await this.post<ReviewResult>(
        API_CONFIG.ENDPOINTS.ADS.REVIEW,
        request,
        {
          timeout: 600000, // 10 分钟超时
          headers: {
            'Content-Type': 'application/json',
            'X-Request-Timeout': '600', // 告知后端期望的超时时间
          },
          // 禁用重试机制，避免重复提交
          retry: false,
        }
      );

      this.logApiCall('POST', API_CONFIG.ENDPOINTS.ADS.REVIEW + ' - SUCCESS', { review_id: response.review_id });
      return response;
    } catch (error) {
      this.logApiError('POST', API_CONFIG.ENDPOINTS.ADS.REVIEW, error as any);

      // 如果是超时错误，提供更友好的错误信息
      const apiError = error as any;
      if (apiError.status === 504 || apiError.message?.includes('timeout')) {
        throw new Error('审核请求超时，这通常是因为 AI 处理需要较长时间。请稍后查看审核历史或重试。');
      }

      throw error;
    }
  }

  /**
   * 获取审核历史记录
   */
  async getReviewHistory(
    page: number = 1,
    pageSize: number = 20,
    status?: ReviewStatus,
    sortBy: string = 'reviewed_at',
    sortOrder: 'asc' | 'desc' = 'desc'
  ): Promise<ReviewResult[]> {
    this.logApiCall('GET', '/reviews/history');

    try {
      // 构建查询参数
      const params = this.cleanParams({
        ...this.buildPaginationParams(page, pageSize),
        ...this.buildSortParams(sortBy, sortOrder),
        ...(status && { status }),
      });

      const queryString = this.buildQueryParams(params);
      const endpoint = `/reviews/history${queryString}`;

      const response = await this.executeWithRetry(async () => {
        return await this.get<ReviewResult[]>(endpoint);
      });

      this.logApiCall('GET', '/reviews/history - SUCCESS', { count: response.length });
      return response;
    } catch (error) {
      this.logApiError('GET', '/reviews/history', error as any);
      throw error;
    }
  }

  /**
   * 根据ID获取特定审核结果
   */
  async getReviewById(id: string): Promise<ReviewResult> {
    this.validateRequiredParams({ id }, ['id']);

    const endpoint = `/reviews/${id}`;
    this.logApiCall('GET', endpoint);

    try {
      const response = await this.executeWithRetry(async () => {
        return await this.get<ReviewResult>(endpoint);
      });

      this.logApiCall('GET', endpoint + ' - SUCCESS');
      return response;
    } catch (error) {
      this.logApiError('GET', endpoint, error as any);
      throw error;
    }
  }

  /**
   * 提交异步审核请求（推荐用于长时间处理）
   */
  async submitAsyncReview(request: AdReviewRequest): Promise<{ review_id: string; status: 'PENDING' }> {
    this.validateReviewRequest(request);

    const endpoint = `${API_CONFIG.ENDPOINTS.ADS.REVIEW}/async`;
    this.logApiCall('POST', endpoint, request);

    try {
      const response = await this.post<{ review_id: string; status: 'PENDING' }>(
        endpoint,
        request,
        {
          timeout: 30000, // 异步提交只需要30秒超时
          headers: {
            'Content-Type': 'application/json'
          }
        }
      );

      this.logApiCall('POST', endpoint + ' - SUCCESS', { review_id: response.review_id });
      return response;
    } catch (error) {
      this.logApiError('POST', endpoint, error as any);
      throw error;
    }
  }

  /**
   * 轮询审核结果（用于异步审核）
   */
  async pollReviewResult(
    reviewId: string,
    maxAttempts: number = 30, // 增加最大尝试次数
    interval: number = REVIEW_CONFIG.POLLING_INTERVAL
  ): Promise<ReviewResult> {
    this.logApiCall('POLL', `/reviews/${reviewId}`);

    try {
      const result = await this.pollRequest(
        () => this.getReviewById(reviewId),
        (result) => result.status !== 'PENDING',
        interval,
        maxAttempts
      );

      this.logApiCall('POLL', `/reviews/${reviewId} - SUCCESS`, { status: result.status });
      return result;
    } catch (error) {
      this.logApiError('POLL', `/reviews/${reviewId}`, error as any);
      throw error;
    }
  }

  /**
   * 智能审核：自动选择同步或异步模式
   */
  async smartReview(request: AdReviewRequest, useAsync: boolean = true): Promise<ReviewResult> {
    if (useAsync) {
      // 使用异步模式
      const { review_id } = await this.submitAsyncReview(request);
      return await this.pollReviewResult(review_id);
    } else {
      // 使用同步模式
      return await this.reviewAd(request);
    }
  }

  /**
   * 批量提交审核请求
   */
  async batchReviewAds(
    requests: AdReviewRequest[],
    onProgress?: (completed: number, total: number) => void,
    onItemComplete?: (index: number, result: ReviewResult) => void,
    onItemError?: (index: number, error: Error) => void
  ): Promise<ReviewResult[]> {
    this.logApiCall('BATCH', API_CONFIG.ENDPOINTS.ADS.REVIEW, { count: requests.length });

    try {
      const operations = requests.map((request, index) => async () => {
        try {
          const result = await this.reviewAd(request);
          onItemComplete?.(index, result);
          onProgress?.(index + 1, requests.length);
          return result;
        } catch (error) {
          onItemError?.(index, error as Error);
          throw error;
        }
      });

      const results = await this.batchRequest(operations, 3); // 最多3个并发请求

      this.logApiCall('BATCH', API_CONFIG.ENDPOINTS.ADS.REVIEW + ' - SUCCESS', { completed: results.length });
      return results;
    } catch (error) {
      this.logApiError('BATCH', API_CONFIG.ENDPOINTS.ADS.REVIEW, error as any);
      throw error;
    }
  }

  /**
   * 重新审核（重试失败的审核）
   */
  async retryReview(reviewId: string, newStrictness?: StrictnessLevel): Promise<ReviewResult> {
    this.validateRequiredParams({ reviewId }, ['reviewId']);

    const endpoint = `/reviews/${reviewId}/retry`;
    this.logApiCall('POST', endpoint);

    try {
      const requestData = newStrictness ? { strictness: newStrictness } : {};

      const response = await this.executeWithRetry(async () => {
        return await this.post<ReviewResult>(endpoint, requestData);
      });

      this.logApiCall('POST', endpoint + ' - SUCCESS');
      return response;
    } catch (error) {
      this.logApiError('POST', endpoint, error as any);
      throw error;
    }
  }

  /**
   * 获取审核统计信息
   */
  async getReviewStats(
    startDate?: string,
    endDate?: string
  ): Promise<{
    total: number;
    approved: number;
    rejected: number;
    pending: number;
    averageConfidence: number;
  }> {
    this.logApiCall('GET', '/reviews/stats');

    try {
      const params = this.cleanParams({
        start_date: startDate,
        end_date: endDate,
      });

      const queryString = this.buildQueryParams(params);
      const endpoint = `/reviews/stats${queryString}`;

      const response = await this.executeWithRetry(async () => {
        return await this.get<{
          total: number;
          approved: number;
          rejected: number;
          pending: number;
          averageConfidence: number;
        }>(endpoint);
      });

      this.logApiCall('GET', '/reviews/stats - SUCCESS');
      return response;
    } catch (error) {
      this.logApiError('GET', '/reviews/stats', error as any);
      throw error;
    }
  }

  /**
   * 取消待处理的审核
   */
  async cancelReview(reviewId: string): Promise<void> {
    this.validateRequiredParams({ reviewId }, ['reviewId']);

    const endpoint = `/reviews/${reviewId}/cancel`;
    this.logApiCall('POST', endpoint);

    try {
      await this.executeWithRetry(async () => {
        return await this.post<void>(endpoint);
      });

      this.logApiCall('POST', endpoint + ' - SUCCESS');
    } catch (error) {
      this.logApiError('POST', endpoint, error as any);
      throw error;
    }
  }

  /**
   * 获取支持的广告类别列表
   */
  async getSupportedCategories(): Promise<string[]> {
    this.logApiCall('GET', '/categories');

    try {
      const response = await this.cachedRequest(
        'supported_categories',
        async () => {
          return await this.get<{ categories: string[] }>('/categories');
        },
        10 * 60 * 1000 // 缓存10分钟
      );

      this.logApiCall('GET', '/categories - SUCCESS');
      return response.categories || REVIEW_CONFIG.CATEGORIES;
    } catch (error) {
      this.logApiError('GET', '/categories', error as any);
      // 返回默认类别作为后备
      return REVIEW_CONFIG.CATEGORIES;
    }
  }

  /**
   * 验证审核请求参数
   */
  private validateReviewRequest(request: AdReviewRequest): void {
    // 验证必需字段
    this.validateRequiredParams(request, ['ad_content']);
    this.validateRequiredParams(request.ad_content, ['image', 'category']);

    const { ad_content } = request;

    // 验证图片路径格式
    if (!this.isValidS3Path(ad_content.image) && !this.isValidUrl(ad_content.image)) {
      throw new Error('图片路径必须是有效的S3路径或URL');
    }

    // 验证类别长度
    if (ad_content.category.length > 100) {
      throw new Error('广告类别长度不能超过100个字符');
    }

    // 验证严格程度
    if (ad_content.strictness && !this.isValidStrictness(ad_content.strictness)) {
      throw new Error('无效的审核严格程度，必须是 low、medium 或 high');
    }
  }

  /**
   * 验证S3路径格式
   */
  private isValidS3Path(path: string): boolean {
    return /^s3:\/\/[^\/]+\/.+$/.test(path);
  }

  /**
   * 验证URL格式
   */
  private isValidUrl(url: string): boolean {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 验证严格程度值
   */
  private isValidStrictness(strictness: string): strictness is StrictnessLevel {
    return ['low', 'medium', 'high'].includes(strictness);
  }

  /**
   * 格式化审核结果（添加额外的计算字段）
   */
  formatReviewResult(result: ReviewResult): ReviewResult & {
    confidenceLevel: 'high' | 'medium' | 'low';
    isHighConfidence: boolean;
    statusColor: string;
    formattedDate: string;
  } {
    const confidenceScore = result.confidence_score || 0;

    let confidenceLevel: 'high' | 'medium' | 'low';
    if (confidenceScore >= REVIEW_CONFIG.CONFIDENCE_THRESHOLD.HIGH) {
      confidenceLevel = 'high';
    } else if (confidenceScore >= REVIEW_CONFIG.CONFIDENCE_THRESHOLD.MEDIUM) {
      confidenceLevel = 'medium';
    } else {
      confidenceLevel = 'low';
    }

    return {
      ...result,
      confidenceLevel,
      isHighConfidence: confidenceLevel === 'high',
      statusColor: REVIEW_CONFIG.STATUS_COLORS[result.status],
      formattedDate: new Date(result.reviewed_at).toLocaleString('zh-CN'),
    };
  }

  /**
   * 创建审核请求的便捷方法
   */
  createReviewRequest(
    imagePath: string,
    category: string,
    strictness: StrictnessLevel = REVIEW_CONFIG.DEFAULT_STRICTNESS
  ): AdReviewRequest {
    return {
      ad_content: {
        image: imagePath,
        category,
        strictness,
      },
    };
  }

  /**
   * 检查审核服务健康状态
   */
  async checkReviewServiceHealth(): Promise<{
    status: 'healthy' | 'unhealthy';
    responseTime: number;
    features: {
      review: boolean;
      history: boolean;
      stats: boolean;
    };
  }> {
    const startTime = Date.now();

    try {
      // 测试基本的健康检查端点
      await this.healthCheck();

      const responseTime = Date.now() - startTime;

      // 测试各个功能端点
      const features = {
        review: await this.testEndpoint(API_CONFIG.ENDPOINTS.ADS.REVIEW, 'POST'),
        history: await this.testEndpoint('/reviews/history', 'GET'),
        stats: await this.testEndpoint('/reviews/stats', 'GET'),
      };

      return {
        status: 'healthy',
        responseTime,
        features,
      };
    } catch {
      return {
        status: 'unhealthy',
        responseTime: Date.now() - startTime,
        features: {
          review: false,
          history: false,
          stats: false,
        },
      };
    }
  }

  /**
   * 测试端点可用性
   */
  private async testEndpoint(endpoint: string, method: string): Promise<boolean> {
    try {
      // 发送一个轻量级的OPTIONS请求来测试端点
      await this.get(`${endpoint}?test=true`);
      return true;
    } catch {
      return false;
    }
  }
}

// 创建并导出广告审核服务实例
export const adReviewService = new AdReviewService();
export default adReviewService;