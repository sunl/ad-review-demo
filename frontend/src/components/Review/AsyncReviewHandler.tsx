import React, { useState, useCallback } from 'react';
import { AdReviewRequest, ReviewResult } from '../../types';
import { adReviewService } from '../../services/adReviewService';

interface AsyncReviewHandlerProps {
  onReviewComplete: (result: ReviewResult) => void;
  onReviewError: (error: Error) => void;
  onReviewStart?: () => void;
}

export const AsyncReviewHandler: React.FC<AsyncReviewHandlerProps> = ({
  onReviewComplete,
  onReviewError,
  onReviewStart,
}) => {
  const [isReviewing, setIsReviewing] = useState(false);
  const [reviewProgress, setReviewProgress] = useState<{
    stage: 'submitting' | 'processing' | 'polling';
    message: string;
    elapsed: number;
  } | null>(null);

  const handleReview = useCallback(async (request: AdReviewRequest, useAsync: boolean = true) => {
    setIsReviewing(true);
    onReviewStart?.();
    
    const startTime = Date.now();
    
    try {
      if (useAsync) {
        // 异步审核流程
        setReviewProgress({
          stage: 'submitting',
          message: '正在提交审核请求...',
          elapsed: 0,
        });

        const { review_id } = await adReviewService.submitAsyncReview(request);
        
        setReviewProgress({
          stage: 'processing',
          message: 'AI 正在分析广告内容，请耐心等待...',
          elapsed: Date.now() - startTime,
        });

        // 开始轮询
        setReviewProgress({
          stage: 'polling',
          message: '正在获取审核结果...',
          elapsed: Date.now() - startTime,
        });

        const result = await adReviewService.pollReviewResult(review_id);
        onReviewComplete(result);
      } else {
        // 同步审核流程
        setReviewProgress({
          stage: 'processing',
          message: 'AI 正在分析广告内容，这可能需要几分钟时间（最长10分钟）...',
          elapsed: 0,
        });

        const result = await adReviewService.reviewAd(request);
        onReviewComplete(result);
      }
    } catch (error) {
      console.error('审核失败:', error);
      onReviewError(error as Error);
    } finally {
      setIsReviewing(false);
      setReviewProgress(null);
    }
  }, [onReviewComplete, onReviewError, onReviewStart]);

  const formatElapsedTime = (ms: number): string => {
    const seconds = Math.floor(ms / 1000);
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    
    if (minutes > 0) {
      return `${minutes}分${remainingSeconds}秒`;
    }
    return `${remainingSeconds}秒`;
  };

  return {
    isReviewing,
    reviewProgress,
    handleReview,
    formatElapsedTime,
  };
};

export default AsyncReviewHandler;