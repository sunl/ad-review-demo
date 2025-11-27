import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

/**
 * 登录页面组件
 * 调用后端API进行用户认证
 */
export const Login: React.FC = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!username.trim() || !password.trim()) {
      setError('请填写用户名和密码');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      console.log('🚀 开始登录流程');
      console.log(`👤 用户名: ${username}`);
      
      const loginData = { username, password };
      console.log(`📤 发送登录请求: ${JSON.stringify(loginData)}`);
      
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || ''}/api/v1/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(loginData)
      });
      
      console.log(`📥 收到响应: ${response.status} ${response.statusText}`);
      
      const data = await response.json();
      console.log(`📋 响应数据: ${JSON.stringify(data, null, 2)}`);
      
      if (response.ok) {
        console.log('✅ 登录成功！');
        
        // 存储到localStorage - 使用正确的存储键
        localStorage.setItem('ad_review_access_token', data.access_token);
        if (data.refresh_token) {
          localStorage.setItem('ad_review_refresh_token', data.refresh_token);
        }
        console.log('💾 令牌已保存到本地存储');
        
        // 使用 React Router 导航，避免页面刷新
        navigate('/dashboard', { replace: true });
      } else {
        const errorMsg = data.error?.message?.message || data.message || '登录失败';
        console.log(`❌ 登录失败: ${errorMsg}`);
        setError(errorMsg);
      }
    } catch (error: any) {
      const errorMsg = `网络错误: ${error.message}`;
      console.log(`🌐 ${errorMsg}`);
      setError(errorMsg);
      console.error('Login error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div style={{ 
      minHeight: '100vh', 
      display: 'flex', 
      alignItems: 'center', 
      justifyContent: 'center',
      backgroundColor: '#f5f5f5',
      fontFamily: 'Arial, sans-serif'
    }}>
      <div style={{
        backgroundColor: 'white',
        padding: '40px',
        borderRadius: '8px',
        boxShadow: '0 2px 10px rgba(0,0,0,0.1)',
        width: '400px',
        maxWidth: '90vw'
      }}>
        <h1 style={{ 
          textAlign: 'center', 
          marginBottom: '30px', 
          color: '#333',
          fontSize: '24px'
        }}>
          🔐 广告审核系统
        </h1>
        
        {error && (
          <div style={{
            backgroundColor: '#f8d7da',
            color: '#721c24',
            padding: '12px',
            borderRadius: '4px',
            marginBottom: '20px',
            border: '1px solid #f5c6cb'
          }}>
            <strong>❌ 登录失败:</strong> {error}
            <button
              onClick={() => setError(null)}
              style={{
                float: 'right',
                background: 'none',
                border: 'none',
                color: '#721c24',
                cursor: 'pointer',
                fontSize: '16px'
              }}
            >
              ×
            </button>
          </div>
        )}
        
        <form onSubmit={handleSubmit}>
          <div style={{ marginBottom: '20px' }}>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              color: '#333',
              fontWeight: 'bold'
            }}>
              用户名:
            </label>
            <input
              type="text"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="请输入用户名"
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #ddd',
                borderRadius: '6px',
                fontSize: '16px',
                boxSizing: 'border-box'
              }}
            />
          </div>
          
          <div style={{ marginBottom: '30px' }}>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              color: '#333',
              fontWeight: 'bold'
            }}>
              密码:
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="请输入密码"
              style={{
                width: '100%',
                padding: '12px',
                border: '2px solid #ddd',
                borderRadius: '6px',
                fontSize: '16px',
                boxSizing: 'border-box'
              }}
            />
          </div>
          
          <button
            type="submit"
            disabled={isLoading || !username.trim() || !password.trim()}
            style={{
              width: '100%',
              padding: '14px',
              backgroundColor: (isLoading || !username.trim() || !password.trim()) ? '#ccc' : '#1890ff',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: (isLoading || !username.trim() || !password.trim()) ? 'not-allowed' : 'pointer',
              transition: 'background-color 0.3s'
            }}
          >
            {isLoading ? '🔄 登录中...' : '🚀 登录'}
          </button>
        </form>
        
        <div style={{ textAlign: 'center', marginTop: '20px' }}>
          <span style={{ color: '#666' }}>
            还没有账户？{' '}
            <Link 
              to="/register" 
              style={{ color: '#1890ff', textDecoration: 'none' }}
            >
              立即注册
            </Link>
          </span>
        </div>
      </div>
    </div>
  );
};

export default Login;