# Contributing Guide

Thank you for your interest in contributing to the Ad Review Frontend! This guide will help you get started with contributing to the project.

## 🤝 Code of Conduct

By participating in this project, you agree to abide by our Code of Conduct:

- Be respectful and inclusive
- Welcome newcomers and help them learn
- Focus on constructive feedback
- Respect different viewpoints and experiences
- Show empathy towards other community members

## 🚀 Getting Started

### Prerequisites

- Node.js 18.0.0 or higher
- npm 8.0.0 or higher
- Git
- A GitHub account

### Development Setup

1. **Fork the repository**
   ```bash
   # Click the "Fork" button on GitHub, then clone your fork
   git clone https://github.com/YOUR_USERNAME/ad-review-frontend.git
   cd ad-review-frontend
   ```

2. **Add upstream remote**
   ```bash
   git remote add upstream https://github.com/original-org/ad-review-frontend.git
   ```

3. **Install dependencies**
   ```bash
   npm install
   ```

4. **Set up environment**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

5. **Start development server**
   ```bash
   npm run dev
   ```

6. **Run tests**
   ```bash
   npm run test
   ```

## 📋 Development Workflow

### Branch Naming Convention

Use descriptive branch names with prefixes:

- `feature/` - New features
- `bugfix/` - Bug fixes
- `hotfix/` - Critical fixes
- `docs/` - Documentation updates
- `refactor/` - Code refactoring
- `test/` - Test improvements

Examples:
```bash
git checkout -b feature/user-profile-page
git checkout -b bugfix/login-validation-error
git checkout -b docs/api-integration-guide
```

### Commit Message Format

