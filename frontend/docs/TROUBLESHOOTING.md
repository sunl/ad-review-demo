# Troubleshooting Guide

This guide helps you diagnose and resolve common issues with the Ad Review Frontend application.

## 🚨 Common Issues

### Build and Development Issues

#### 1. Build Failures

**Symptoms:**
- `npm run build` fails with TypeScript errors
- Vite build process crashes
- Missing dependencies errors

**Solutions:**

```bash
# Clear cache and reinstall dependencies
rm -rf node_modules package-lock.json
npm install

# Clear Vite cache
rm -rf node_modules/.vite

# Check Node.js version
node --version  # Should be 18.0.0 or higher

# Update dependencies
npm update

# Check for TypeScript errors
npm run lint
```

**Common TypeScript Errors:**
```typescript
// Error: Cannot find module '@/components/...'
// Solution: Check vite.config.ts alias configuration
resolve: {
  alias: {
    '@': path.resolve(__dirname, './src'),
  },
}

// Error: Type 'unknown' is not assignable to type 'string'
// Solution: Add proper type assertions
const value = data as string;
// or
const value = data?.toString() ?? '';
```

#### 2. Development Server Issues

**Symptoms:**
- `npm run dev` fails to start
- Port already in use errors
- Hot reload not working

**Solutions:**

```bash
# Check if port 3000 is in use
lsof -ti:3000
kill -9 $(lsof -ti:3000)

# Use different port
npm run dev -- --port 3001

# Clear browser cache and cookies
# Disable browser extensions
# Try incognito/private mode
```

**Vite Configuration Issues:**
```typescript
// vite.config.ts
export default defineConfig({
  server: {
    port: 3000,
    host: true, // Allow external connections
    hmr: {
      port: 24678, // Use different port for HMR
    },
  },
});
```

### Authentication Issues

#### 1. Login Failures

**Symptoms:**
- "Invalid credentials" error with correct credentials
- Login request hangs or times out
- Token not being stored

**Diagnostic Steps:**

```bash
# Check if backend is running
curl http://localhost:8000/health

# Test login endpoint directly
curl -X POST http://localhost:8000/api/v1/auth/login \
  -H "Content-Type: application/json" \
  -d '{"username":"testuser","password":"testpass"}'
```

**Common Causes and Solutions:**

1. **Backend not running:**
   ```bash
   # Start the backend server
   cd ../ad-review-backend
   npm run dev
   ```

2. **CORS issues:**
   ```typescript
   // Check browser console for CORS errors
   // Verify backend CORS configuration includes frontend URL
   ```

3. **Environment variables:**
   ```bash
   # Check .env file
   cat .env
   # Ensure VITE_API_BASE_URL is correct
   ```

4. **Network connectivity:**
   ```bash
   # Test network connection
   ping localhost
   telnet localhost 8000
   ```

#### 2. Token Refresh Issues

**Symptoms:**
- Automatic logout after short time
- "Token expired" errors
- Infinite refresh loops

**Debug Token Refresh:**

```typescript
// Add debug logging to auth store
const useAuthStore = create<AuthState>((set, get) => ({
  // ... other state
  refreshToken: async () => {
    console.log('Attempting token refresh...');
    try {
      const tokens = get().tokens;
      if (!tokens?.refresh_token) {
        console.error('No refresh token available');
        throw new Error('No refresh token');
      }
      
      const response = await authService.refreshToken();
      console.log('Token refresh successful:', response);
      set({ tokens: response, error: null });
    } catch (error) {
      console.error('Token refresh failed:', error);
      set({ tokens: null, user: null, error: 'Session expired' });
    }
  },
}));
```

**Solutions:**

1. **Check token expiration:**
   ```typescript
   // Verify token expiration logic
   const isTokenExpired = (token: string): boolean => {
     try {
       const payload = JSON.parse(atob(token.split('.')[1]));
       return payload.exp * 1000 < Date.now();
     } catch {
       return true;
     }
   };
   ```

2. **Fix refresh loop:**
   ```typescript
   // Ensure proper retry logic
   let isRefreshing = false;
   
   httpClient.interceptors.response.use(
     (response) => response,
     async (error) => {
       if (error.response?.status === 401 && !isRefreshing) {
         isRefreshing = true;
         try {
           await authService.refreshToken();
           isRefreshing = false;
           return httpClient.request(error.config);
         } catch (refreshError) {
           isRefreshing = false;
           authStore.getState().logout();
         }
       }
       return Promise.reject(error);
     }
   );
   ```

### AWS S3 Upload Issues

#### 1. Upload Failures

**Symptoms:**
- "Access Denied" errors
- Upload progress stuck at 0%
- CORS errors during upload

**Diagnostic Steps:**

