# AWS WAF 账户创建欺诈防护设置指南

## 当前配置

基于现有的注册表单实现，以下是 AWS WAF Account creation fraud prevention 规则的配置：

### 基本配置

| 字段 | 值 | 说明 |
|------|-----|------|
| Registration page path | `/register` | 注册页面的前端路径 |
| Account creation path | `/api/v1/auth/register` | 处理注册的 API 端点 |
| Payload type | `JSON` | 请求数据格式 |

### 字段映射

| WAF 字段 | JSON 指针 | 描述 |
|----------|-----------|------|
| Username field | `/username` | 用户名字段 |
| Password field | `/password` | 密码字段 |
| Email field | `/email` | 邮箱字段 |
| Primary address fields | （空） | 当前表单无地址字段 |
| Primary phone number fields | （空） | 当前表单无电话字段 |

**重要：** 字段名称必须使用 JSON 指针语法，以 `/` 开头。

## 请求示例

WAF 将检查如下格式的注册请求：

```json
POST /api/v1/auth/register
Content-Type: application/json

{
  "username": "john_doe",
  "email": "john@example.com",
  "password": "securePassword123"
}
```

## 增强建议

### 1. 添加更多字段以提高检测精度

如果需要更强的欺诈检测，建议在注册表单中添加：

```typescript
// 增强的注册表单字段
interface EnhancedRegistrationForm {
  username: string;
  email: string;
  password: string;
  confirmPassword: string;
  // 新增字段
  firstName?: string;
  lastName?: string;
  phoneNumber?: string;
  country?: string;
  city?: string;
  address?: string;
}
```

### 2. 对应的 WAF 配置

如果添加了上述字段，WAF 配置应更新为：

| WAF 字段 | JSON 指针 |
|----------|-----------|
| Username field | `/username` |
| Password field | `/password` |
| Email field | `/email` |
| Primary address fields | `/address`<br>`/city`<br>`/country` |
| Primary phone number fields | `/phoneNumber` |

## 部署步骤

### 1. 在 AWS WAF 控制台配置规则

1. 登录 AWS WAF 控制台
2. 选择你的 Web ACL
3. 添加 "Account creation fraud prevention" 规则
4. 使用上述配置填写字段

### 2. 关联到 ALB/CloudFront

确保 WAF Web ACL 已关联到：
- Application Load Balancer (如果使用)
- CloudFront 分发 (如果使用)
- API Gateway (如果使用)

### 3. 测试配置

```bash
# 测试正常注册请求
curl -X POST https://your-domain.com/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "testuser",
    "email": "test@example.com", 
    "password": "testPassword123"
  }'
```

## 监控和调优

### 1. CloudWatch 指标

监控以下指标：
- `AccountCreationFraudPreventionRequests`
- `AccountCreationFraudPreventionBlocked`
- `AccountCreationFraudPreventionAllowed`

### 2. 日志分析

启用 WAF 日志记录，分析：
- 被阻止的请求模式
- 误报情况
- 规则效果

### 3. 调整阈值

根据实际情况调整：
- 风险评分阈值
- 规则敏感度
- 白名单配置

## 故障排除

### 常见问题

1. **合法用户被误阻**
   - 检查字段名称映射是否正确
   - 调整风险评分阈值
   - 添加白名单规则

2. **规则不生效**
   - 确认 Web ACL 已正确关联
   - 检查路径配置是否匹配
   - 验证 JSON 字段名称

3. **性能影响**
   - 监控延迟指标
   - 考虑使用 CAPTCHA 作为备选方案
   - 优化规则优先级

## 规则配置策略

### Account creation fraud prevention 规则配置建议

#### 🎯 **推荐配置方式**

**不建议使用 "Override to Block"**，原因如下：

1. **正常用户会被误阻**
   - 合法的注册请求可能被错误识别为欺诈
   - 新用户无法成功注册，影响业务增长
   - 用户体验严重受损

