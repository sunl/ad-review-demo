import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import type { ReviewState, AdReviewRequest, ReviewResult, StrictnessLevel } from '../types';
import { adReviewService } from '../services/adReviewService';
import { STORAGE_KEYS, REVIEW_CONFIG } from '../utils/constants';

/**
 * 审核结果状态管理Store
 * 使用Zustand管理广告审核状态，包括审核请求、结果显示、历史记录等
 */
export const useReviewStore = create<ReviewState>()(
  persist(
    (set, get) => ({
      // 初始状态
      currentReview: null,
      reviewHistory: [],
      isReviewing: false,
      error: null,
      selectedCategory: '',
      selectedStrictness: REVIEW_CONFIG.DEFAULT_STRICTNESS,

      // 提交审核请求
      submitReview: async (request: AdReviewRequest) => {
        set({ isReviewing: true, error: null });

        try {
          // 调用审核服务
          const result = await adReviewService.reviewAd(request);

          // 更新当前审核结果
          set({
            currentReview: result,
            isReviewing: false,
            error: null,
          });

          // 添加到历史记录
          const { addToReviewHistory } = get();
          addToReviewHistory(result);

          // 如果审核状态为PENDING，开始轮询
          if (result.status === 'PENDING') {
            get().pollReviewResult(result.review_id);
          }

          return result;
        } catch (error: any) {
          const errorMessage = error?.message || '审核提交失败';

          set({
            isReviewing: false,
            error: errorMessage,
          });

          throw error;
        }
      },

      // 轮询审核结果（用于异步审核）
      pollReviewResult: async (reviewId: string) => {
        try {
          const result = await adReviewService.pollReviewResult(reviewId);

          // 更新当前审核结果
          set({
            currentReview: result,
            isReviewing: false,
            error: null,
          });

          // 更新历史记录中的对应项
          const { updateReviewInHistory } = get();
          updateReviewInHistory(result);

          return result;
        } catch (error: any) {
          const errorMessage = error?.message || '获取审核结果失败';

          set({
            isReviewing: false,
            error: errorMessage,
          });

          throw error;
        }
      },

      // 重试审核
      retryReview: async (reviewId?: string, newStrictness?: StrictnessLevel) => {
        const { currentReview } = get();
        const targetReviewId = reviewId || currentReview?.review_id;

        if (!targetReviewId) {
          throw new Error('没有可重试的审核');
        }

        set({ isReviewing: true, error: null });

        try {
          const result = await adReviewService.retryReview(targetReviewId, newStrictness);

          set({
            currentReview: result,
            isReviewing: false,
            error: null,
          });

          // 更新历史记录
          const { updateReviewInHistory } = get();
          updateReviewInHistory(result);

          // 如果审核状态为PENDING，开始轮询
          if (result.status === 'PENDING') {
            get().pollReviewResult(result.review_id);
          }

          return result;
        } catch (error: any) {
          const errorMessage = error?.message || '重试审核失败';

          set({
            isReviewing: false,
            error: errorMessage,
          });

          throw error;
        }
      },

      // 加载审核历史
      loadHistory: async (page: number = 1, pageSize: number = 20) => {
        set({ error: null });

        try {
          const history = await adReviewService.getReviewHistory(page, pageSize);

          set({
            reviewHistory: history,
            error: null,
          });

          return history;
        } catch (error: any) {
          const errorMessage = error?.message || '加载审核历史失败';

          set({
            error: errorMessage,
          });

          throw error;
        }
      },

      // 根据ID获取审核结果
      getReviewById: async (reviewId: string) => {
        set({ error: null });

        try {
          const result = await adReviewService.getReviewById(reviewId);

          // 如果是当前审核，更新当前状态
          const { currentReview } = get();
          if (currentReview?.review_id === reviewId) {
            set({ currentReview: result });
          }

          // 更新历史记录中的对应项
          const { updateReviewInHistory } = get();
          updateReviewInHistory(result);

          return result;
        } catch (error: any) {
          const errorMessage = error?.message || '获取审核结果失败';

          set({
            error: errorMessage,
          });

          throw error;
        }
      },

      // 取消审核
      cancelReview: async (reviewId?: string) => {
        const { currentReview } = get();
        const targetReviewId = reviewId || currentReview?.review_id;

        if (!targetReviewId) {
          throw new Error('没有可取消的审核');
        }

        set({ isReviewing: true, error: null });

        try {
          await adReviewService.cancelReview(targetReviewId);

          // 如果取消的是当前审核，清除当前状态
          if (currentReview?.review_id === targetReviewId) {
            set({
              currentReview: null,
              isReviewing: false,
            });
          }

          // 从历史记录中移除或标记为已取消
          const { removeFromReviewHistory } = get();
          removeFromReviewHistory(targetReviewId);

        } catch (error: any) {
          const errorMessage = error?.message || '取消审核失败';

          set({
            isReviewing: false,
            error: errorMessage,
          });

          throw error;
        }
      },

      // 清除当前审核结果
      clearCurrentReview: () => {
        set({
          currentReview: null,
          error: null,
        });
      },

      // 清除错误
      clearError: () => {
        set({ error: null });
      },

      // 设置选中的类别
      setCategory: (category: string) => {
        set({ selectedCategory: category });
      },

      // 设置审核严格程度
      setStrictness: (strictness: StrictnessLevel) => {
        set({ selectedStrictness: strictness });
      },

      // 批量提交审核
      batchSubmitReviews: async (
        requests: AdReviewRequest[],
        onProgress?: (completed: number, total: number) => void,
        onItemComplete?: (index: number, result: ReviewResult) => void,
        onItemError?: (index: number, error: Error) => void
      ) => {
        set({ isReviewing: true, error: null });

        try {
          const results = await adReviewService.batchReviewAds(
            requests,
            onProgress,
            onItemComplete,
            onItemError
          );

          // 添加所有结果到历史记录
          const { addMultipleToReviewHistory } = get();
          addMultipleToReviewHistory(results);

          set({
            isReviewing: false,
            error: null,
          });

          return results;
        } catch (error: any) {
          const errorMessage = error?.message || '批量审核失败';

          set({
            isReviewing: false,
            error: errorMessage,
          });

          throw error;
        }
      },

      // 获取审核统计信息
      getReviewStats: async (startDate?: string, endDate?: string) => {
        try {
          const stats = await adReviewService.getReviewStats(startDate, endDate);
          return stats;
        } catch (error: any) {
          const errorMessage = error?.message || '获取统计信息失败';

          set({
            error: errorMessage,
          });

          throw error;
        }
      },

      // 创建审核请求的便捷方法
      createReviewRequest: (imagePath: string, category?: string, strictness?: StrictnessLevel) => {
        const { selectedCategory, selectedStrictness } = get();
        
        return adReviewService.createReviewRequest(
          imagePath,
          category || selectedCategory,
          strictness || selectedStrictness
        );
      },

      // 格式化审核结果
      formatReviewResult: (result: ReviewResult) => {
        return adReviewService.formatReviewResult(result);
      },

      // 检查是否可以提交审核
      canSubmitReview: () => {
        const { selectedCategory, isReviewing } = get();
        return !isReviewing && !!selectedCategory;
      },

      // 检查是否有当前审核
      hasCurrentReview: () => {
        const { currentReview } = get();
        return !!currentReview;
      },

      // 检查当前审核是否为待处理状态
      isCurrentReviewPending: () => {
        const { currentReview } = get();
        return currentReview?.status === 'PENDING';
      },

      // 获取当前审核的置信度级别
      getCurrentReviewConfidenceLevel: () => {
        const { currentReview, formatReviewResult } = get();
        if (!currentReview) return null;
        
        const formatted = formatReviewResult(currentReview);
        return formatted.confidenceLevel;
      },

      // 添加到审核历史
      addToReviewHistory: (result: ReviewResult) => {
        const { reviewHistory } = get();
        
        // 检查是否已存在，避免重复
        const existingIndex = reviewHistory.findIndex(r => r.review_id === result.review_id);
        
        if (existingIndex >= 0) {
          // 更新现有记录
          const updatedHistory = [...reviewHistory];
          updatedHistory[existingIndex] = result;
          set({ reviewHistory: updatedHistory });
        } else {
          // 添加新记录到开头
          const updatedHistory = [result, ...reviewHistory].slice(0, 100); // 保留最近100条记录
          set({ reviewHistory: updatedHistory });
        }

        // 持久化到本地存储
        try {
          if (typeof localStorage !== 'undefined') {
            const historyToStore = get().reviewHistory.slice(0, 50); // 只存储最近50条
            localStorage.setItem(STORAGE_KEYS.REVIEW_HISTORY, JSON.stringify(historyToStore));
          }
        } catch (error) {
          console.warn('Failed to save review history to localStorage:', error);
        }
      },

      // 批量添加到审核历史
      addMultipleToReviewHistory: (results: ReviewResult[]) => {
        const { reviewHistory } = get();
        
        // 合并并去重
        const existingIds = new Set(reviewHistory.map(r => r.review_id));
        const newResults = results.filter(r => !existingIds.has(r.review_id));
        
        const updatedHistory = [...newResults, ...reviewHistory].slice(0, 100);
        set({ reviewHistory: updatedHistory });

        // 持久化到本地存储
        try {
          if (typeof localStorage !== 'undefined') {
            const historyToStore = updatedHistory.slice(0, 50);
            localStorage.setItem(STORAGE_KEYS.REVIEW_HISTORY, JSON.stringify(historyToStore));
          }
        } catch (error) {
          console.warn('Failed to save review history to localStorage:', error);
        }
      },

      // 更新历史记录中的审核结果
      updateReviewInHistory: (result: ReviewResult) => {
        const { reviewHistory } = get();
        
        const updatedHistory = reviewHistory.map(r => 
          r.review_id === result.review_id ? result : r
        );
        
        set({ reviewHistory: updatedHistory });

        // 持久化到本地存储
        try {
          if (typeof localStorage !== 'undefined') {
            const historyToStore = updatedHistory.slice(0, 50);
            localStorage.setItem(STORAGE_KEYS.REVIEW_HISTORY, JSON.stringify(historyToStore));
          }
        } catch (error) {
          console.warn('Failed to update review history in localStorage:', error);
        }
      },

      // 从历史记录中移除审核结果
      removeFromReviewHistory: (reviewId: string) => {
        const { reviewHistory } = get();
        
        const updatedHistory = reviewHistory.filter(r => r.review_id !== reviewId);
        set({ reviewHistory: updatedHistory });

        // 持久化到本地存储
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.setItem(STORAGE_KEYS.REVIEW_HISTORY, JSON.stringify(updatedHistory));
          }
        } catch (error) {
          console.warn('Failed to update review history in localStorage:', error);
        }
      },

      // 获取历史记录
      getReviewHistory: () => {
        try {
          if (typeof localStorage === 'undefined') return [];
          const history = localStorage.getItem(STORAGE_KEYS.REVIEW_HISTORY);
          return history ? JSON.parse(history) : [];
        } catch {
          return [];
        }
      },

      // 清除历史记录
      clearReviewHistory: () => {
        set({ reviewHistory: [] });
        
        try {
          if (typeof localStorage !== 'undefined') {
            localStorage.removeItem(STORAGE_KEYS.REVIEW_HISTORY);
          }
        } catch (error) {
          console.warn('Failed to clear review history from localStorage:', error);
        }
      },

      // 搜索历史记录
      searchReviewHistory: (query: string) => {
        const { reviewHistory } = get();
        
        if (!query.trim()) return reviewHistory;
        
        const lowerQuery = query.toLowerCase();
        return reviewHistory.filter(review => 
          review.review_id.toLowerCase().includes(lowerQuery) ||
          review.reason?.toLowerCase().includes(lowerQuery) ||
          review.status.toLowerCase().includes(lowerQuery)
        );
      },

      // 按状态过滤历史记录
      filterReviewHistoryByStatus: (status: ReviewResult['status']) => {
        const { reviewHistory } = get();
        return reviewHistory.filter(review => review.status === status);
      },

      // 获取历史记录统计
      getReviewHistoryStats: () => {
        const { reviewHistory } = get();
        
        const stats = {
          total: reviewHistory.length,
          approved: 0,
          rejected: 0,
          pending: 0,
          averageConfidence: 0,
        };

        let totalConfidence = 0;
        let confidenceCount = 0;

        reviewHistory.forEach(review => {
          switch (review.status) {
            case 'APPROVED':
              stats.approved++;
              break;
            case 'REJECTED':
              stats.rejected++;
              break;
            case 'PENDING':
              stats.pending++;
              break;
          }

          if (review.confidence_score !== null && review.confidence_score !== undefined) {
            totalConfidence += review.confidence_score;
            confidenceCount++;
          }
        });

        if (confidenceCount > 0) {
          stats.averageConfidence = totalConfidence / confidenceCount;
        }

        return stats;
      },
    }),
    {
      name: STORAGE_KEYS.REVIEW_HISTORY,
      storage: createJSONStorage(() => localStorage),
      // 只持久化必要的状态
      partialize: (state) => ({
        reviewHistory: state.reviewHistory.slice(0, 50), // 只持久化最近50条记录
        selectedCategory: state.selectedCategory,
        selectedStrictness: state.selectedStrictness,
        // 不持久化currentReview、isReviewing、error等临时状态
      }),
      // 从持久化存储恢复状态时的处理
      onRehydrateStorage: () => (state) => {
        if (state) {
          // 恢复状态后重置临时状态
          state.currentReview = null;
          state.isReviewing = false;
          state.error = null;
        }
      },
    }
  )
);