```bash
# Test AWS credentials
aws s3 ls s3://your-bucket-name --profile your-profile

# Check S3 bucket policy
aws s3api get-bucket-policy --bucket your-bucket-name

# Verify CORS configuration
aws s3api get-bucket-cors --bucket your-bucket-name
```

**S3 CORS Configuration:**
```json
{
  "CORSRules": [
    {
      "AllowedHeaders": ["*"],
      "AllowedMethods": ["GET", "PUT", "POST", "DELETE"],
      "AllowedOrigins": ["http://localhost:3000", "https://yourdomain.com"],
      "ExposeHeaders": ["ETag"],
      "MaxAgeSeconds": 3000
    }
  ]
}
```

**IAM Policy for S3 Access:**
```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "s3:PutObject",
        "s3:GetObject",
        "s3:DeleteObject"
      ],
      "Resource": "arn:aws:s3:::your-bucket-name/*"
    }
  ]
}
```

#### 2. CloudFront Issues

**Symptoms:**
- Images not loading from CloudFront
- 403 Forbidden errors
- Slow image loading

**Solutions:**

1. **Check Origin Access Identity:**
   ```bash
   # Verify OAI is configured correctly
   aws cloudfront get-origin-access-identity --id YOUR_OAI_ID
   ```

2. **Update S3 bucket policy:**
   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Principal": {
           "AWS": "arn:aws:iam::cloudfront:user/CloudFront Origin Access Identity YOUR_OAI_ID"
         },
         "Action": "s3:GetObject",
         "Resource": "arn:aws:s3:::your-bucket-name/*"
       }
     ]
   }
   ```

3. **Debug CloudFront URLs:**
   ```typescript
   // Add logging to S3 service
   export const generateCloudFrontUrl = (s3Path: string): string => {
     const domain = import.meta.env.VITE_AWS_CLOUDFRONT_DOMAIN;
     const path = s3Path.replace('s3://your-bucket-name/', '');
     const url = `https://${domain}/${path}`;
     console.log('Generated CloudFront URL:', url);
     return url;
   };
   ```

### Performance Issues

#### 1. Slow Loading

**Symptoms:**
- Long initial page load times
- Slow navigation between pages
- Large bundle sizes

**Diagnostic Tools:**

```bash
# Analyze bundle size
npm run build:analyze

# Run Lighthouse audit
npm run perf:test

# Check bundle composition
npm run build:stats
```

**Solutions:**

1. **Optimize imports:**
   ```typescript
   // Bad: imports entire library
   import * as antd from 'antd';
   
   // Good: import only what you need
   import { Button, Form } from 'antd';
   
   // Better: use tree shaking
   import Button from 'antd/es/button';
   ```

2. **Implement code splitting:**
   ```typescript
   // Lazy load pages
   const Dashboard = lazy(() => import('@/pages/Dashboard'));
   const Login = lazy(() => import('@/pages/Login'));
   
   // Wrap with Suspense
   <Suspense fallback={<LoadingSpinner />}>
     <Routes>
       <Route path="/dashboard" element={<Dashboard />} />
       <Route path="/login" element={<Login />} />
     </Routes>
   </Suspense>
   ```

3. **Optimize images:**
   ```typescript
   // Add image optimization
   const optimizeImage = (file: File): Promise<File> => {
     return new Promise((resolve) => {
       const canvas = document.createElement('canvas');
       const ctx = canvas.getContext('2d')!;
       const img = new Image();
       
       img.onload = () => {
         // Resize if too large
         const maxWidth = 1920;
         const maxHeight = 1080;
         
         let { width, height } = img;
         if (width > maxWidth || height > maxHeight) {
           const ratio = Math.min(maxWidth / width, maxHeight / height);
           width *= ratio;
           height *= ratio;
         }
         
         canvas.width = width;
         canvas.height = height;
         ctx.drawImage(img, 0, 0, width, height);
         
         canvas.toBlob((blob) => {
           resolve(new File([blob!], file.name, { type: 'image/jpeg' }));
         }, 'image/jpeg', 0.8);
       };
       
       img.src = URL.createObjectURL(file);
     });
   };
   ```

#### 2. Memory Leaks

**Symptoms:**
- Browser tab becomes unresponsive
- Increasing memory usage over time
- Performance degradation

**Debug Memory Leaks:**

```typescript
// Add cleanup to useEffect hooks
useEffect(() => {
  const subscription = someObservable.subscribe();
  
  return () => {
    subscription.unsubscribe(); // Cleanup
  };
}, []);

// Cleanup event listeners
useEffect(() => {
  const handleResize = () => {
    // Handle resize
  };
  
  window.addEventListener('resize', handleResize);
  
  return () => {
    window.removeEventListener('resize', handleResize);
  };
}, []);

