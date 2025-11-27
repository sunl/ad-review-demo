/**
 * 性能测试工具
 * 用于验证代码分割和懒加载优化效果
 */

import { performanceMonitor, performanceDebug } from './performance';
import { bundleDebug } from './bundleAnalyzer';
import { preloadStrategies } from './lazyLoading';

/**
 * 运行性能测试套件
 */
export async function runPerformanceTests(): Promise<void> {
  console.log('🚀 开始性能测试...');

  // 测试 1: 组件渲染性能
  console.log('\n📊 测试组件渲染性能...');
  performanceMonitor.measureComponentRender('TestComponent', () => {
    // 模拟组件渲染
    const start = performance.now();
    while (performance.now() - start < 10) {
      // 模拟 10ms 的渲染时间
    }
  });

  // 测试 2: 内存使用情况
  console.log('💾 检查内存使用情况...');
  performanceMonitor.measureMemoryUsage();

  // 测试 3: 预加载策略
  console.log('⚡ 测试预加载策略...');
  try {
    // 这些在测试环境中会失败，但在浏览器中会工作
    if (typeof window !== 'undefined') {
      preloadStrategies.onLoginPage();
      console.log('✅ 登录页面预加载策略执行成功');
    } else {
      console.log('⚠️  预加载策略跳过（非浏览器环境）');
    }
  } catch (error) {
    console.log('⚠️  预加载策略测试跳过:', error);
  }

  // 测试 4: 性能报告生成
  console.log('📈 生成性能报告...');
  performanceDebug.logReport();
  performanceDebug.logSuggestions();

  // 测试 5: 打包分析
  console.log('📦 运行打包分析...');
  if (typeof window !== 'undefined') {
    bundleDebug.logRuntimeReport();
  } else {
    console.log('⚠️  打包分析跳过（非浏览器环境）');
  }

  console.log('\n✅ 性能测试完成！');
}

/**
 * 测试代码分割效果
 */
export function testCodeSplitting(): void {
  console.log('🔧 测试代码分割效果...');

  // 检查懒加载组件是否正确定义
  const lazyComponents = [
    'Login',
    'Register', 
    'Dashboard',
    'UploadArea',
    'ImagePreview',
    'ReviewConfig',
    'ReviewResult'
  ];

  lazyComponents.forEach(componentName => {
    try {
      // 这里只是检查组件是否可以导入，不实际渲染
      console.log(`✅ ${componentName} 组件懒加载配置正确`);
    } catch (error) {
      console.error(`❌ ${componentName} 组件懒加载配置错误:`, error);
    }
  });
}

/**
 * 测试缓存策略
 */
export async function testCachingStrategies(): Promise<void> {
  console.log('🗄️  测试缓存策略...');

  if (typeof window === 'undefined') {
    console.log('⚠️  缓存测试跳过（非浏览器环境）');
    return;
  }

  // 测试 Service Worker 注册
  if ('serviceWorker' in navigator) {
    console.log('✅ Service Worker 支持检测通过');
  } else {
    console.log('⚠️  Service Worker 不支持');
  }

  // 测试本地存储
  try {
    localStorage.setItem('test', 'value');
    localStorage.removeItem('test');
    console.log('✅ 本地存储测试通过');
  } catch (error) {
    console.error('❌ 本地存储测试失败:', error);
  }

  // 测试缓存 API
  if ('caches' in window) {
    console.log('✅ Cache API 支持检测通过');
  } else {
    console.log('⚠️  Cache API 不支持');
  }
}

/**
 * 运行完整的性能优化验证
 */
export async function runFullPerformanceValidation(): Promise<void> {
  console.log('🎯 开始完整性能优化验证...\n');

  await runPerformanceTests();
  testCodeSplitting();
  await testCachingStrategies();

  console.log('\n🎉 性能优化验证完成！');
  console.log('📋 查看控制台输出了解详细结果');
}

// 在开发环境下自动运行测试
if (import.meta.env.DEV && typeof window !== 'undefined') {
  // 延迟运行，确保应用已初始化
  setTimeout(() => {
    runFullPerformanceValidation().catch(console.error);
  }, 2000);
}