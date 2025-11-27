/**
 * Service Worker for Ad Review Frontend
 * 提供缓存和离线支持
 */

const CACHE_VERSION = '1.2.0';
const CACHE_NAME = `ad-review-v${CACHE_VERSION}`;
const STATIC_CACHE_NAME = `ad-review-static-v${CACHE_VERSION}`;
const DYNAMIC_CACHE_NAME = `ad-review-dynamic-v${CACHE_VERSION}`;
const IMAGE_CACHE_NAME = `ad-review-images-v${CACHE_VERSION}`;
const FONT_CACHE_NAME = `ad-review-fonts-v${CACHE_VERSION}`;

// 需要缓存的静态资源
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  // 这些路径会在构建时自动填充
];

// 需要缓存的 API 路径
const CACHEABLE_APIS = [
  '/api/v1/auth/refresh',
  '/api/v1/users/me',
];

// 图片资源的缓存策略
const IMAGE_EXTENSIONS = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.svg'];

// 字体资源
const FONT_EXTENSIONS = ['.woff', '.woff2', '.ttf', '.otf'];

// 缓存策略配置
const CACHE_STRATEGIES = {
  STATIC: 'cache-first',
  DYNAMIC: 'network-first', 
  IMAGE: 'cache-first-with-refresh',
  FONT: 'cache-first',
  API: 'network-first-with-cache-fallback'
};

// 缓存过期时间（毫秒）
const CACHE_EXPIRY = {
  STATIC: 7 * 24 * 60 * 60 * 1000, // 7天
  DYNAMIC: 1 * 60 * 60 * 1000, // 1小时
  IMAGE: 24 * 60 * 60 * 1000, // 24小时
  FONT: 30 * 24 * 60 * 60 * 1000, // 30天
  API: 5 * 60 * 1000 // 5分钟
};

/**
 * Service Worker 安装事件
 */
self.addEventListener('install', (event) => {
  console.log('Service Worker installing...');
  
  event.waitUntil(
    caches.open(STATIC_CACHE_NAME)
      .then((cache) => {
        console.log('Caching static assets...');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        // 强制激活新的 Service Worker
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('Failed to cache static assets:', error);
      })
  );
});

/**
 * Service Worker 激活事件
 */
self.addEventListener('activate', (event) => {
  console.log('Service Worker activating...');
  
  event.waitUntil(
    Promise.all([
      // 清理旧缓存
      cleanupOldCaches(),
      // 立即控制所有客户端
      self.clients.claim(),
      // 预缓存关键资源
      precacheEssentialResources()
    ])
  );
});

/**
 * 清理旧版本缓存
 */
async function cleanupOldCaches() {
  const cacheNames = await caches.keys();
  const currentCaches = [STATIC_CACHE_NAME, DYNAMIC_CACHE_NAME, IMAGE_CACHE_NAME, FONT_CACHE_NAME];
  
  return Promise.all(
    cacheNames.map((cacheName) => {
      if (!currentCaches.includes(cacheName)) {
        console.log('Deleting old cache:', cacheName);
        return caches.delete(cacheName);
      }
    })
  );
}

/**
 * 预缓存关键资源
 */
async function precacheEssentialResources() {
  try {
    const cache = await caches.open(STATIC_CACHE_NAME);
    // 预缓存关键的静态资源
    const essentialResources = [
      '/',
      '/index.html'
    ];
    
    await cache.addAll(essentialResources);
    console.log('Essential resources precached');
  } catch (error) {
    console.warn('Failed to precache essential resources:', error);
  }
}

/**
 * 网络请求拦截
 */
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  
  // 只处理 GET 请求
  if (request.method !== 'GET') {
    return;
  }
  
  // 处理不同类型的请求
  if (isStaticAsset(url)) {
    event.respondWith(handleStaticAsset(request));
  } else if (isFontRequest(url)) {
    event.respondWith(handleFontRequest(request));
  } else if (isImageRequest(url)) {
    event.respondWith(handleImageRequest(request));
  } else if (isAPIRequest(url)) {
    event.respondWith(handleAPIRequest(request));
  } else if (isNavigationRequest(request)) {
    event.respondWith(handleNavigationRequest(request));
  }
});

