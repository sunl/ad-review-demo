# Component Usage Guide

This guide provides detailed information about using the components in the Ad Review Frontend application.

## 📋 Table of Contents

- [Layout Components](#layout-components)
- [Form Components](#form-components)
- [Upload Components](#upload-components)
- [Review Components](#review-components)
- [Feedback Components](#feedback-components)
- [Custom Hooks](#custom-hooks)

## 🏗 Layout Components

### MainLayout

The main application layout component that provides the overall structure.

```typescript
import { MainLayout } from '@/components/Layout';

const App = () => {
  return (
    <MainLayout>
      <YourPageContent />
    </MainLayout>
  );
};
```

**Props:**
```typescript
interface MainLayoutProps {
  children: React.ReactNode;
  showHeader?: boolean;
  showSidebar?: boolean;
}
```

### Header

Navigation header with user information and logout functionality.

```typescript
import { Header } from '@/components/Layout';

const CustomLayout = () => {
  return (
    <div>
      <Header 
        user={currentUser}
        onLogout={handleLogout}
        showUserMenu={true}
      />
      <main>{/* Page content */}</main>
    </div>
  );
};
```

**Props:**
```typescript
interface HeaderProps {
  user?: User | null;
  onLogout?: () => void;
  showUserMenu?: boolean;
  title?: string;
}
```

### ResponsiveLayout

Responsive container that adapts to different screen sizes.

```typescript
import { ResponsiveLayout } from '@/components/Layout';

const Dashboard = () => {
  return (
    <ResponsiveLayout>
      <ResponsiveLayout.Left>
        <ImageUploadArea />
      </ResponsiveLayout.Left>
      <ResponsiveLayout.Right>
        <ReviewResults />
      </ResponsiveLayout.Right>
    </ResponsiveLayout>
  );
};
```

**Props:**
```typescript
interface ResponsiveLayoutProps {
  children: React.ReactNode;
  gap?: number;
  minWidth?: number;
}
```

### ProtectedRoute

Route wrapper that requires authentication.

```typescript
import { ProtectedRoute } from '@/components/Layout';

const AppRouter = () => {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />
      <Route 
        path="/dashboard" 
        element={
          <ProtectedRoute>
            <Dashboard />
          </ProtectedRoute>
        } 
      />
    </Routes>
  );
};
```

**Props:**
```typescript
interface ProtectedRouteProps {
  children: React.ReactNode;
  redirectTo?: string;
  requiredRole?: string;
}
```

## 📝 Form Components

### ValidatedForm

Form wrapper with built-in validation.

```typescript
import { ValidatedForm } from '@/components/Form';

const LoginPage = () => {
  const handleSubmit = (data: LoginData) => {
    // Handle form submission
  };

  return (
    <ValidatedForm
      onSubmit={handleSubmit}
      validationSchema={loginSchema}
      initialValues={{ username: '', password: '' }}
    >
      <FormField name="username" label="Username" type="text" />
      <FormField name="password" label="Password" type="password" />
      <FormSubmitButton>Login</FormSubmitButton>
    </ValidatedForm>
  );
};
```

**Props:**
```typescript
interface ValidatedFormProps<T> {
  onSubmit: (data: T) => void | Promise<void>;
  validationSchema?: ValidationSchema<T>;
  initialValues: T;
  children: React.ReactNode;
}
```

### FormField

Individual form field with validation.

```typescript
import { FormField } from '@/components/Form';

const RegistrationForm = () => {
  return (
    <ValidatedForm onSubmit={handleSubmit}>
      <FormField 
        name="username"
        label="Username"
        type="text"
        placeholder="Enter your username"
        required
        helpText="Username must be 3-50 characters"
      />
      <FormField 
        name="email"
        label="Email"
        type="email"
        placeholder="Enter your email"
        required
      />
      <FormField 
        name="password"
        label="Password"
        type="password"
        placeholder="Enter your password"
        required
        showStrengthIndicator
      />
    </ValidatedForm>
  );
};
```

**Props:**
```typescript
interface FormFieldProps {
  name: string;
  label: string;
  type?: 'text' | 'email' | 'password' | 'number';
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  helpText?: string;
  showStrengthIndicator?: boolean; // For password fields
}
```

### FormSubmitButton

Submit button with loading state.

```typescript
import { FormSubmitButton } from '@/components/Form';

const MyForm = () => {
  return (
    <ValidatedForm onSubmit={handleSubmit}>
      {/* Form fields */}
      <FormSubmitButton 
        loading={isSubmitting}
        disabled={!isValid}
        variant="primary"
      >
        Submit
      </FormSubmitButton>
    </ValidatedForm>
  );
};
```

**Props:**
```typescript
interface FormSubmitButtonProps {
  children: React.ReactNode;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary';
  size?: 'small' | 'medium' | 'large';
}
```

## 📤 Upload Components

### UploadArea

Drag-and-drop file upload area.

```typescript
import { UploadArea } from '@/components/Upload';

const ImageUpload = () => {
  const handleUpload = (file: File) => {
    // Handle file upload
  };

  const handleProgress = (progress: number) => {
    console.log(`Upload progress: ${progress}%`);
  };

  return (
    <UploadArea
      onFileSelect={handleUpload}
      onProgress={handleProgress}
      acceptedTypes={['image/jpeg', 'image/png', 'image/gif']}
      maxSize={5 * 1024 * 1024} // 5MB
      multiple={false}
    />
  );
};
```

**Props:**
```typescript
interface UploadAreaProps {
  onFileSelect: (file: File) => void;
  onProgress?: (progress: number) => void;
  onError?: (error: string) => void;
  acceptedTypes?: string[];
  maxSize?: number;
  multiple?: boolean;
  disabled?: boolean;
}
```

### ImagePreview

Component for previewing uploaded images.

```typescript
import { ImagePreview } from '@/components/Upload';

const Dashboard = () => {
  const { imageUrl, s3Path } = useUploadStore();

  return (
    <div>
      {imageUrl && (
        <ImagePreview
          imageUrl={imageUrl}
          s3Path={s3Path}
          onRemove={handleRemoveImage}
          onRetry={handleRetryUpload}
          loading={isUploading}
          error={uploadError}
        />
      )}
    </div>
  );
};
```

**Props:**
```typescript
interface ImagePreviewProps {
  imageUrl: string;
  s3Path?: string;
  onRemove?: () => void;
  onRetry?: () => void;
  loading?: boolean;
  error?: string | null;
  alt?: string;
}
```

## 🔍 Review Components

### ReviewConfig

Configuration panel for ad review settings.

```typescript
import { ReviewConfig } from '@/components/Review';

const ReviewPanel = () => {
  const handleSubmitReview = (config: ReviewConfig) => {
    // Submit review with configuration
  };

  return (
    <ReviewConfig
      onSubmit={handleSubmitReview}
      categories={availableCategories}
      defaultStrictness="medium"
      disabled={!hasImage}
    />
  );
};
```

**Props:**
```typescript
interface ReviewConfigProps {
  onSubmit: (config: ReviewConfigData) => void;
  categories: string[];
  defaultStrictness?: 'low' | 'medium' | 'high';
  disabled?: boolean;
}

interface ReviewConfigData {
  category: string;
  strictness: 'low' | 'medium' | 'high';
}
```

### ReviewResult

Display component for review results.

```typescript
import { ReviewResult } from '@/components/Review';

const ResultsPanel = () => {
  const { currentReview, isReviewing } = useReviewStore();

  return (
    <div>
      {isReviewing && <LoadingSpinner />}
      {currentReview && (
        <ReviewResult
          result={currentReview}
          onRetry={handleRetryReview}
          showDetails={true}
        />
      )}
    </div>
  );
};
```

**Props:**
```typescript
interface ReviewResultProps {
  result: ReviewResult;
  onRetry?: () => void;
  showDetails?: boolean;
  compact?: boolean;
}

interface ReviewResult {
  review_id: string;
  status: 'APPROVED' | 'REJECTED' | 'PENDING';
  reason?: string;
  confidence_score?: number;
  reviewed_at: string;
  user_id: string;
}
```

## 💬 Feedback Components

### LoadingSpinner

Customizable loading indicator.

```typescript
import { LoadingSpinner } from '@/components/Feedback';

const MyComponent = () => {
  return (
    <div>
      {loading && (
        <LoadingSpinner 
          size="large"
          message="Processing your request..."
          overlay={true}
        />
      )}
    </div>
  );
};
```

**Props:**
```typescript
interface LoadingSpinnerProps {
  size?: 'small' | 'medium' | 'large';
  message?: string;
  overlay?: boolean;
  color?: string;
}
```

### ErrorMessage

Error display component.

```typescript
import { ErrorMessage } from '@/components/Feedback';

const MyComponent = () => {
  return (
    <div>
      {error && (
        <ErrorMessage
          message={error}
          onRetry={handleRetry}
          onDismiss={handleDismiss}
          type="error"
        />
      )}
    </div>
  );
};
```

**Props:**
```typescript
interface ErrorMessageProps {
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  type?: 'error' | 'warning' | 'info';
  showIcon?: boolean;
}
```

### SuccessMessage

Success notification component.

```typescript
import { SuccessMessage } from '@/components/Feedback';

const MyComponent = () => {
  return (
    <div>
      {success && (
        <SuccessMessage
          message="Operation completed successfully!"
          onDismiss={handleDismiss}
          autoHide={true}
          duration={3000}
        />
      )}
    </div>
  );
};
```

**Props:**
```typescript
interface SuccessMessageProps {
  message: string;
  onDismiss?: () => void;
  autoHide?: boolean;
  duration?: number;
  showIcon?: boolean;
}
```

### NotificationProvider

Global notification system.

```typescript
import { NotificationProvider, useNotification } from '@/components/Feedback';

// Wrap your app
const App = () => {
  return (
    <NotificationProvider>
      <YourAppContent />
    </NotificationProvider>
  );
};

// Use in components
const MyComponent = () => {
  const { showNotification } = useNotification();

  const handleSuccess = () => {
    showNotification({
      type: 'success',
      message: 'Operation completed!',
      duration: 3000
    });
  };

  const handleError = () => {
    showNotification({
      type: 'error',
      message: 'Something went wrong',
      action: {
        label: 'Retry',
        onClick: handleRetry
      }
    });
  };

  return (
    <div>
      <button onClick={handleSuccess}>Success</button>
      <button onClick={handleError}>Error</button>
    </div>
  );
};
```

### GlobalErrorBoundary

Error boundary for catching React errors.

```typescript
import { GlobalErrorBoundary } from '@/components/Feedback';

const App = () => {
  return (
    <GlobalErrorBoundary
      fallback={<ErrorFallback />}
      onError={handleError}
    >
      <YourAppContent />
    </GlobalErrorBoundary>
  );
};
```

**Props:**
```typescript
interface GlobalErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ComponentType<ErrorFallbackProps>;
  onError?: (error: Error, errorInfo: ErrorInfo) => void;
}
```

## 🎣 Custom Hooks

### useAuth

Authentication hook for managing user state.

```typescript
import { useAuth } from '@/hooks/useAuth';

const MyComponent = () => {
  const { 
    user, 
    isAuthenticated, 
    login, 
    logout, 
    register,
    isLoading,
    error 
  } = useAuth();

  const handleLogin = async (credentials: LoginData) => {
    try {
      await login(credentials);
      // Redirect or show success
    } catch (error) {
      // Handle error
    }
  };

  return (
    <div>
      {isAuthenticated ? (
        <div>Welcome, {user?.username}!</div>
      ) : (
        <LoginForm onSubmit={handleLogin} />
      )}
    </div>
  );
};
```

### useUpload

File upload hook with progress tracking.

```typescript
import { useUpload } from '@/hooks/useUpload';

const UploadComponent = () => {
  const {
    uploadFile,
    progress,
    isUploading,
    error,
    uploadedFile,
    clearUpload
  } = useUpload();

  const handleFileSelect = async (file: File) => {
    try {
      const result = await uploadFile(file);
      console.log('Upload successful:', result);
    } catch (error) {
      console.error('Upload failed:', error);
    }
  };

  return (
    <div>
      <UploadArea onFileSelect={handleFileSelect} />
      {isUploading && (
        <div>
          <progress value={progress} max={100} />
          <span>{progress}%</span>
        </div>
      )}
      {error && <ErrorMessage message={error} />}
      {uploadedFile && (
        <ImagePreview 
          imageUrl={uploadedFile.url}
          onRemove={clearUpload}
        />
      )}
    </div>
  );
};
```

### useReview

Ad review hook for managing review state.

```typescript
import { useReview } from '@/hooks/useReview';

const ReviewComponent = () => {
  const {
    submitReview,
    currentReview,
    reviewHistory,
    isReviewing,
    error,
    clearCurrentReview
  } = useReview();

  const handleSubmitReview = async (config: ReviewConfigData) => {
    try {
      await submitReview({
        ad_content: {
          image: uploadedImagePath,
          category: config.category,
          strictness: config.strictness
        }
      });
    } catch (error) {
      console.error('Review failed:', error);
    }
  };

  return (
    <div>
      <ReviewConfig onSubmit={handleSubmitReview} />
      {isReviewing && <LoadingSpinner message="Reviewing..." />}
      {currentReview && (
        <ReviewResult 
          result={currentReview}
          onRetry={() => handleSubmitReview(lastConfig)}
        />
      )}
    </div>
  );
};
```

### useErrorHandler

Global error handling hook.

```typescript
import { useErrorHandler } from '@/hooks/useErrorHandler';

const MyComponent = () => {
  const { handleError, clearError } = useErrorHandler();

  const riskyOperation = async () => {
    try {
      await someApiCall();
    } catch (error) {
      handleError(error, {
        context: 'MyComponent.riskyOperation',
        showNotification: true,
        logToService: true
      });
    }
  };

  return (
    <div>
      <button onClick={riskyOperation}>
        Perform Risky Operation
      </button>
    </div>
  );
};
```

## 🎨 Styling and Theming

### CSS Custom Properties

The application uses CSS custom properties for consistent theming:

```css
:root {
  /* Colors */
  --color-primary: #1890ff;
  --color-success: #52c41a;
  --color-warning: #faad14;
  --color-error: #ff4d4f;
  
  /* Spacing */
  --spacing-xs: 4px;
  --spacing-sm: 8px;
  --spacing-md: 16px;
  --spacing-lg: 24px;
  --spacing-xl: 32px;
  
  /* Typography */
  --font-size-sm: 12px;
  --font-size-md: 14px;
  --font-size-lg: 16px;
  --font-size-xl: 18px;
  
  /* Borders */
  --border-radius: 6px;
  --border-width: 1px;
  --border-color: #d9d9d9;
}
```

### Component Styling

```typescript
// Using CSS modules
import styles from './MyComponent.module.css';

const MyComponent = () => {
  return (
    <div className={styles.container}>
      <h1 className={styles.title}>Title</h1>
      <p className={styles.description}>Description</p>
    </div>
  );
};
```

```css
/* MyComponent.module.css */
.container {
  padding: var(--spacing-md);
  border-radius: var(--border-radius);
  border: var(--border-width) solid var(--border-color);
}

.title {
  font-size: var(--font-size-xl);
  color: var(--color-primary);
  margin-bottom: var(--spacing-sm);
}

.description {
  font-size: var(--font-size-md);
  color: var(--color-text-secondary);
}
```

## 📱 Responsive Design

### Breakpoints

```css
/* Mobile first approach */
.component {
  /* Mobile styles */
}

@media (min-width: 768px) {
  .component {
    /* Tablet styles */
  }
}

@media (min-width: 1024px) {
  .component {
    /* Desktop styles */
  }
}
```

### Responsive Hook

```typescript
import { useResponsive } from '@/hooks/useResponsive';

const ResponsiveComponent = () => {
  const { isMobile, isTablet, isDesktop } = useResponsive();

  return (
    <div>
      {isMobile && <MobileLayout />}
      {isTablet && <TabletLayout />}
      {isDesktop && <DesktopLayout />}
    </div>
  );
};
```

This component usage guide should help you effectively use and customize the components in the Ad Review Frontend application. For more specific examples or advanced usage patterns, refer to the component source code and tests.