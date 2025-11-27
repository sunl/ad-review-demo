import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

/**
 * 注册页面组件
 * 调用后端API进行用户注册
 */
export const Register: React.FC = () => {
  const navigate = useNavigate();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // 验证表单
    if (!username.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) {
      setError('请填写所有字段');
      return;
    }
    
    if (password !== confirmPassword) {
      setError('两次输入的密码不一致');
      return;
    }
    
    if (password.length < 8) {
      setError('密码长度至少8位');
      return;
    }
    
    setIsLoading(true);
    setError(null);
    
    try {
      console.log('🚀 开始注册流程');
      console.log(`👤 用户名: ${username}`);
      console.log(`📧 邮箱: ${email}`);
      
      const registerData = { username, email, password };
      console.log(`📤 发送注册请求: ${JSON.stringify(registerData)}`);
      
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || ''}/api/v1/auth/register`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(registerData)
      });
      
      console.log(`📥 收到响应: ${response.status} ${response.statusText}`);
      
      const data = await response.json();
      console.log(`📋 响应数据: ${JSON.stringify(data, null, 2)}`);
      
      if (response.ok) {
        console.log('✅ 注册成功！');
        // 注册成功后跳转到登录页面
        navigate('/login', { replace: true });
      } else {
        const errorMsg = data.error?.message?.message || data.message || '注册失败';
        console.log(`❌ 注册失败: ${errorMsg}`);
        setError(errorMsg);
      }
    } catch (error: any) {
      const errorMsg = `网络错误: ${error.message}`;
      console.log(`🌐 ${errorMsg}`);
      setError(errorMsg);
      console.error('Register error:', error);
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
          📝 创建新账户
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
            <strong>❌ 注册失败:</strong> {error}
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

          <div style={{ marginBottom: '20px' }}>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              color: '#333',
              fontWeight: 'bold'
            }}>
              邮箱:
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="请输入邮箱"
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
          
          <div style={{ marginBottom: '20px' }}>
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

          <div style={{ marginBottom: '30px' }}>
            <label style={{ 
              display: 'block', 
              marginBottom: '8px', 
              color: '#333',
              fontWeight: 'bold'
            }}>
              确认密码:
            </label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="请再次输入密码"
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
            disabled={isLoading || !username.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()}
            style={{
              width: '100%',
              padding: '14px',
              backgroundColor: (isLoading || !username.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) ? '#ccc' : '#52c41a',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '16px',
              fontWeight: 'bold',
              cursor: (isLoading || !username.trim() || !email.trim() || !password.trim() || !confirmPassword.trim()) ? 'not-allowed' : 'pointer',
              transition: 'background-color 0.3s'
            }}
          >
            {isLoading ? '🔄 注册中...' : '📝 注册'}
          </button>
        </form>
        
        <div style={{ textAlign: 'center', marginTop: '20px' }}>
          <span style={{ color: '#666' }}>
            已有账户？{' '}
            <Link 
              to="/login" 
              style={{ color: '#1890ff', textDecoration: 'none' }}
            >
              立即登录
            </Link>
          </span>
        </div>
      </div>
    </div>
  );
};

export default Register;