/**
 * 判断是否为静态资源
 */
function isStaticAsset(url) {
  return url.pathname.startsWith('/js/') || 
         url.pathname.startsWith('/css/') || 
         url.pathname.startsWith('/fonts/') ||
         url.pathname.endsWith('.js') ||
         url.pathname.endsWith('.css');
}

/**
 * 判断是否为字体请求
 */
function isFontRequest(url) {
  return FONT_EXTENSIONS.some(ext => url.pathname.toLowerCase().endsWith(ext));
}

/**
 * 判断是否为图片请求
 */
function isImageRequest(url) {
  return IMAGE_EXTENSIONS.some(ext => url.pathname.toLowerCase().endsWith(ext)) ||
         url.hostname.includes('cloudfront.net') ||
         url.hostname.includes('amazonaws.com');
}

/**
 * 判断是否为 API 请求
 */
function isAPIRequest(url) {
  return url.pathname.startsWith('/api/');
}

/**
 * 判断是否为导航请求
 */
function isNavigationRequest(request) {
  return request.mode === 'navigate';
}

/**
 * 处理字体请求 - Cache First 策略（长期缓存）
 */
async function handleFontRequest(request) {
  try {
    const cache = await caches.open(FONT_CACHE_NAME);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse && !isExpired(cachedResponse, CACHE_EXPIRY.FONT)) {
      return cachedResponse;
    }
    
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const responseToCache = addCacheHeaders(networkResponse.clone(), Date.now());
      cache.put(request, responseToCache);
    }
    
    return networkResponse;
  } catch (error) {
    console.error('Font fetch failed:', error);
    
    // 尝试返回缓存的版本（即使过期）
    const cache = await caches.open(FONT_CACHE_NAME);
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    
    return new Response('字体加载失败', { status: 503 });
  }
}

/**
 * 处理静态资源请求 - Cache First 策略
 */
async function handleStaticAsset(request) {
  try {
    const cache = await caches.open(STATIC_CACHE_NAME);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse && !isExpired(cachedResponse, CACHE_EXPIRY.STATIC)) {
      return cachedResponse;
    }
    
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const responseToCache = addCacheHeaders(networkResponse.clone(), Date.now());
      cache.put(request, responseToCache);
    }
    
    return networkResponse;
  } catch (error) {
    console.error('Static asset fetch failed:', error);
    
    // 尝试返回缓存的版本（即使过期）
    const cache = await caches.open(STATIC_CACHE_NAME);
    const cachedResponse = await cache.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }
    
    return new Response('资源加载失败', { status: 503 });
  }
}

/**
 * 处理图片请求 - Cache First 策略，带过期时间和后台更新
 */
async function handleImageRequest(request) {
  try {
    const cache = await caches.open(IMAGE_CACHE_NAME);
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse && !isExpired(cachedResponse, CACHE_EXPIRY.IMAGE)) {
      // 如果缓存新鲜，直接返回，但在后台检查更新
      backgroundRefresh(request, cache);
      return cachedResponse;
    }
    
    // 尝试网络请求
    try {
      const networkResponse = await fetch(request, { 
        signal: AbortSignal.timeout(8000) // 8秒超时
      });
      
      if (networkResponse.ok) {
        const responseToCache = addCacheHeaders(networkResponse.clone(), Date.now());
        cache.put(request, responseToCache);
        return networkResponse;
      }
    } catch (networkError) {
      console.warn('Network request failed for image:', request.url, networkError);
    }
    
    // 网络失败，返回缓存版本（即使过期）
    if (cachedResponse) {
      console.log('Returning stale cached image:', request.url);
      return cachedResponse;
    }
    
    // 返回占位图片响应
    return createPlaceholderImageResponse();
  } catch (error) {
    console.error('Image request handling failed:', error);
    return createPlaceholderImageResponse();
  }
}