// 导出审核相关的选择器函数，用于组件中选择性订阅状态
export const useReview = () => useReviewStore((state) => ({
  currentReview: state.currentReview,
  reviewHistory: state.reviewHistory,
  isReviewing: state.isReviewing,
  error: state.error,
  selectedCategory: state.selectedCategory,
  selectedStrictness: state.selectedStrictness,
}));

export const useReviewActions = () => useReviewStore((state) => ({
  submitReview: state.submitReview,
  retryReview: state.retryReview,
  loadHistory: state.loadHistory,
  clearCurrentReview: state.clearCurrentReview,
  clearError: state.clearError,
  setCategory: state.setCategory,
  setStrictness: state.setStrictness,
  cancelReview: state.cancelReview,
  batchSubmitReviews: state.batchSubmitReviews,
}));

export const useReviewInfo = () => useReviewStore((state) => ({
  canSubmitReview: state.canSubmitReview(),
  hasCurrentReview: state.hasCurrentReview(),
  isCurrentReviewPending: state.isCurrentReviewPending(),
  confidenceLevel: state.getCurrentReviewConfidenceLevel(),
  historyStats: state.getReviewHistoryStats(),
}));

export const useReviewUtils = () => useReviewStore((state) => ({
  createReviewRequest: state.createReviewRequest,
  formatReviewResult: state.formatReviewResult,
  searchReviewHistory: state.searchReviewHistory,
  filterReviewHistoryByStatus: state.filterReviewHistoryByStatus,
  getReviewStats: state.getReviewStats,
}));

// 导出用于获取当前审核状态的工具函数
export const getReviewState = () => useReviewStore.getState();
export const getCurrentReview = () => useReviewStore.getState().currentReview;
export const getSelectedCategory = () => useReviewStore.getState().selectedCategory;
export const getSelectedStrictness = () => useReviewStore.getState().selectedStrictness;
export const canSubmitReview = () => useReviewStore.getState().canSubmitReview();
export const isReviewing = () => useReviewStore.getState().isReviewing;

export default useReviewStore;