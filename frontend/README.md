# Ad Review Frontend

基于 React + TypeScript 的现代化广告审核前端应用，提供 AI 驱动的广告内容审核系统界面。

## ✨ 核心特性

- 🎨 **现代化 UI** - 基于 Ant Design 5 组件库，提供优雅的用户界面
- 🔐 **安全认证** - JWT 令牌认证，支持自动刷新和路由守卫
- 📤 **S3 直传** - 使用 STS 临时凭证直接上传到 S3，无需后端中转
- 🖼️ **图片预览** - 通过 CloudFront CDN 快速加载图片
- 📱 **响应式设计** - 适配各种设备尺寸
- ⚡ **极速构建** - Vite 4 提供毫秒级热更新
- 🎯 **类型安全** - TypeScript 严格模式，减少运行时错误
- 🔄 **状态管理** - Zustand 轻量级状态管理

## 🛠️ 技术栈

| 技术 | 版本 | 说明 |
|------|------|------|
| React | 19.1.1 | UI 框架 |
| TypeScript | 5.8.3 | 类型安全 |
| Vite | 4.5.3 | 构建工具 |
| Ant Design | 5.27.1 | UI 组件库 |
| Zustand | 5.0.8 | 状态管理 |
| React Router | 7.8.1 | 路由管理 |
| Axios | 1.11.0 | HTTP 客户端 |
| AWS SDK S3 | 3.876.0 | S3 文件上传 |

## 📋 环境要求

