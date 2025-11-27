# API Integration Guide

This document provides detailed information about integrating with the Ad Review Backend API.

## Base Configuration

The frontend communicates with the backend API through the following base configuration:

```typescript
// Base API URL from environment
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

// API timeout configuration
const API_TIMEOUT = parseInt(import.meta.env.VITE_API_TIMEOUT || '30000');
```

## Authentication Endpoints

### User Registration

**Endpoint**: `POST /api/v1/auth/register`

**Request Body**:
```json
{
  "username": "string",
  "email": "string",
  "password": "string"
}
```

**Response**:
```json
{
  "user_id": "string",
  "username": "string",
  "email": "string",
  "created_at": "2024-01-01T00:00:00Z"
}
```

**Frontend Implementation**:
```typescript
import { authService } from '@/services/authService';

const registerUser = async (userData: RegisterData) => {
  try {
    const response = await authService.register(userData);
    // Handle successful registration
    console.log('User registered:', response);
  } catch (error) {
    // Handle registration error
    console.error('Registration failed:', error);
  }
};
```

### User Login

**Endpoint**: `POST /api/v1/auth/login`

**Request Body**:
```json
{
  "username": "string",
  "password": "string"
}
```

**Response**:
```json
{
  "access_token": "string",
  "refresh_token": "string",
  "token_type": "bearer",
  "expires_in": 3600
}
```

**Frontend Implementation**:
```typescript
import { useAuthStore } from '@/stores/authStore';

const LoginComponent = () => {
  const { login, isLoading, error } = useAuthStore();

  const handleLogin = async (credentials: LoginData) => {
    await login(credentials);
    // Redirect on success is handled by the store
  };

  return (
    // Login form JSX
  );
};
```

### Token Refresh

**Endpoint**: `POST /api/v1/auth/refresh`

**Request Body**:
```json
{
  "refresh_token": "string"
}
```

**Response**:
```json
{
  "access_token": "string",
  "refresh_token": "string",
  "token_type": "bearer",
  "expires_in": 3600
}
```

**Automatic Handling**:
The frontend automatically handles token refresh through Axios interceptors:

```typescript
// Automatic token refresh on 401 responses
httpClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      try {
        await authService.refreshToken();
        // Retry original request
        return httpClient.request(error.config);
      } catch (refreshError) {
        // Redirect to login
        authStore.getState().logout();
      }
    }
    return Promise.reject(error);
  }
);
```

### User Logout

**Endpoint**: `POST /api/v1/auth/logout`

**Headers**: `Authorization: Bearer <access_token>`

**Response**: `204 No Content`

**Frontend Implementation**:
```typescript
import { useAuthStore } from '@/stores/authStore';

const LogoutButton = () => {
  const { logout } = useAuthStore();

  const handleLogout = async () => {
    await logout();
    // Redirect to login page is handled automatically
  };

  return <Button onClick={handleLogout}>Logout</Button>;
};
```

## Ad Review Endpoints

### Submit Ad Review

**Endpoint**: `POST /api/v1/ads/review`

**Headers**: `Authorization: Bearer <access_token>`

**Request Body**:
```json
{
  "ad_content": {
    "image": "s3://bucket-name/path/to/image.jpg",
    "category": "电饭煲",
    "strictness": "medium"
  }
}
```

**Response**:
```json
{
  "review_id": "string",
  "status": "APPROVED|REJECTED|PENDING",
  "reason": "string",
  "confidence_score": 0.95,
  "reviewed_at": "2024-01-01T00:00:00Z",
  "user_id": "string"
}
```

**Frontend Implementation**:
```typescript
import { useReviewStore } from '@/stores/reviewStore';

const ReviewComponent = () => {
  const { submitReview, isReviewing, currentReview, error } = useReviewStore();

  const handleSubmitReview = async (reviewData: AdReviewRequest) => {
    await submitReview(reviewData);
    // Review result will be available in currentReview
  };

  return (
    <div>
      {isReviewing && <LoadingSpinner />}
      {currentReview && <ReviewResult result={currentReview} />}
      {error && <ErrorMessage message={error} />}
    </div>
  );
};
```

## Error Handling

### Error Response Format

All API errors follow a consistent format:

```json
{
  "detail": "Error message",
  "error_code": "SPECIFIC_ERROR_CODE",
  "timestamp": "2024-01-01T00:00:00Z"
}
```

### Common Error Codes

| Error Code | HTTP Status | Description | Frontend Action |
|------------|-------------|-------------|-----------------|
| `INVALID_CREDENTIALS` | 401 | Invalid username/password | Show login error |
| `TOKEN_EXPIRED` | 401 | Access token expired | Refresh token automatically |
| `USER_NOT_FOUND` | 404 | User does not exist | Show registration prompt |
| `VALIDATION_ERROR` | 422 | Request validation failed | Show field errors |
| `RATE_LIMIT_EXCEEDED` | 429 | Too many requests | Show retry message |
| `INTERNAL_ERROR` | 500 | Server error | Show generic error |

### Frontend Error Handling

```typescript
// Global error handler
export const handleApiError = (error: AxiosError): AppError => {
  const response = error.response;
  
  if (!response) {
    return {
      type: ErrorType.NETWORK_ERROR,
      message: 'Network connection failed',
      details: error.message
    };
  }

  switch (response.status) {
    case 401:
      return {
        type: ErrorType.AUTHENTICATION_ERROR,
        message: 'Authentication failed',
        details: response.data
      };
    case 422:
      return {
        type: ErrorType.VALIDATION_ERROR,
        message: 'Validation failed',
        details: response.data
      };
    default:
      return {
        type: ErrorType.API_ERROR,
        message: response.data?.detail || 'API request failed',
        details: response.data
      };
  }
};
```