Follow the [Conventional Commits](https://www.conventionalcommits.org/) specification:

```
<type>[optional scope]: <description>

[optional body]

[optional footer(s)]
```

**Types:**
- `feat`: New feature
- `fix`: Bug fix
- `docs`: Documentation changes
- `style`: Code style changes (formatting, etc.)
- `refactor`: Code refactoring
- `test`: Adding or updating tests
- `chore`: Maintenance tasks

**Examples:**
```bash
git commit -m "feat(auth): add password reset functionality"
git commit -m "fix(upload): resolve S3 upload progress issue"
git commit -m "docs: update API integration guide"
git commit -m "test(components): add tests for LoginForm component"
```

### Pull Request Process

1. **Keep your fork updated**
   ```bash
   git fetch upstream
   git checkout main
   git merge upstream/main
   ```

2. **Create a feature branch**
   ```bash
   git checkout -b feature/your-feature-name
   ```

3. **Make your changes**
   - Write clean, readable code
   - Follow existing code style
   - Add tests for new functionality
   - Update documentation as needed

4. **Test your changes**
   ```bash
   npm run test
   npm run lint
   npm run format:check
   npm run build
   ```

5. **Commit your changes**
   ```bash
   git add .
   git commit -m "feat: add your feature description"
   ```

6. **Push to your fork**
   ```bash
   git push origin feature/your-feature-name
   ```

7. **Create a Pull Request**
   - Go to GitHub and create a PR from your branch
   - Fill out the PR template completely
   - Link any related issues

## 📝 Code Standards

### TypeScript Guidelines

1. **Use strict TypeScript**
   ```typescript
   // Good: Explicit types
   interface User {
     id: string;
     username: string;
     email: string;
   }
   
   const createUser = (userData: Omit<User, 'id'>): User => {
     return {
       id: generateId(),
       ...userData
     };
   };
   
   // Avoid: any types
   const processData = (data: any) => { // ❌
     return data.someProperty;
   };
   ```

2. **Use proper naming conventions**
   ```typescript
   // Components: PascalCase
   const UserProfile = () => { };
   
   // Functions and variables: camelCase
   const getUserData = () => { };
   const isLoggedIn = true;
   
   // Constants: UPPER_SNAKE_CASE
   const API_BASE_URL = 'https://api.example.com';
   
   // Types and interfaces: PascalCase
   interface ApiResponse<T> {
     data: T;
     status: number;
   }
   ```

3. **Use utility types**
   ```typescript
   // Good: Use utility types
   type CreateUserRequest = Omit<User, 'id' | 'createdAt'>;
   type UserUpdate = Partial<Pick<User, 'username' | 'email'>>;
   
   // Good: Generic types
   interface ApiResponse<T> {
     data: T;
     message: string;
     success: boolean;
   }
   ```

### React Guidelines

1. **Use functional components with hooks**
   ```typescript
   // Good: Functional component
   const UserProfile: React.FC<UserProfileProps> = ({ userId }) => {
     const [user, setUser] = useState<User | null>(null);
     const [loading, setLoading] = useState(true);
     
     useEffect(() => {
       fetchUser(userId).then(setUser).finally(() => setLoading(false));
     }, [userId]);
     
     if (loading) return <LoadingSpinner />;
     if (!user) return <ErrorMessage message="User not found" />;
     
     return <div>{user.username}</div>;
   };
   ```

2. **Use custom hooks for logic reuse**
   ```typescript
   // Custom hook
   const useUser = (userId: string) => {
     const [user, setUser] = useState<User | null>(null);
     const [loading, setLoading] = useState(true);
     const [error, setError] = useState<string | null>(null);
     
     useEffect(() => {
       fetchUser(userId)
         .then(setUser)
         .catch(err => setError(err.message))
         .finally(() => setLoading(false));
     }, [userId]);
     
     return { user, loading, error };
   };
   
   // Usage in component
   const UserProfile = ({ userId }: { userId: string }) => {
     const { user, loading, error } = useUser(userId);
     
     // Component logic
   };
   ```

3. **Proper prop types and default values**
   ```typescript
   interface ButtonProps {
     children: React.ReactNode;
     variant?: 'primary' | 'secondary';
     size?: 'small' | 'medium' | 'large';
     disabled?: boolean;
     onClick?: () => void;
   }
   
   const Button: React.FC<ButtonProps> = ({
     children,
     variant = 'primary',
     size = 'medium',
     disabled = false,
     onClick
   }) => {
     return (
       <button
         className={`btn btn-${variant} btn-${size}`}
         disabled={disabled}
         onClick={onClick}
       >
         {children}
       </button>
     );
   };
   ```

### Testing Guidelines

1. **Write comprehensive tests**
   ```typescript
   // Component test
   describe('LoginForm', () => {
     it('should render login form', () => {
       render(<LoginForm />);
       expect(screen.getByLabelText(/username/i)).toBeInTheDocument();
       expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
       expect(screen.getByRole('button', { name: /login/i })).toBeInTheDocument();
     });
     
     it('should handle form submission', async () => {
       const mockLogin = jest.fn();
       render(<LoginForm onLogin={mockLogin} />);
       
       fireEvent.change(screen.getByLabelText(/username/i), {
         target: { value: 'testuser' }
       });
       fireEvent.change(screen.getByLabelText(/password/i), {
         target: { value: 'password123' }
       });
       
       fireEvent.click(screen.getByRole('button', { name: /login/i }));
       
       await waitFor(() => {
         expect(mockLogin).toHaveBeenCalledWith({
           username: 'testuser',
           password: 'password123'
         });
       });
     });
   });
   ```

2. **Mock external dependencies**
   ```typescript
   // Mock API service
   jest.mock('@/services/authService', () => ({
     login: jest.fn(),
     logout: jest.fn(),
     register: jest.fn()
   }));
   
   // Mock Zustand store
   jest.mock('@/stores/authStore', () => ({
     useAuthStore: jest.fn()
   }));
   ```

3. **Test error scenarios**
   ```typescript
   it('should handle login error', async () => {
     const mockLogin = jest.fn().mockRejectedValue(new Error('Invalid credentials'));
     render(<LoginForm onLogin={mockLogin} />);
     
     // Fill form and submit
     // ...
     
     await waitFor(() => {
       expect(screen.getByText(/invalid credentials/i)).toBeInTheDocument();
     });
   });
   ```

### CSS and Styling

1. **Use CSS modules or styled-components**
   ```typescript
   // CSS Modules
   import styles from './Button.module.css';
   
   const Button = ({ children, variant }) => (
     <button className={`${styles.button} ${styles[variant]}`}>
       {children}
     </button>
   );
   ```

2. **Follow BEM methodology for CSS classes**
   ```css
   /* Block */
   .button { }
   
   /* Element */
   .button__icon { }
   
   /* Modifier */
   .button--primary { }
   .button--disabled { }
   ```

3. **Use CSS custom properties for theming**
   ```css
   :root {
     --color-primary: #1890ff;
     --color-success: #52c41a;
     --color-error: #ff4d4f;
     --spacing-sm: 8px;
     --spacing-md: 16px;
     --spacing-lg: 24px;
   }
   ```

## 🧪 Testing Requirements

### Test Coverage

Maintain high test coverage:
- Components: ≥ 80%
- Services: ≥ 90%
- Utilities: ≥ 95%

### Test Types

1. **Unit Tests**: Test individual components and functions
2. **Integration Tests**: Test component interactions
3. **E2E Tests**: Test complete user workflows

### Running Tests

```bash
# Run all tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage

# Run specific test file
npm run test -- LoginForm.test.tsx

# Run tests matching pattern
npm run test -- --testNamePattern="should handle login"
```

## 📚 Documentation

### Code Documentation

1. **JSDoc comments for functions**
   ```typescript
   /**
    * Uploads a file to AWS S3
    * @param file - The file to upload
    * @param onProgress - Progress callback function
    * @returns Promise resolving to upload result
    */
   const uploadFile = async (
     file: File,
     onProgress?: (progress: number) => void
   ): Promise<UploadResult> => {
     // Implementation
   };
   ```

2. **Component documentation**
   ```typescript
   /**
    * User profile component displaying user information
    * 
    * @example
    * ```tsx
    * <UserProfile userId="123" onEdit={handleEdit} />
    * ```
    */
   interface UserProfileProps {
     /** User ID to display */
     userId: string;
     /** Callback when edit button is clicked */
     onEdit?: (user: User) => void;
   }
   ```

### README Updates

When adding new features, update relevant documentation:
- Main README.md
- API integration guide
- Troubleshooting guide
- Component usage examples

## 🐛 Bug Reports

### Before Reporting

1. Search existing issues
2. Check troubleshooting guide
3. Verify it's not a configuration issue
4. Test with latest version

### Bug Report Template

```markdown
## Bug Description
A clear description of the bug.

## Steps to Reproduce
1. Go to '...'
2. Click on '...'
3. Scroll down to '...'
4. See error

## Expected Behavior
What you expected to happen.

## Actual Behavior
What actually happened.

## Environment
- OS: [e.g. macOS 12.0]
- Browser: [e.g. Chrome 95.0]
- Node.js: [e.g. 18.0.0]
- npm: [e.g. 8.0.0]

## Additional Context
- Screenshots
- Console errors
- Network requests
```

## 💡 Feature Requests

### Feature Request Template

```markdown
## Feature Description
A clear description of the feature you'd like to see.

## Problem Statement
What problem does this feature solve?

## Proposed Solution
How would you like this feature to work?

## Alternatives Considered
Other solutions you've considered.

## Additional Context
- Mockups or designs
- Similar features in other apps
- Technical considerations
```

## 🔄 Release Process

### Version Numbering

We follow [Semantic Versioning](https://semver.org/):
- `MAJOR.MINOR.PATCH`
- Major: Breaking changes
- Minor: New features (backward compatible)
- Patch: Bug fixes (backward compatible)

### Release Checklist

1. Update version in package.json
2. Update CHANGELOG.md
3. Run full test suite
4. Build and test production bundle
5. Create release PR
6. Tag release after merge
7. Deploy to production

## 🏆 Recognition

Contributors will be recognized in:
- CONTRIBUTORS.md file
- Release notes
- GitHub contributors page

## 📞 Getting Help

- **Questions**: Open a GitHub Discussion
- **Bugs**: Create a GitHub Issue
- **Security**: Email security@yourorg.com
- **Chat**: Join our Discord/Slack channel

## 📄 License

By contributing, you agree that your contributions will be licensed under the same license as the project (MIT License).

Thank you for contributing to Ad Review Frontend! 🎉