- Node.js >= 18.0.0
- npm >= 8.0.0
- 后端 API 服务（参考 [ad-review-backend](https://github.com/sunl/ad-review-backend)）

## 🚀 快速开始

### 1. 克隆项目

```bash
git clone https://github.com/sunl/ad-review-frontend.git
cd ad-review-frontend
```

### 2. 安装依赖

```bash
npm install
```

### 3. 配置环境变量

复制环境变量模板并根据实际情况修改：

```bash
cp .env.example .env.development
```

编辑 `.env.development` 文件：

```env
# API 配置 - 开发环境使用 Vite 代理
VITE_API_BASE_URL=
VITE_API_TIMEOUT=600000

# AWS 配置 - 图片访问域名
VITE_AWS_IMAGE_DOMAIN=image.wxrsun.top

# 应用配置
VITE_APP_NAME=Ad Review Frontend
VITE_APP_VERSION=1.0.0
VITE_DEBUG_MODE=true
```

> **注意**: 
> - 开发环境下 `VITE_API_BASE_URL` 留空，使用 Vite 代理转发到 `http://localhost:8000`
> - 生产环境需要配置实际的 API 地址
> - 不需要在前端配置 AWS 凭证，使用 STS 临时凭证方案

### 4. 启动开发服务器

```bash
npm run dev
```

应用将在 `http://localhost:3000` 启动

## 📜 可用脚本

### 开发

```bash
npm run dev          # 启动开发服务器（端口 3000）
npm run preview      # 预览生产构建（端口 4173）
```

### 构建

```bash
npm run build              # 构建生产版本
npm run build:prod         # 生产环境构建（带优化）
npm run build:analyze      # 构建并分析包大小
npm run build:profile      # 构建并生成性能分析
```

### 代码质量

```bash
npm run lint             # 运行 ESLint 检查
npm run lint:fix         # 自动修复 ESLint 问题
npm run format           # 使用 Prettier 格式化代码
npm run format:check     # 检查代码格式
```

### 部署

```bash
npm run deploy:staging   # 部署到测试环境
npm run deploy:prod      # 部署到生产环境
npm run smoke:test       # 运行冒烟测试
```

## 🏗️ 项目结构

```
src/
├── components/              # 可复用组件
│   ├── Feedback/           # 反馈组件（加载、错误、成功）
│   ├── Form/               # 表单组件
│   ├── Layout/             # 布局组件（Header、MainLayout）
│   ├── Review/             # 审核结果组件
│   └── Upload/             # 文件上传组件
├── pages/                  # 页面组件
│   ├── Login.tsx           # 登录页
│   ├── Register.tsx        # 注册页
│   ├── SimpleDashboard.tsx # 主仪表板
│   └── S3UploadTest.tsx    # S3 上传测试页
├── services/               # API 服务层
│   ├── authService.ts      # 认证服务
│   ├── stsService.ts       # STS 临时凭证服务
│   ├── s3DirectUploadService.ts  # S3 直传服务
│   ├── adReviewService.ts  # 广告审核服务
│   └── httpClient.ts       # HTTP 客户端封装
├── stores/                 # Zustand 状态管理
│   ├── authStore.ts        # 认证状态
│   ├── uploadStore.ts      # 上传状态
│   └── reviewStore.ts      # 审核状态
├── hooks/                  # 自定义 Hooks
│   ├── useRouteGuard.ts    # 路由守卫
│   ├── useNavigation.ts    # 导航管理
│   └── useResponsive.ts    # 响应式布局
├── utils/                  # 工具函数
│   ├── validation.ts       # 表单验证
│   ├── helpers.ts          # 辅助函数
│   ├── constants.ts        # 常量定义
│   └── performance.ts      # 性能优化
├── types/                  # TypeScript 类型定义
│   ├── index.ts            # 通用类型
│   └── env.ts              # 环境变量类型
└── router/                 # 路由配置
    └── index.tsx           # 路由定义
```

## 🔧 核心功能

### 1. 用户认证

- JWT 令牌认证
- 自动令牌刷新
- 路由守卫保护
- 会话超时处理

### 2. S3 直接上传

采用 STS 临时凭证方案，安全高效：

```typescript
// 获取临时凭证
const credentials = await stsService.getUploadToken({
  object_prefix: 'ad-images/',
  duration_seconds: 3600
});

// 直接上传到 S3
const result = await s3DirectUploadService.uploadFile(file, {
  onProgress: (progress) => console.log(`上传进度: ${progress}%`)
});
```

**优势**：
- 🔐 临时凭证自动过期，安全性高
- 🚀 前端直传，减少服务器负载
- 👤 用户隔离，每个用户独立目录
- 📝 严格的权限和文件类型控制

详见：[S3 直传集成文档](./docs/S3_DIRECT_UPLOAD_INTEGRATION.md)

### 3. 广告审核

- 图片上传与预览
- 可配置审核严格度
- 实时审核状态更新
- 详细的审核结果展示

## ⚙️ 环境变量说明

| 变量名 | 说明 | 必填 | 默认值 |
|--------|------|------|--------|
| `VITE_API_BASE_URL` | 后端 API 地址 | 否* | 空（使用代理） |
| `VITE_API_TIMEOUT` | API 请求超时时间（毫秒） | 否 | 600000 |
| `VITE_AWS_IMAGE_DOMAIN` | 图片访问域名 | 是 | - |
| `VITE_APP_NAME` | 应用名称 | 否 | Ad Review Frontend |
| `VITE_APP_VERSION` | 应用版本 | 否 | 1.0.0 |
| `VITE_DEBUG_MODE` | 调试模式 | 否 | false |

> *开发环境下留空使用 Vite 代理，生产环境必填

## 🚀 部署

### Nginx 部署

项目包含生产环境 Nginx 配置 (`nginx.prod.conf`)：

```bash
# 1. 构建生产版本
npm run build:prod

# 2. 部署到 Nginx
sudo cp -r dist/* /usr/share/nginx/html/
sudo cp nginx.prod.conf /etc/nginx/sites-available/ad-review-frontend
sudo ln -sf /etc/nginx/sites-available/ad-review-frontend /etc/nginx/sites-enabled/

# 3. 测试并重载 Nginx
sudo nginx -t
sudo systemctl reload nginx
```

### 使用部署脚本

```bash
# 设置环境变量
export VITE_API_BASE_URL=https://ad.wxrsun.top
export VITE_AWS_IMAGE_DOMAIN=image.wxrsun.top

# 部署到生产环境
./scripts/deploy.sh latest production
```

部署脚本会自动：
- 安装依赖
- 构建生产版本
- 备份当前版本
- 部署新版本
- 更新 Nginx 配置
- 运行健康检查
- 失败时自动回滚

## 🔍 开发指南

### 代码规范

- 使用 TypeScript 严格模式
- 遵循 ESLint 规则
- 使用 Prettier 格式化代码
- 组件使用函数式写法 + Hooks
- 文件命名：组件用 PascalCase，工具函数用 camelCase

### 添加新页面

1. 在 `src/pages/` 创建页面组件
2. 在 `src/router/index.tsx` 添加路由
3. 如需认证保护，使用路由守卫

### 添加新 API

1. 在 `src/services/` 创建服务文件
2. 使用 `httpClient` 发起请求
3. 在 `src/types/` 定义类型接口

### 状态管理

使用 Zustand 创建 store：

```typescript
import { create } from 'zustand';

interface MyStore {
  data: string;
  setData: (data: string) => void;
}

export const useMyStore = create<MyStore>((set) => ({
  data: '',
  setData: (data) => set({ data }),
}));
```

## 📚 相关文档

- [API 集成文档](./docs/API_INTEGRATION.md)
- [S3 直传集成](./docs/S3_DIRECT_UPLOAD_INTEGRATION.md)
- [S3 上传测试指南](./docs/S3_UPLOAD_TEST_GUIDE.md)
- [组件使用说明](./docs/COMPONENT_USAGE.md)
- [部署文档](./docs/DEPLOYMENT.md)
- [故障排查](./docs/TROUBLESHOOTING.md)
- [WAF 防欺诈设置](./docs/WAF_FRAUD_PREVENTION_SETUP.md)
- [贡献指南](./docs/CONTRIBUTING.md)

## 🐛 故障排查

### 常见问题

**1. 构建失败**

```bash
# 清理缓存并重新安装
rm -rf node_modules package-lock.json
npm install
```

**2. API 请求失败**

- 检查后端服务是否运行
- 验证 Vite 代理配置（开发环境）
- 检查环境变量配置（生产环境）

**3. S3 上传失败**

- 检查后端 STS 服务是否正常
- 验证 S3 桶 CORS 配置
- 查看浏览器控制台错误信息

**4. 图片无法显示**

- 检查 `VITE_AWS_IMAGE_DOMAIN` 配置
- 验证 CloudFront 分发是否正常
- 检查图片 URL 格式

### 调试模式

设置 `VITE_DEBUG_MODE=true` 启用详细日志输出。

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License

## 👥 作者

Ad Review Team

---

**仓库地址**: https://github.com/sunl/ad-review-frontend