2. **建议的渐进式配置**

```
阶段1: Count 模式 (观察期)
├── 收集数据，了解正常流量模式
├── 分析误报率
└── 调整规则参数

阶段2: Challenge 模式 (验证期)  
├── 可疑请求触发 CAPTCHA
├── 正常用户可以通过验证继续
└── 恶意请求被有效阻止

阶段3: 选择性 Block (成熟期)
├── 仅对高风险请求使用 Block
├── 保留 Challenge 作为主要防护
└── 持续监控和优化
```

#### 📊 **各规则的推荐配置**

| 规则名称 | 推荐动作 | 原因 |
|---------|----------|------|
| **RiskScoreHigh** | `Challenge` | 高风险但可能误报，用验证码确认 |
| **SignalCredentialCompromised** | `Block` | 明确的恶意信号，可以直接阻止 |
| **AutomatedBrowser** | `Challenge` | 自动化工具，但可能有合法用例 |
| **VolumetricIpHigh** | `Challenge` | 大量请求，但可能是合法的批量注册 |
| **VolumetricAddressHigh** | `Block` | 明显的批量虚假注册 |
| **AttributeUsernameTraversalHigh** | `Block` | 明确的攻击行为 |
| **AllRequests** | `Count` | 仅用于监控，不阻止 |

#### ⚠️ **Override to Block 的风险**

如果设置为 "Override to Block"：

```
❌ 所有匹配规则的请求都会被阻止
❌ 包括正常用户的合法注册请求  
❌ 无法区分真实用户和恶意请求
❌ 可能导致业务损失
```

#### ✅ **推荐的配置流程**

```yaml
# 第1周：观察模式
Override all rule actions: Count
目标: 收集基线数据，了解正常流量

# 第2-4周：验证模式  
Override all rule actions: Challenge
目标: 测试用户接受度，调整规则

# 第5周+：精细化配置
高风险规则: Block
中风险规则: Challenge  
低风险规则: Count
```

## 实施建议

### 1. **分阶段部署**

```bash
# 阶段1: 监控模式 (1-2周)
aws wafv2 update-web-acl \
  --scope CLOUDFRONT \
  --id YOUR_WEB_ACL_ID \
  --default-action Allow \
  --rules '[{
    "Name": "AccountCreationFraudPrevention",
    "Priority": 1,
    "Action": {"Count": {}},
    "Statement": {...}
  }]'

# 阶段2: 验证模式 (2-4周)  
# 将 Action 改为 {"Challenge": {}}

# 阶段3: 选择性阻止
# 根据数据分析结果精细化配置
```

### 2. **监控指标**

```yaml
关键指标:
- 注册成功率变化
- CAPTCHA 完成率
- 用户投诉数量
- 恶意注册检测数量

告警阈值:
- 注册成功率下降 > 10%
- CAPTCHA 完成率 < 80%
- 误报率 > 5%
```

### 3. **用户体验优化**

```typescript
// 前端处理 WAF Challenge
const handleRegistration = async (formData) => {
  try {
    const response = await fetch('/api/v1/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(formData)
    });
    
    // WAF Challenge 响应处理
    if (response.status === 405 && response.headers.get('x-amzn-waf-action') === 'challenge') {
      // 显示 CAPTCHA 或其他验证
      showCaptchaModal();
      return;
    }
    
    // 正常处理注册响应
    handleNormalResponse(response);
  } catch (error) {
    handleError(error);
  }
};
```

## 安全最佳实践

1. **多层防护**
   - WAF 规则 + 应用层验证
   - 邮箱验证 + 手机验证
   - 行为分析 + 设备指纹

2. **持续监控**
   - 定期审查 WAF 日志
   - 分析攻击模式变化
   - 更新规则配置

3. **用户体验平衡**
   - 避免过度严格的规则
   - 提供清晰的错误信息
   - 实现优雅的降级机制