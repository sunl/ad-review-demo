#!/usr/bin/env node

/**
 * 构建分析脚本
 * 用于分析生产构建的性能和优化建议
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const distDir = path.join(projectRoot, 'dist');

/**
 * 获取文件大小
 */
function getFileSize(filePath) {
  try {
    const stats = fs.statSync(filePath);
    return stats.size;
  } catch (error) {
    return 0;
  }
}

/**
 * 格式化文件大小
 */
function formatSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

/**
 * 分析构建文件
 */
function analyzeBuildFiles() {
  if (!fs.existsSync(distDir)) {
    console.error('构建目录不存在，请先运行 npm run build');
    process.exit(1);
  }

  const analysis = {
    totalSize: 0,
    jsSize: 0,
    cssSize: 0,
    assetSize: 0,
    files: [],
  };

  function scanDirectory(dir, relativePath = '') {
    const files = fs.readdirSync(dir);
    
    files.forEach(file => {
      const filePath = path.join(dir, file);
      const relativeFilePath = path.join(relativePath, file);
      const stats = fs.statSync(filePath);
      
      if (stats.isDirectory()) {
        scanDirectory(filePath, relativeFilePath);
      } else {
        const size = stats.size;
        const ext = path.extname(file).toLowerCase();
        
        analysis.totalSize += size;
        
        let type = 'asset';
        if (ext === '.js') {
          analysis.jsSize += size;
          type = 'js';
        } else if (ext === '.css') {
          analysis.cssSize += size;
          type = 'css';
        } else {
          analysis.assetSize += size;
        }
        
        analysis.files.push({
          path: relativeFilePath,
          size,
          type,
          isVendor: relativeFilePath.includes('vendor') || relativeFilePath.includes('node_modules'),
          isChunk: relativeFilePath.includes('chunk') || /\-[a-f0-9]{8}\.js$/.test(file),
        });
      }
    });
  }

  scanDirectory(distDir);
  return analysis;
}

/**
 * 生成分析报告
 */
function generateReport(analysis) {
  console.log('\n=== 构建分析报告 ===');
  console.log(`总大小: ${formatSize(analysis.totalSize)}`);
  console.log(`JavaScript: ${formatSize(analysis.jsSize)} (${((analysis.jsSize / analysis.totalSize) * 100).toFixed(1)}%)`);
  console.log(`CSS: ${formatSize(analysis.cssSize)} (${((analysis.cssSize / analysis.totalSize) * 100).toFixed(1)}%)`);
  console.log(`静态资源: ${formatSize(analysis.assetSize)} (${((analysis.assetSize / analysis.totalSize) * 100).toFixed(1)}%)`);
  
  console.log('\n=== 文件详情 ===');
  
  // 按大小排序
  const sortedFiles = analysis.files.sort((a, b) => b.size - a.size);
  
  // 显示前10个最大的文件
  console.log('\n最大的文件:');
  sortedFiles.slice(0, 10).forEach((file, index) => {
    const indicator = file.isVendor ? '[Vendor]' : file.isChunk ? '[Chunk]' : '[Asset]';
    console.log(`${index + 1}. ${indicator} ${file.path} - ${formatSize(file.size)}`);
  });
  
  // 分析 JavaScript 文件
  const jsFiles = sortedFiles.filter(f => f.type === 'js');
  if (jsFiles.length > 0) {
    console.log('\n=== JavaScript 文件分析 ===');
    
    const vendorJs = jsFiles.filter(f => f.isVendor);
    const appJs = jsFiles.filter(f => !f.isVendor);
    
    const vendorSize = vendorJs.reduce((sum, f) => sum + f.size, 0);
    const appSize = appJs.reduce((sum, f) => sum + f.size, 0);
    
    console.log(`第三方库: ${formatSize(vendorSize)} (${((vendorSize / analysis.jsSize) * 100).toFixed(1)}%)`);
    console.log(`应用代码: ${formatSize(appSize)} (${((appSize / analysis.jsSize) * 100).toFixed(1)}%)`);
    
    console.log('\nJavaScript 文件:');
    jsFiles.forEach(file => {
      const type = file.isVendor ? '[Vendor]' : '[App]';
      console.log(`  ${type} ${file.path} - ${formatSize(file.size)}`);
    });
  }
}

/**
 * 生成优化建议
 */
function generateOptimizationSuggestions(analysis) {
  const suggestions = [];
  
  // 检查总体积
  if (analysis.totalSize > 2 * 1024 * 1024) { // 2MB
    suggestions.push('应用总体积过大，建议进一步优化');
  }
  
  // 检查 JavaScript 占比
  const jsPercentage = (analysis.jsSize / analysis.totalSize) * 100;
  if (jsPercentage > 80) {
    suggestions.push('JavaScript 文件占比过高，建议优化代码分割');
  }
  
  // 检查大文件
  const largeFiles = analysis.files.filter(f => f.size > 500 * 1024); // 500KB
  if (largeFiles.length > 0) {
    suggestions.push(`发现 ${largeFiles.length} 个大文件 (>500KB)，建议进一步分割`);
  }
  
  // 检查第三方库
  const vendorFiles = analysis.files.filter(f => f.isVendor);
  const vendorSize = vendorFiles.reduce((sum, f) => sum + f.size, 0);
  const vendorPercentage = (vendorSize / analysis.totalSize) * 100;
  
  if (vendorPercentage > 70) {
    suggestions.push('第三方库占比过高，检查是否有未使用的依赖');
  }
  
  if (suggestions.length > 0) {
    console.log('\n=== 优化建议 ===');
    suggestions.forEach((suggestion, index) => {
      console.log(`${index + 1}. ${suggestion}`);
    });
  } else {
    console.log('\n✅ 构建优化良好，无需额外优化');
  }
}

/**
 * 检查 gzip 压缩效果
 */
function checkGzipCompression() {
  console.log('\n=== Gzip 压缩分析 ===');
  
  try {
    // 检查是否安装了 gzip
    execSync('which gzip', { stdio: 'ignore' });
    
    const jsFiles = fs.readdirSync(path.join(distDir, 'js')).filter(f => f.endsWith('.js'));
    
    jsFiles.forEach(file => {
      const filePath = path.join(distDir, 'js', file);
      const originalSize = getFileSize(filePath);
      
      try {
        // 创建 gzip 压缩文件
        execSync(`gzip -c "${filePath}" > "${filePath}.gz"`, { stdio: 'ignore' });
        const gzipSize = getFileSize(`${filePath}.gz`);
        const compressionRatio = ((originalSize - gzipSize) / originalSize * 100).toFixed(1);
        
        console.log(`${file}: ${formatSize(originalSize)} → ${formatSize(gzipSize)} (压缩 ${compressionRatio}%)`);
        
        // 清理临时文件
        fs.unlinkSync(`${filePath}.gz`);
      } catch (error) {
        console.log(`${file}: ${formatSize(originalSize)} (无法压缩)`);
      }
    });
  } catch (error) {
    console.log('Gzip 未安装，跳过压缩分析');
  }
}

/**
 * 主函数
 */
function main() {
  console.log('🔍 开始分析构建结果...\n');
  
  const analysis = analyzeBuildFiles();
  generateReport(analysis);
  generateOptimizationSuggestions(analysis);
  checkGzipCompression();
  
  console.log('\n✨ 分析完成！');
}

// 运行分析
main();