// Cancel pending requests
useEffect(() => {
  const controller = new AbortController();
  
  fetch('/api/data', { signal: controller.signal })
    .then(response => response.json())
    .then(data => setData(data));
  
  return () => {
    controller.abort(); // Cancel request
  };
}, []);
```

### Testing Issues

#### 1. Test Failures

**Symptoms:**
- Tests fail in CI but pass locally
- Mock functions not working
- Async test timeouts

**Common Solutions:**

```typescript
// Fix async test issues
test('should load data', async () => {
  render(<Component />);
  
  // Wait for async operations
  await waitFor(() => {
    expect(screen.getByText('Data loaded')).toBeInTheDocument();
  });
});

// Mock external dependencies
jest.mock('@/services/authService', () => ({
  login: jest.fn().mockResolvedValue({ token: 'mock-token' }),
  logout: jest.fn().mockResolvedValue(undefined),
}));

// Clean up after tests
afterEach(() => {
  jest.clearAllMocks();
  cleanup();
});
```

#### 2. Coverage Issues

**Symptoms:**
- Low test coverage
- Uncovered branches
- Missing test files

**Improve Coverage:**

```bash
# Generate detailed coverage report
npm run test:coverage

# View coverage report
open coverage/index.html

# Run coverage for specific files
npm run test -- --coverage src/components/Login.tsx
```

## 🔧 Debug Tools and Techniques

### Browser Developer Tools

1. **Network Tab:**
   - Check API request/response
   - Verify request headers
   - Monitor upload progress

2. **Console:**
   - Enable debug mode: `localStorage.setItem('debug', 'true')`
   - Check for JavaScript errors
   - Monitor state changes

3. **Application Tab:**
   - Inspect localStorage/sessionStorage
   - Check service worker status
   - Monitor cache usage

### React Developer Tools

```typescript
// Add display names for debugging
const LoginForm = () => {
  // Component logic
};
LoginForm.displayName = 'LoginForm';

// Use React DevTools Profiler
import { Profiler } from 'react';

const onRenderCallback = (id, phase, actualDuration) => {
  console.log('Render:', { id, phase, actualDuration });
};

<Profiler id="App" onRender={onRenderCallback}>
  <App />
</Profiler>
```

### Custom Debug Utilities

```typescript
// Debug logger
export const debugLog = (message: string, data?: any) => {
  if (import.meta.env.VITE_DEBUG_MODE === 'true') {
    console.log(`[DEBUG] ${message}`, data);
  }
};

// Performance monitor
export const measurePerformance = (name: string, fn: () => void) => {
  const start = performance.now();
  fn();
  const end = performance.now();
  debugLog(`Performance: ${name}`, `${end - start}ms`);
};

// State debugger
export const debugState = (storeName: string, state: any) => {
  if (import.meta.env.VITE_DEBUG_MODE === 'true') {
    console.group(`[STATE] ${storeName}`);
    console.log(state);
    console.groupEnd();
  }
};
```

## 🆘 Getting Help

### Before Asking for Help

1. **Check this troubleshooting guide**
2. **Search existing GitHub issues**
3. **Review the API integration documentation**
4. **Check browser console for errors**
5. **Verify environment configuration**

### Creating a Bug Report

Include the following information:

```markdown
## Bug Report

### Environment
- Node.js version: 
- npm version: 
- Browser: 
- Operating System: 

### Steps to Reproduce
1. 
2. 
3. 

### Expected Behavior


### Actual Behavior


### Error Messages
```
Console errors:
Network errors:
```

### Additional Context
- Screenshots
- Network request details
- Environment variables (without sensitive data)
```

### Getting Support

1. **GitHub Issues**: [Create an issue](https://github.com/your-org/ad-review-frontend/issues)
2. **Documentation**: Check the [API Integration Guide](./API_INTEGRATION.md)
3. **Contributing**: See the [Contributing Guide](./CONTRIBUTING.md)

## 🔄 Recovery Procedures

### Reset Application State

```typescript
// Clear all stored data
const resetApplication = () => {
  localStorage.clear();
  sessionStorage.clear();
  
  // Clear Zustand stores
  useAuthStore.getState().logout();
  useUploadStore.getState().clearUpload();
  useReviewStore.getState().clearCurrentReview();
  
  // Reload page
  window.location.reload();
};
```

### Emergency Rollback

```bash
# Rollback to previous version
git log --oneline -10  # Find previous commit
git checkout <previous-commit-hash>
npm install
npm run build
npm run deploy:prod
```

### Database Recovery

If user data is lost:

1. Check backend logs for data recovery
2. Restore from backup if available
3. Contact system administrator

Remember: Always backup important data before making changes!