/**
 * 后台刷新缓存
 */
async function backgroundRefresh(request, cache) {
  try {
    const networkResponse = await fetch(request);
    if (networkResponse.ok) {
      const responseToCache = addCacheHeaders(networkResponse.clone(), Date.now());
      await cache.put(request, responseToCache);
      console.log('Background refresh completed for:', request.url);
    }
  } catch (error) {
    console.warn('Background refresh failed for:', request.url, error);
  }
}

/**
 * 创建占位图片响应
 */
function createPlaceholderImageResponse() {
  // 创建一个简单的SVG占位图
  const svg = `
    <svg width="200" height="200" xmlns="http://www.w3.org/2000/svg">
      <rect width="200" height="200" fill="#f0f0f0"/>
      <text x="100" y="100" text-anchor="middle" dy=".3em" font-family="Arial" font-size="14" fill="#999">
        图片加载失败
      </text>
    </svg>
  `;
  
  return new Response(svg, {
    status: 200,
    headers: {
      'Content-Type': 'image/svg+xml',
      'Cache-Control': 'no-cache'
    }
  });
}

/**
 * 处理 API 请求 - Network First 策略，带智能缓存
 */
async function handleAPIRequest(request) {
  const isCacheableAPI = CACHEABLE_APIS.some(api => request.url.includes(api));
  
  try {
    // 尝试网络请求（带超时）
    const networkResponse = await fetch(request, {
      signal: AbortSignal.timeout(10000) // 10秒超时
    });
    
    // 缓存成功的 GET 请求
    if (networkResponse.ok && request.method === 'GET' && isCacheableAPI) {
      const cache = await caches.open(DYNAMIC_CACHE_NAME);
      const responseToCache = addCacheHeaders(networkResponse.clone(), Date.now());
      cache.put(request, responseToCache);
    }
    
    return networkResponse;
  } catch (error) {
    console.error('API fetch failed:', error);
    
    // 尝试返回缓存的版本
    if (request.method === 'GET' && isCacheableAPI) {
      const cache = await caches.open(DYNAMIC_CACHE_NAME);
      const cachedResponse = await cache.match(request);
      
      if (cachedResponse && !isExpired(cachedResponse, CACHE_EXPIRY.API * 10)) {
        // 返回缓存数据，但添加离线标识
        const responseBody = await cachedResponse.text();
        let data;
        
        try {
          data = JSON.parse(responseBody);
          data._offline = true;
          data._cachedAt = cachedResponse.headers.get('sw-cached-date');
        } catch {
          data = { _offline: true, _rawData: responseBody };
        }
        
        return new Response(JSON.stringify(data), {
          status: 200,
          headers: { 
            'Content-Type': 'application/json',
            'X-Served-From-Cache': 'true'
          }
        });
      }
    }
    
    // 返回离线响应
    return createOfflineAPIResponse(request);
  }
}

/**
 * 创建离线API响应
 */
function createOfflineAPIResponse(request) {
  const errorResponse = {
    error: '网络连接失败，请检查网络设置',
    offline: true,
    timestamp: new Date().toISOString(),
    requestUrl: request.url,
    method: request.method
  };
  
  return new Response(JSON.stringify(errorResponse), {
    status: 503,
    headers: { 
      'Content-Type': 'application/json',
      'X-Offline-Response': 'true'
    }
  });
}

/**
 * 处理导航请求 - Network First 策略
 */
