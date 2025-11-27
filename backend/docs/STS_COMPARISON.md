# STS 临时凭证方案对比

## 🎯 两种实现方案

### 方案1：AssumeRole (复杂但更安全)
使用 IAM 角色来生成临时凭证，需要预先创建 IAM 角色。

### 方案2：GetSessionToken (简单但权限较大)
直接使用用户凭证生成临时凭证，无需额外的 IAM 角色。

## 📊 详细对比

| 特性 | AssumeRole 方案 | GetSessionToken 方案 |
|------|----------------|---------------------|
| **复杂度** | 较复杂 | 简单 |
| **IAM 角色** | 需要创建专用角色 | 不需要 |
| **权限控制** | 精细控制，权限最小化 | 继承用户权限 |
| **安全性** | 更高 | 较低 |
| **配置要求** | 需要 `S3_UPLOAD_ROLE_ARN` | 只需要用户凭证 |
| **适用场景** | 生产环境，多租户 | 开发测试，简单场景 |

## 🔧 方案1：AssumeRole 实现

### 工作流程
```
1. 后端服务使用自己的凭证
2. 调用 STS AssumeRole API
3. 指定专用的 IAM 角色
4. 获得基于角色权限的临时凭证
5. 返回给前端使用
```

### 代码实现
```python
# src/services/sts_service.py
response = self.sts_client.assume_role(
    RoleArn=self._get_upload_role_arn(),  # 需要 IAM 角色
    RoleSessionName=session_name,
    Policy=json.dumps(policy),            # 进一步限制权限
    DurationSeconds=request.duration_seconds
)
```

### 配置要求
```bash
# .env 文件
AWS_ACCESS_KEY_ID=AKIAXXXXXXXXXXX
AWS_SECRET_ACCESS_KEY=xxxxxxxxxxxxxxx
S3_UPLOAD_ROLE_ARN=arn:aws:iam::123456789012:role/S3UploadRole  # 必需
```

### IAM 角色配置
需要创建一个专用的 IAM 角色，配置信任关系和权限策略。

## 🔧 方案2：GetSessionToken 实现

### 工作流程
```
1. 后端服务使用自己的凭证
2. 调用 STS GetSessionToken API
3. 获得基于用户权限的临时凭证
4. 返回给前端使用
```

### 代码实现
```python
# src/services/simple_s3_service.py
response = self.sts_client.get_session_token(
    DurationSeconds=request.duration_seconds  # 只需要指定有效期
)
```

### 配置要求
```bash
# .env 文件
AWS_ACCESS_KEY_ID=AKIAXXXXXXXXXXX
AWS_SECRET_ACCESS_KEY=xxxxxxxxxxxxxxx
# S3_UPLOAD_ROLE_ARN 不需要
```

### 权限要求
用户凭证需要有 S3 相关权限：
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:PutObjectAcl",
        "s3:ListBucket"
      ],
      "Resource": [
        "arn:aws:s3:::your-bucket-name/*",
        "arn:aws:s3:::your-bucket-name"
      ]
    },
    {
      "Effect": "Allow",
      "Action": "sts:GetSessionToken",
      "Resource": "*"
    }
  ]
}
```

## 🚀 如何切换方案

### 使用 AssumeRole 方案
```python
# src/routes/s3.py
from src.services.sts_service import STSService

# 在路由中
sts_service = STSService()  # 需要 IAM 角色
```

### 使用 GetSessionToken 方案
```python
# src/routes/s3.py
from src.services.simple_s3_service import SimpleS3Service

# 在路由中
sts_service = SimpleS3Service()  # 直接使用用户凭证
```

## 🔒 安全性对比

### AssumeRole 方案的优势
1. **权限隔离**: 临时凭证只有 S3 上传权限
2. **精细控制**: 可以通过 Policy 参数进一步限制权限
3. **用户隔离**: 每个用户只能访问自己的目录
4. **审计友好**: 角色使用有清晰的审计日志

### GetSessionToken 方案的风险
1. **权限继承**: 临时凭证继承用户的所有权限
2. **范围较大**: 如果用户权限过大，临时凭证也会有相同权限
3. **难以限制**: 无法通过 Policy 参数进一步限制权限

## 💡 推荐使用场景

### 推荐使用 AssumeRole 的场景
- ✅ 生产环境
- ✅ 多租户应用
- ✅ 对安全性要求高的场景
- ✅ 需要精细权限控制的场景

### 推荐使用 GetSessionToken 的场景
- ✅ 开发测试环境
- ✅ 简单的单用户应用
- ✅ 快速原型开发
- ✅ 不想配置 IAM 角色的场景

## 🔄 当前实现状态

目前代码中已经实现了两种方案：

1. **STSService** (`src/services/sts_service.py`) - AssumeRole 方案
2. **SimpleS3Service** (`src/services/simple_s3_service.py`) - GetSessionToken 方案

可以通过修改 `src/routes/s3.py` 中的服务选择来切换方案：

```python
# 方案1：需要 IAM 角色
sts_service = STSService()

# 方案2：直接使用用户凭证
sts_service = SimpleS3Service()
```

## 📝 总结

**回答你的问题：是的，可以直接使用 `AWS_ACCESS_KEY_ID` 和 `AWS_SECRET_ACCESS_KEY` 来获取 STS 临时凭证！**

- **方法**: 使用 `GetSessionToken` API 而不是 `AssumeRole`
- **优点**: 配置简单，不需要创建 IAM 角色
- **缺点**: 安全性较低，权限控制不够精细
- **适用**: 开发测试环境或简单场景

选择哪种方案取决于你的具体需求和安全要求。