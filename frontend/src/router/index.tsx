import { createBrowserRouter, Navigate } from 'react-router-dom';
import { Login, Register, S3UploadTest, SimpleDashboard } from '../pages';

/**
 * 简化的路由配置 - 只保留必要的页面
 */
export const routeConfig = [
  {
    path: '/',
    element: <Navigate to="/login" replace />,
  },
  {
    path: '/login',
    element: <Login />,
  },
  {
    path: '/register',
    element: <Register />,
  },
  {
    path: '/dashboard',
    element: <SimpleDashboard />,
  },
  {
    path: '/s3-test',
    element: <S3UploadTest />,
  },
  {
    path: '*',
    element: <Navigate to="/login" replace />,
  },
];

/**
 * 应用路由配置
 */
export const router = createBrowserRouter(routeConfig);

export default router;