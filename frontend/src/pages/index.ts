import { lazy } from 'react';

// 懒加载页面组件 - 用于代码分割
export const Login = lazy(() => import('./Login'));
export const Register = lazy(() => import('./Register'));
export const S3UploadTest = lazy(() => import('./S3UploadTest'));
export const SimpleDashboard = lazy(() => import('./SimpleDashboard'));

// 直接导出（用于非懒加载场景）
export { default as LoginComponent } from './Login';
export { default as RegisterComponent } from './Register';
export { default as S3UploadTestComponent } from './S3UploadTest';
export { default as SimpleDashboardComponent } from './SimpleDashboard';