## Request/Response Interceptors

### Request Interceptor

```typescript
// Add authentication token to requests
httpClient.interceptors.request.use(
  (config) => {
    const token = authStore.getState().tokens?.access_token;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);
```

### Response Interceptor

```typescript
// Handle common response scenarios
httpClient.interceptors.response.use(
  (response) => {
    // Log successful requests in debug mode
    if (import.meta.env.VITE_DEBUG_MODE === 'true') {
      console.log('API Response:', response);
    }
    return response;
  },
  async (error) => {
    // Handle token refresh
    if (error.response?.status === 401) {
      const originalRequest = error.config;
      if (!originalRequest._retry) {
        originalRequest._retry = true;
        try {
          await authService.refreshToken();
          return httpClient.request(originalRequest);
        } catch (refreshError) {
          authStore.getState().logout();
          return Promise.reject(refreshError);
        }
      }
    }
    
    // Transform error for consistent handling
    const appError = handleApiError(error);
    return Promise.reject(appError);
  }
);
```

## Rate Limiting

The API implements rate limiting to prevent abuse:

- **Authentication endpoints**: 5 requests per minute per IP
- **Review endpoints**: 10 requests per minute per user
- **General endpoints**: 100 requests per minute per IP

### Frontend Rate Limit Handling

```typescript
// Retry logic with exponential backoff
const retryRequest = async (
  requestFn: () => Promise<any>,
  maxRetries: number = 3
): Promise<any> => {
  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      return await requestFn();
    } catch (error) {
      if (error.response?.status === 429 && attempt < maxRetries) {
        const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
        await new Promise(resolve => setTimeout(resolve, delay));
        continue;
      }
      throw error;
    }
  }
};
```

## Testing API Integration

### Mock Service for Testing

```typescript
// Mock auth service for testing
export const mockAuthService = {
  register: jest.fn().mockResolvedValue({
    user_id: 'test-user-id',
    username: 'testuser',
    email: 'test@example.com'
  }),
  
  login: jest.fn().mockResolvedValue({
    access_token: 'mock-access-token',
    refresh_token: 'mock-refresh-token',
    token_type: 'bearer',
    expires_in: 3600
  }),
  
  logout: jest.fn().mockResolvedValue(undefined),
  
  refreshToken: jest.fn().mockResolvedValue({
    access_token: 'new-mock-access-token',
    refresh_token: 'new-mock-refresh-token',
    token_type: 'bearer',
    expires_in: 3600
  })
};
```

### Integration Test Example

```typescript
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { LoginPage } from '@/pages/Login';
import { authService } from '@/services/authService';

// Mock the auth service
jest.mock('@/services/authService');
const mockAuthService = authService as jest.Mocked<typeof authService>;

describe('Login Integration', () => {
  it('should login user successfully', async () => {
    mockAuthService.login.mockResolvedValue({
      access_token: 'test-token',
      refresh_token: 'test-refresh',
      token_type: 'bearer',
      expires_in: 3600
    });

    render(<LoginPage />);
    
    fireEvent.change(screen.getByLabelText(/username/i), {
      target: { value: 'testuser' }
    });
    fireEvent.change(screen.getByLabelText(/password/i), {
      target: { value: 'password123' }
    });
    
    fireEvent.click(screen.getByRole('button', { name: /login/i }));
    
    await waitFor(() => {
      expect(mockAuthService.login).toHaveBeenCalledWith({
        username: 'testuser',
        password: 'password123'
      });
    });
  });
});
```

## Environment-Specific Configuration

### Development
```env
VITE_API_BASE_URL=http://localhost:8000
VITE_API_TIMEOUT=30000
VITE_DEBUG_MODE=true
```

### Staging
```env
VITE_API_BASE_URL=https://staging-api.adreview.com
VITE_API_TIMEOUT=30000
VITE_DEBUG_MODE=false
```

### Production
```env
VITE_API_BASE_URL=https://api.adreview.com
VITE_API_TIMEOUT=30000
VITE_DEBUG_MODE=false
```

## Troubleshooting

### Common Issues

1. **CORS Errors**
   - Ensure backend CORS configuration includes frontend domain
   - Check that preflight requests are handled correctly

2. **Token Refresh Loops**
   - Verify refresh token endpoint is working
   - Check that refresh token is not expired
   - Ensure proper error handling in refresh logic

3. **Request Timeouts**
   - Increase `VITE_API_TIMEOUT` if needed
   - Check network connectivity
   - Verify backend response times

4. **Authentication Failures**
   - Verify credentials are correct
   - Check token storage and retrieval
   - Ensure proper header formatting

### Debug Tools

Enable debug mode to see detailed API logs:

```typescript
// In development, log all API requests
if (import.meta.env.VITE_DEBUG_MODE === 'true') {
  httpClient.interceptors.request.use(request => {
    console.log('Starting Request:', request);
    return request;
  });
  
  httpClient.interceptors.response.use(
    response => {
      console.log('Response:', response);
      return response;
    },
    error => {
      console.error('Response Error:', error);
      return Promise.reject(error);
    }
  );
}
```

## Security Considerations

1. **Token Storage**: Tokens are stored in memory and localStorage with appropriate security measures
2. **HTTPS Only**: All production API calls must use HTTPS
3. **Token Expiration**: Implement proper token expiration handling
4. **Request Validation**: Validate all user inputs before sending to API
5. **Error Information**: Don't expose sensitive information in error messages

For more detailed API documentation, refer to the backend OpenAPI specification at `/docs` endpoint.