// Environment configuration types
export interface ImportMetaEnv {
  // API Configuration
  readonly VITE_API_BASE_URL: string;
  readonly VITE_API_TIMEOUT: string;
  
  // AWS Configuration
  readonly VITE_AWS_IMAGE_DOMAIN: string;
  
  // Application Configuration
  readonly VITE_APP_NAME: string;
  readonly VITE_APP_VERSION: string;
  readonly VITE_DEBUG_MODE: string;
  
  // Optional environment variables
  readonly VITE_SENTRY_DSN?: string;
  readonly VITE_ANALYTICS_ID?: string;
  readonly VITE_FEATURE_FLAGS?: string;
}

export interface ImportMeta {
  readonly env: ImportMetaEnv;
}

// Runtime environment configuration
export interface RuntimeConfig {
  api: {
    baseUrl: string;
    timeout: number;
    retryAttempts: number;
    retryDelay: number;
  };
  aws: {
    region: string;
    s3Bucket: string;
    cloudFrontDomain: string;
    accessKeyId: string;
    secretAccessKey: string;
  };
  app: {
    name: string;
    version: string;
    debugMode: boolean;
  };
  features: {
    enableAnalytics: boolean;
    enableErrorReporting: boolean;
    enableOfflineMode: boolean;
  };
}

// Environment validation
export const validateEnvironment = (): RuntimeConfig => {
  const requiredVars = [
    'VITE_API_BASE_URL',
    'VITE_AWS_IMAGE_DOMAIN',
  ];

  const missing = requiredVars.filter(
    (varName) => !import.meta.env[varName as keyof ImportMetaEnv]
  );

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}`
    );
  }

  return {
    api: {
      baseUrl: import.meta.env.VITE_API_BASE_URL,
      timeout: parseInt(import.meta.env.VITE_API_TIMEOUT) || 30000,
      retryAttempts: 3,
      retryDelay: 1000,
    },
    aws: {
      imageDomain: import.meta.env.VITE_AWS_IMAGE_DOMAIN,
    },
    app: {
      name: import.meta.env.VITE_APP_NAME || 'Ad Review Frontend',
      version: import.meta.env.VITE_APP_VERSION || '1.0.0',
      debugMode: import.meta.env.VITE_DEBUG_MODE === 'true',
    },
    features: {
      enableAnalytics: !!import.meta.env.VITE_ANALYTICS_ID,
      enableErrorReporting: !!import.meta.env.VITE_SENTRY_DSN,
      enableOfflineMode: false, // Can be configured based on requirements
    },
  };
};