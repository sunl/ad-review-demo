import React, { useCallback } from 'react';
import { Card, Form, Select, Radio, Button, Space, Typography, Divider, Tooltip } from 'antd';
import { SendOutlined, InfoCircleOutlined } from '@ant-design/icons';
import { ReviewConfigProps, StrictnessLevel } from '../../types';
import { REVIEW_CONFIG } from '../../utils/constants';
import { REVIEW_MESSAGES, FORM_LABELS } from '../../utils/messages';

const { Title, Text } = Typography;
const { Option } = Select;

/**
 * 审核配置组件
 * 提供广告类别选择、审核严格程度选择和审核提交功能
 */
export const ReviewConfig: React.FC<ReviewConfigProps> = ({
  categories = REVIEW_CONFIG.CATEGORIES,
  selectedCategory,
  selectedStrictness,
  onCategoryChange,
  onStrictnessChange,
  onSubmit,
  disabled = false,
  loading = false,
}) => {
  // 处理类别变化
  const handleCategoryChange = useCallback(
    (value: string) => {
      onCategoryChange(value);
    },
    [onCategoryChange]
  );

  // 处理严格程度变化
  const handleStrictnessChange = useCallback(
    (e: any) => {
      onStrictnessChange(e.target.value as StrictnessLevel);
    },
    [onStrictnessChange]
  );

  // 处理提交
  const handleSubmit = useCallback(() => {
    onSubmit();
  }, [onSubmit]);

  // 检查是否可以提交
  const canSubmit = selectedCategory && selectedStrictness && !disabled && !loading;

  return (
    <Card
      className="review-config-card"
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Title level={5} style={{ margin: 0 }}>
            审核配置
          </Title>
          <Tooltip title="配置广告审核参数并提交审核请求">
            <InfoCircleOutlined style={{ color: '#999' }} />
          </Tooltip>
        </div>
      }
      style={{ width: '100%' }}
    >
      <Form layout="vertical" size="large">
        {/* 广告类别选择 */}
        <Form.Item
          label={
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Text strong>{FORM_LABELS.CATEGORY}</Text>
              <Text type="danger">*</Text>
            </div>
          }
          required
        >
          <Select
            placeholder="请选择广告类别"
            value={selectedCategory || undefined}
            onChange={handleCategoryChange}
            disabled={disabled || loading}
            size="large"
            showSearch
            filterOption={(input, option) =>
              (option?.children as string)?.toLowerCase().includes(input.toLowerCase())
            }
          >
            {categories.map((category) => (
              <Option key={category} value={category}>
                {category}
              </Option>
            ))}
          </Select>
          <Text type="secondary" style={{ fontSize: '12px' }}>
            选择与您的广告内容最匹配的类别
          </Text>
        </Form.Item>

        <Divider style={{ margin: '16px 0' }} />

        {/* 审核严格程度选择 */}
        <Form.Item
          label={
            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
              <Text strong>{FORM_LABELS.STRICTNESS}</Text>
              <Text type="danger">*</Text>
            </div>
          }
          required
        >
          <Radio.Group
            value={selectedStrictness}
            onChange={handleStrictnessChange}
            disabled={disabled || loading}
            size="large"
          >
            <Space direction="vertical" size="middle" style={{ width: '100%' }}>
              {REVIEW_CONFIG.STRICTNESS_LEVELS.map((level) => (
                <Radio key={level.value} value={level.value}>
                  <div>
                    <Text strong>{level.label}</Text>
                    <br />
                    <Text type="secondary" style={{ fontSize: '12px' }}>
                      {level.description}
                    </Text>
                  </div>
                </Radio>
              ))}
            </Space>
          </Radio.Group>
        </Form.Item>

        <Divider style={{ margin: '16px 0' }} />

        {/* 提交按钮 */}
        <Form.Item style={{ marginBottom: 0 }}>
          <Button
            type="primary"
            icon={<SendOutlined />}
            onClick={handleSubmit}
            disabled={!canSubmit}
            loading={loading}
            size="large"
            block
          >
            {loading ? '提交中...' : '开始审核'}
          </Button>
          
          {!selectedCategory && (
            <Text type="secondary" style={{ fontSize: '12px', marginTop: '8px', display: 'block' }}>
              {REVIEW_MESSAGES.CATEGORY_REQUIRED}
            </Text>
          )}
        </Form.Item>

        {/* 提示信息 */}
        <div style={{ marginTop: '16px', padding: '12px', backgroundColor: '#f6f8fa', borderRadius: '6px' }}>
          <Text type="secondary" style={{ fontSize: '12px' }}>
            <InfoCircleOutlined style={{ marginRight: '4px' }} />
            审核结果将在右侧显示，通常需要几秒钟时间
          </Text>
        </div>
      </Form>
    </Card>
  );
};

export default ReviewConfig;