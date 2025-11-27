import React, { useState, useEffect } from 'react';
import { 
  Modal, 
  Table, 
  Button, 
  Space, 
  Tag, 
  Typography, 
  Statistic, 
  Row, 
  Col, 
  Card,
  Tooltip,
  Progress
} from 'antd';
import { 
  BugOutlined, 
  DownloadOutlined, 
  DeleteOutlined, 
  ReloadOutlined,
  ExclamationCircleOutlined,
  CheckCircleOutlined
} from '@ant-design/icons';
import { AppError, ErrorType } from '../../types';
import { useErrorHandler } from '../../hooks/useErrorHandler';
import { errorService } from '../../services/errorService';

const { Title, Text } = Typography;

export interface ErrorMonitorProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * 错误监控组件
 * 显示错误统计、历史记录和管理功能
 */
export const ErrorMonitor: React.FC<ErrorMonitorProps> = ({
  visible,
  onClose,
}) => {
  const [errorHistory, setErrorHistory] = useState<AppError[]>([]);
  const [errorStats, setErrorStats] = useState<Record<ErrorType, number>>({} as Record<ErrorType, number>);
  const [loading, setLoading] = useState(false);
  
  const { 
    getErrorHistory, 
    getErrorStats, 
    clearErrors, 
    exportErrorReport,
    recoverFromError 
  } = useErrorHandler();

  // 刷新数据
  const refreshData = () => {
    setLoading(true);
    try {
      const history = getErrorHistory();
      const stats = getErrorStats();
      
      setErrorHistory(history);
      setErrorStats(stats);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (visible) {
      refreshData();
    }
  }, [visible]);

  // 清除所有错误
  const handleClearAll = () => {
    Modal.confirm({
      title: '确认清除',
      content: '确定要清除所有错误记录吗？此操作不可撤销。',
      onOk: () => {
        clearErrors();
        refreshData();
      },
    });
  };

  // 尝试恢复错误
  const handleRecover = async (error: AppError) => {
    setLoading(true);
    try {
      const recovered = await recoverFromError(error);
      if (recovered) {
        refreshData();
      }
    } finally {
      setLoading(false);
    }
  };

  // 获取错误类型颜色
  const getErrorTypeColor = (type: ErrorType): string => {
    const colors: Record<ErrorType, string> = {
      [ErrorType.NETWORK_ERROR]: 'orange',
      [ErrorType.AUTHENTICATION_ERROR]: 'red',
      [ErrorType.VALIDATION_ERROR]: 'yellow',
      [ErrorType.UPLOAD_ERROR]: 'blue',
      [ErrorType.API_ERROR]: 'red',
      [ErrorType.PERMISSION_ERROR]: 'purple',
      [ErrorType.TIMEOUT_ERROR]: 'orange',
      [ErrorType.FILE_ERROR]: 'blue',
      [ErrorType.UNKNOWN_ERROR]: 'gray',
    };
    return colors[type] || 'gray';
  };

  // 获取错误类型标签
  const getErrorTypeLabel = (type: ErrorType): string => {
    const labels: Record<ErrorType, string> = {
      [ErrorType.NETWORK_ERROR]: '网络错误',
      [ErrorType.AUTHENTICATION_ERROR]: '认证错误',
      [ErrorType.VALIDATION_ERROR]: '验证错误',
      [ErrorType.UPLOAD_ERROR]: '上传错误',
      [ErrorType.API_ERROR]: 'API错误',
      [ErrorType.PERMISSION_ERROR]: '权限错误',
      [ErrorType.TIMEOUT_ERROR]: '超时错误',
      [ErrorType.FILE_ERROR]: '文件错误',
      [ErrorType.UNKNOWN_ERROR]: '未知错误',
    };
    return labels[type] || '未知错误';
  };

  // 计算错误率
  const getTotalErrors = () => {
    return Object.values(errorStats).reduce((sum, count) => sum + count, 0);
  };

  // 获取最常见的错误类型
  const getMostCommonError = () => {
    const entries = Object.entries(errorStats);
    if (entries.length === 0) return null;
    
    const [type, count] = entries.reduce((max, current) => 
      current[1] > max[1] ? current : max
    );
    
    return { type: type as ErrorType, count };
  };

  // 表格列定义
  const columns = [
    {
      title: '时间',
      dataIndex: 'timestamp',
      key: 'timestamp',
      width: 180,
      render: (timestamp: Date) => new Date(timestamp).toLocaleString(),
      sorter: (a: AppError, b: AppError) => 
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime(),
    },
    {
      title: '类型',
      dataIndex: 'type',
      key: 'type',
      width: 120,
      render: (type: ErrorType) => (
        <Tag color={getErrorTypeColor(type)}>
          {getErrorTypeLabel(type)}
        </Tag>
      ),
      filters: Object.values(ErrorType).map(type => ({
        text: getErrorTypeLabel(type),
        value: type,
      })),
      onFilter: (value: any, record: AppError) => record.type === value,
    },
    {
      title: '消息',
      dataIndex: 'message',
      key: 'message',
      ellipsis: {
        showTitle: false,
      },
      render: (message: string) => (
        <Tooltip title={message}>
          <Text>{message}</Text>
        </Tooltip>
      ),
    },
    {
      title: '可重试',
      dataIndex: 'retryable',
      key: 'retryable',
      width: 80,
      render: (retryable: boolean) => (
        retryable ? 
          <CheckCircleOutlined style={{ color: '#52c41a' }} /> : 
          <ExclamationCircleOutlined style={{ color: '#f5222d' }} />
      ),
      filters: [
        { text: '可重试', value: true },
        { text: '不可重试', value: false },
      ],
      onFilter: (value: any, record: AppError) => record.retryable === value,
    },
    {
      title: '操作',
      key: 'actions',
      width: 100,
      render: (_, record: AppError) => (
        <Space size="small">
          {record.retryable && (
            <Tooltip title="尝试恢复">
              <Button
                type="text"
                size="small"
                icon={<ReloadOutlined />}
                onClick={() => handleRecover(record)}
                loading={loading}
              />
            </Tooltip>
          )}
        </Space>
      ),
    },
  ];

  const totalErrors = getTotalErrors();
  const mostCommonError = getMostCommonError();

  return (
    <Modal
      title={
        <Space>
          <BugOutlined />
          错误监控
        </Space>
      }
      open={visible}
      onCancel={onClose}
      width={1000}
      footer={
        <Space>
          <Button onClick={exportErrorReport} icon={<DownloadOutlined />}>
            导出报告
          </Button>
          <Button onClick={handleClearAll} danger icon={<DeleteOutlined />}>
            清除所有
          </Button>
          <Button onClick={refreshData} icon={<ReloadOutlined />} loading={loading}>
            刷新
          </Button>
          <Button type="primary" onClick={onClose}>
            关闭
          </Button>
        </Space>
      }
    >
      {/* 错误统计 */}
      <Row gutter={16} style={{ marginBottom: 24 }}>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title="总错误数"
              value={totalErrors}
              prefix={<BugOutlined />}
              valueStyle={{ color: totalErrors > 0 ? '#f5222d' : '#52c41a' }}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title="错误类型"
              value={Object.keys(errorStats).filter(key => errorStats[key as ErrorType] > 0).length}
              suffix={`/ ${Object.keys(ErrorType).length}`}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title="最常见错误"
              value={mostCommonError?.count || 0}
              suffix={mostCommonError ? getErrorTypeLabel(mostCommonError.type) : '无'}
            />
          </Card>
        </Col>
        <Col span={6}>
          <Card size="small">
            <Statistic
              title="可恢复错误"
              value={errorHistory.filter(error => error.retryable).length}
              suffix={`/ ${errorHistory.length}`}
            />
          </Card>
        </Col>
      </Row>

      {/* 错误类型分布 */}
      {totalErrors > 0 && (
        <Card size="small" style={{ marginBottom: 16 }}>
          <Title level={5}>错误类型分布</Title>
          <Row gutter={8}>
            {Object.entries(errorStats).map(([type, count]) => {
              if (count === 0) return null;
              const percentage = (count / totalErrors) * 100;
              return (
                <Col span={12} key={type} style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Tag color={getErrorTypeColor(type as ErrorType)} style={{ minWidth: 80 }}>
                      {getErrorTypeLabel(type as ErrorType)}
                    </Tag>
                    <Progress 
                      percent={percentage} 
                      size="small" 
                      format={() => `${count}`}
                      style={{ flex: 1 }}
                    />
                  </div>
                </Col>
              );
            })}
          </Row>
        </Card>
      )}

      {/* 错误历史表格 */}
      <Card size="small">
        <Title level={5}>错误历史</Title>
        <Table
          columns={columns}
          dataSource={errorHistory}
          rowKey={(record) => `${record.timestamp.getTime()}-${record.type}`}
          size="small"
          pagination={{
            pageSize: 10,
            showSizeChanger: true,
            showQuickJumper: true,
            showTotal: (total) => `共 ${total} 条记录`,
          }}
          loading={loading}
          scroll={{ y: 300 }}
        />
      </Card>
    </Modal>
  );
};

export default ErrorMonitor;