async function handleNavigationRequest(request) {
  try {
    const networkResponse = await fetch(request);
    return networkResponse;
  } catch (error) {
    console.error('Navigation fetch failed:', error);
    
    // 返回缓存的 index.html
    const cache = await caches.open(STATIC_CACHE_NAME);
    const cachedResponse = await cache.match('/index.html');
    if (cachedResponse) {
      return cachedResponse;
    }
    
    // 返回离线页面
    return new Response(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>离线模式</title>
          <meta charset="utf-8">
          <meta name="viewport" content="width=device-width, initial-scale=1">
          <style>
            body { 
              font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
              display: flex;
              align-items: center;
              justify-content: center;
              min-height: 100vh;
              margin: 0;
              background: #f5f5f5;
            }
            .offline-container {
              text-align: center;
              padding: 2rem;
              background: white;
              border-radius: 8px;
              box-shadow: 0 2px 10px rgba(0,0,0,0.1);
            }
            .retry-btn {
              background: #1890ff;
              color: white;
              border: none;
              padding: 0.5rem 1rem;
              border-radius: 4px;
              cursor: pointer;
              margin-top: 1rem;
            }
          </style>
        </head>
        <body>
          <div class="offline-container">
            <h1>🔌 离线模式</h1>
            <p>网络连接不可用，请检查网络设置后重试。</p>
            <button class="retry-btn" onclick="window.location.reload()">重试</button>
          </div>
        </body>
      </html>
    `, {
      headers: { 'Content-Type': 'text/html' }
    });
  }
}

/**
 * 监听消息事件
 */
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
  
  if (event.data && event.data.type === 'GET_CACHE_INFO') {
    getCacheInfo().then(info => {
      event.ports[0].postMessage(info);
    });
  }
  
  if (event.data && event.data.type === 'CLEAR_CACHE') {
    clearAllCaches().then(() => {
      event.ports[0].postMessage({ success: true });
    });
  }
});

/**
 * 获取缓存信息
 */
async function getCacheInfo() {
  const cacheNames = await caches.keys();
  const cacheInfo = {};
  
  for (const cacheName of cacheNames) {
    const cache = await caches.open(cacheName);
    const keys = await cache.keys();
    cacheInfo[cacheName] = keys.length;
  }
  
  return cacheInfo;
}

/**
 * 清除所有缓存
 */
async function clearAllCaches() {
  const cacheNames = await caches.keys();
  return Promise.all(
    cacheNames.map(cacheName => caches.delete(cacheName))
  );
}

/**
 * 检查缓存是否过期
 */
function isExpired(response, maxAge) {
  const cachedDate = response.headers.get('sw-cached-date');
  if (!cachedDate) return true;
  
  const cacheAge = Date.now() - parseInt(cachedDate);
  return cacheAge > maxAge;
}

/**
 * 为响应添加缓存头
 */
function addCacheHeaders(response, timestamp) {
  const headers = new Headers(response.headers);
  headers.set('sw-cached-date', timestamp.toString());
  headers.set('sw-cache-version', CACHE_VERSION);
  
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: headers
  });
}

/**
 * 清理过期缓存条目
 */
async function cleanupExpiredCache() {
  const cacheConfigs = [
    { name: STATIC_CACHE_NAME, maxAge: CACHE_EXPIRY.STATIC },
    { name: DYNAMIC_CACHE_NAME, maxAge: CACHE_EXPIRY.DYNAMIC },
    { name: IMAGE_CACHE_NAME, maxAge: CACHE_EXPIRY.IMAGE },
    { name: FONT_CACHE_NAME, maxAge: CACHE_EXPIRY.FONT }
  ];
  
  for (const config of cacheConfigs) {
    try {
      const cache = await caches.open(config.name);
      const keys = await cache.keys();
      
      for (const request of keys) {
        const response = await cache.match(request);
        if (response && isExpired(response, config.maxAge)) {
          await cache.delete(request);
          console.log('Deleted expired cache entry:', request.url);
        }
      }
    } catch (error) {
      console.warn('Failed to cleanup cache:', config.name, error);
    }
  }
}

// 定期清理过期缓存（每小时）
setInterval(cleanupExpiredCache, 60 * 60 * 1000);