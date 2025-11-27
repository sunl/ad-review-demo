import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 3000,
    host: true,
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        timeout: 600000, // 10 分钟超时
        proxyTimeout: 600000, // 代理超时
        secure: false,
      },
    },
  },
  preview: {
    port: 4173,
    host: true,
    // preview 模式下的代理配置
    proxy: {
      '/api': {
        target: 'http://localhost:8000',
        changeOrigin: true,
        timeout: 600000, // 10 分钟超时
        proxyTimeout: 600000, // 代理超时
        secure: false,
      },
    },
  },
  build: {
    target: 'es2015',
    outDir: 'dist',
  },
})
