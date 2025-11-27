import React, { useCallback, useMemo } from 'react';
import { Card, Result, Button, Descriptions, Tag, Progress, Space, Typography, Alert, Spin } from 'antd';
import {
  CheckCircleOutlined,
  CloseCircleOutlined,
  ClockCircleOutlined,
  ReloadOutlined,
  InfoCircleOutlined,
} from '@ant-design/icons';
import { ReviewResultProps, ReviewResult as IReviewResult } from '../../types';
import { REVIEW_CONFIG } from '../../utils/constants';
import { REVIEW_MESSAGES } from '../../utils/messages';

const { Title, Text } = Typography;

/**
 * 审核结果显示组件
 * 在页面右半部分显示审核结果，包括状态、理由、置信度等信息
 */
export const ReviewResult: React.FC<ReviewResultProps> = ({
  result,
  loading,
  error,
  onRetry,
}) => {
  // 获取状态相关的配置
  const getStatusConfig = useCallback((status: IReviewResult['status']) => {
    switch (status) {
      case 'APPROVED':
        return {
          icon: <CheckCircleOutlined style={{ color: REVIEW_CONFIG.STATUS_COLORS.APPROVED }} />,
          color: REVIEW_CONFIG.STATUS_COLORS.APPROVED,
          title: REVIEW_MESSAGES.STATUS.APPROVED,
          description: '您的广告内容符合审核标准',
        };
      case 'REJECTED':
        return {
          icon: <CloseCircleOutlined style={{ color: REVIEW_CONFIG.STATUS_COLORS.REJECTED }} />,
          color: REVIEW_CONFIG.STATUS_COLORS.REJECTED,
          title: REVIEW_MESSAGES.STATUS.REJECTED,
          description: '您的广告内容不符合审核标准',
        };
      case 'PENDING':
        return {
          icon: <ClockCircleOutlined style={{ color: REVIEW_CONFIG.STATUS_COLORS.PENDING }} />,
          color: REVIEW_CONFIG.STATUS_COLORS.PENDING,
          title: REVIEW_MESSAGES.STATUS.PENDING,
          description: '审核正在进行中，请稍候...',
        };
      default:
        return {
          icon: <InfoCircleOutlined />,
          color: '#999',
          title: '未知状态',
          description: '',
        };
    }
  }, []);

  // 获取置信度级别
  const getConfidenceLevel = useCallback((score?: number | null) => {
    if (score === null || score === undefined) return null;

    if (score >= REVIEW_CONFIG.CONFIDENCE_THRESHOLD.HIGH) {
      return { level: '高', color: '#52c41a' };
    } else if (score >= REVIEW_CONFIG.CONFIDENCE_THRESHOLD.MEDIUM) {
      return { level: '中', color: '#faad14' };
    } else {
      return { level: '低', color: '#ff4d4f' };
    }
  }, []);

  // 格式化时间
  const formatTime = useCallback((timeString: string) => {
    try {
      const date = new Date(timeString);
      return date.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
    } catch {
      return timeString;
    }
  }, []);

  // 处理重试
  const handleRetry = useCallback(() => {
    onRetry();
  }, [onRetry]);

  // 计算置信度百分比
  const confidencePercentage = useMemo(() => {
    if (result?.confidence_score === null || result?.confidence_score === undefined) {
      return 0;
    }
    return Math.round(result.confidence_score * 100);
  }, [result?.confidence_score]);

  // 获取置信度信息
  const confidenceInfo = useMemo(() => {
    return getConfidenceLevel(result?.confidence_score);
  }, [result?.confidence_score, getConfidenceLevel]);

  // 加载状态
  if (loading) {
    return (
      <Card
        className="review-result-card"
        title={
          <Title level={5} style={{ margin: 0 }}>
            审核结果
          </Title>
        }
        style={{ width: '100%', height: '400px' }}
      >
        <div
          style={{
            height: '300px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Spin size="large" />
          <Text style={{ marginTop: '16px', color: '#999' }}>
            {REVIEW_MESSAGES.REVIEW_IN_PROGRESS}
          </Text>
        </div>
      </Card>
    );
  }

  // 错误状态
  if (error) {
    return (
      <Card
        className="review-result-card"
        title={
          <Title level={5} style={{ margin: 0 }}>
            审核结果
          </Title>
        }
        style={{ width: '100%' }}
      >
        <Result
          status="error"
          title="审核失败"
          subTitle={error}
          extra={
            <Button type="primary" icon={<ReloadOutlined />} onClick={handleRetry}>
              重新审核
            </Button>
          }
        />
      </Card>
    );
  }

  // 无结果状态
  if (!result) {
    return (
      <Card
        className="review-result-card"
        title={
          <Title level={5} style={{ margin: 0 }}>
            审核结果
          </Title>
        }
        style={{ width: '100%', height: '400px' }}
      >
        <div
          style={{
            height: '300px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <InfoCircleOutlined style={{ fontSize: '48px', color: '#d9d9d9', marginBottom: '16px' }} />
          <Text type="secondary">暂无审核结果</Text>
          <Text type="secondary" style={{ fontSize: '12px', marginTop: '8px' }}>
            请先上传图片并配置审核参数
          </Text>
        </div>
      </Card>
    );
  }

  const statusConfig = getStatusConfig(result.status);

  return (
    <Card
      className="review-result-card"
      title={
        <Title level={5} style={{ margin: 0 }}>
          审核结果
        </Title>
      }
      style={{ width: '100%' }}
    >
      {/* 主要结果显示 */}
      <div style={{ textAlign: 'center', marginBottom: '24px' }}>
        <div style={{ fontSize: '48px', marginBottom: '16px' }}>
          {statusConfig.icon}
        </div>
        <Title level={3} style={{ color: statusConfig.color, margin: '0 0 8px 0' }}>
          {statusConfig.title}
        </Title>
        <Text type="secondary">{statusConfig.description}</Text>
      </div>

      {/* 详细信息 */}
      <Descriptions
        column={1}
        size="small"
        bordered
        style={{ marginBottom: '16px' }}
      >
        <Descriptions.Item label="审核ID">
          <Text code>{result.review_id}</Text>
        </Descriptions.Item>

        <Descriptions.Item label="审核状态">
          <Tag color={statusConfig.color}>{statusConfig.title}</Tag>
        </Descriptions.Item>

        {result.confidence_score !== null && result.confidence_score !== undefined && (
          <Descriptions.Item label="置信度">
            <Space direction="vertical" size="small" style={{ width: '100%' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text>{confidencePercentage}%</Text>
                {confidenceInfo && (
                  <Tag color={confidenceInfo.color}>{confidenceInfo.level}</Tag>
                )}
              </div>
              <Progress
                percent={confidencePercentage}
                strokeColor={confidenceInfo?.color}
                showInfo={false}
                size="small"
              />
            </Space>
          </Descriptions.Item>
        )}

        <Descriptions.Item label="审核时间">
          {formatTime(result.reviewed_at)}
        </Descriptions.Item>

        <Descriptions.Item label="用户ID">
          <Text code>{result.user_id}</Text>
        </Descriptions.Item>
      </Descriptions>

      {/* 审核理由 */}
      {result.reason && (
        <Alert
          message="审核理由"
          description={result.reason}
          type={result.status === 'APPROVED' ? 'success' : result.status === 'REJECTED' ? 'error' : 'info'}
          showIcon
          style={{ marginBottom: '16px' }}
        />
      )}

      {/* 操作按钮 */}
      <div style={{ textAlign: 'center' }}>
        <Space>
          <Button
            type="primary"
            icon={<ReloadOutlined />}
            onClick={handleRetry}
          >
            重新审核
          </Button>
          
          {result.status === 'REJECTED' && (
            <Button
              type="default"
              onClick={() => {
                // 可以添加修改建议或帮助功能
                console.log('Show help for rejected content');
              }}
            >
              查看建议
            </Button>
          )}
        </Space>
      </div>

      {/* 底部提示 */}
      <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#f6f8fa', borderRadius: '6px' }}>
        <Text type="secondary" style={{ fontSize: '12px' }}>
          <InfoCircleOutlined style={{ marginRight: '4px' }} />
          {result.status === 'PENDING' && '审核通常在几分钟内完成，请耐心等待'}
          {result.status === 'APPROVED' && '恭喜！您的广告内容已通过审核'}
          {result.status === 'REJECTED' && '如有疑问，请根据审核理由调整内容后重新提交'}
        </Text>
      </div>
    </Card>
  );
};

export default ReviewResult;