// Cookie size tracking storage - will be loaded from persistent storage
let cookieSizes = new Map();

// Calculate the size of a cookie in bytes
function calculateCookieSize(cookie) {
  const name = cookie.name || '';
  const value = cookie.value || '';
  const domain = cookie.domain || '';
  const path = cookie.path || '';
  
  return new TextEncoder().encode(name + value + domain + path).length;
}

// Generate unique key for a cookie
function getCookieKey(cookie) {
  return `${cookie.domain}:${cookie.path}:${cookie.name}`;
}

// Get current tab domain
async function getCurrentDomain() {
  try {
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tabs[0] && tabs[0].url) {
      return new URL(tabs[0].url).hostname;
    }
  } catch (error) {
    console.error('[Cookie Monitor] Failed to get current domain:', error);
  }
  return null;
}

// Check if cookie domain matches current domain
function isDomainMatch(cookieDomain, currentDomain) {
  // Remove leading dot from cookie domain if present
  const cleanCookieDomain = cookieDomain.startsWith('.') ? cookieDomain.slice(1) : cookieDomain;
  
  // Check exact match or if current domain is a subdomain of cookie domain
  return cleanCookieDomain === currentDomain || currentDomain.endsWith('.' + cleanCookieDomain);
}

// Get top 5 largest cookies for current domain
async function getTop5Cookies() {
  try {
    const currentDomain = await getCurrentDomain();
    if (!currentDomain) return [];
    
    // Get all cookies and filter by domain match (including HttpOnly)
    const allCookies = await chrome.cookies.getAll({});
    const domainCookies = allCookies.filter(cookie => 
      isDomainMatch(cookie.domain, currentDomain)
    );
    const cookieData = domainCookies.map(cookie => ({
      name: cookie.name,
      domain: cookie.domain,
      path: cookie.path,
      size: calculateCookieSize(cookie),
      key: getCookieKey(cookie)
    }));

    // Sort by size (descending) and take top 5
    const top5 = cookieData
      .sort((a, b) => b.size - a.size)
      .slice(0, 5);

    return top5;
  } catch (error) {
    console.error('[Cookie Monitor] Failed to get top 3 cookies:', error);
    return [];
  }
}

// Log top 5 cookies to console
async function logTop5Cookies() {
  const top5 = await getTop5Cookies();
  if (top5.length > 0) {
    const message = `Top 5 Largest Cookies:\n${top5.map((cookie, index) => 
      `${index + 1}. "${cookie.name}" on ${cookie.domain} - ${cookie.size} bytes`
    ).join('\n')}`;
    await logToConsole(message);
  }
}

// Send message to content script to log to console
async function logToConsole(message) {
  try {
    const tabs = await chrome.tabs.query({ active: true });
    for (const tab of tabs) {
      if (tab.id && tab.url && !tab.url.startsWith('chrome://') && !tab.url.startsWith('chrome-extension://')) {
        try {
          await chrome.scripting.executeScript({
            target: { tabId: tab.id },
            func: (msg) => {
              console.log('%c[Cookie Monitor]', 'color: #ff6b35; font-weight: bold;', msg);
            },
            args: [message]
          });
        } catch (error) {
          // Ignore errors for tabs we can't access
        }
      }
    }
  } catch (error) {
    console.log('[Cookie Monitor Background]', message);
  }
}

// Monitor cookie changes (only for current domain and accessible cookies)
chrome.cookies.onChanged.addListener(async (changeInfo) => {
  if (!changeInfo.removed && changeInfo.cookie) {
    const cookie = changeInfo.cookie;
    
    // Include both HttpOnly and non-HttpOnly cookies
    
    // Only track cookies for the current domain
    const currentDomain = await getCurrentDomain();
    if (!currentDomain || !isDomainMatch(cookie.domain, currentDomain)) return;
    
    const cookieKey = getCookieKey(cookie);
    const newSize = calculateCookieSize(cookie);
    
    // Check if we have a previous size for this cookie
    if (cookieSizes.has(cookieKey)) {
      const oldSize = cookieSizes.get(cookieKey);
      
      // Only log if the size has increased
      if (newSize > oldSize) {
        const message = `Cookie "${cookie.name}" on ${cookie.domain} increased from ${oldSize} bytes to ${newSize} bytes (+${newSize - oldSize} bytes)`;
        await logToConsole(message);
        
        // Also log updated top 5 cookies when any cookie changes
        setTimeout(async () => {
          await logTop5Cookies();
        }, 100);
        
        // Store the monitoring data
        await chrome.storage.local.set({
          lastCookieChange: {
            name: cookie.name,
            domain: cookie.domain,
            oldSize: oldSize,
            newSize: newSize,
            timestamp: Date.now()
          }
        });
      }
    }
    
    // Update stored size in memory and persistent storage
    cookieSizes.set(cookieKey, newSize);
    await saveCookieSize(cookieKey, newSize);
  } else if (changeInfo.removed && changeInfo.cookie) {
    // Remove from tracking when cookie is deleted
    const cookieKey = getCookieKey(changeInfo.cookie);
    cookieSizes.delete(cookieKey);
    await removeCookieSize(cookieKey);
  }
});

// Service worker lifecycle handling
chrome.runtime.onStartup.addListener(async () => {
  console.log('[Cookie Monitor] Service worker started');
  await initializeCookieTracking();
});

chrome.runtime.onInstalled.addListener(async (details) => {
  console.log('[Cookie Monitor] Extension installed/updated:', details.reason);
  await initializeCookieTracking();
});

// Handle service worker waking up
chrome.runtime.onSuspend?.addListener(() => {
  console.log('[Cookie Monitor] Service worker suspending');
});

// Ensure we're initialized when service worker wakes up from suspension
if (!chrome.runtime.onStartup.hasListener(initializeCookieTracking)) {
  initializeCookieTracking();
}

// Save/load cookie sizes from persistent storage
async function saveCookieSize(cookieKey, size) {
  try {
    const result = await chrome.storage.local.get(['cookieSizes']);
    const storedSizes = result.cookieSizes || {};
    storedSizes[cookieKey] = size;
    await chrome.storage.local.set({ cookieSizes: storedSizes });
  } catch (error) {
    console.error('[Cookie Monitor] Failed to save cookie size:', error);
  }
}

async function removeCookieSize(cookieKey) {
  try {
    const result = await chrome.storage.local.get(['cookieSizes']);
    const storedSizes = result.cookieSizes || {};
    delete storedSizes[cookieKey];
    await chrome.storage.local.set({ cookieSizes: storedSizes });
  } catch (error) {
    console.error('[Cookie Monitor] Failed to remove cookie size:', error);
  }
}

async function loadCookieSizesFromStorage() {
  try {
    const result = await chrome.storage.local.get(['cookieSizes']);
    const storedSizes = result.cookieSizes || {};
    cookieSizes.clear();
    for (const [key, size] of Object.entries(storedSizes)) {
      cookieSizes.set(key, size);
    }
    console.log('[Cookie Monitor] Loaded', cookieSizes.size, 'cookie sizes from storage');
  } catch (error) {
    console.error('[Cookie Monitor] Failed to load cookie sizes from storage:', error);
  }
}

async function initializeCookieTracking() {
  try {
    // First load existing sizes from storage
    await loadCookieSizesFromStorage();
    
    // Get current domain
    const currentDomain = await getCurrentDomain();
    if (!currentDomain) {
      console.log('[Cookie Monitor] No active tab found, will initialize when tab becomes available');
      return;
    }
    
    // Get cookies for current domain only (excluding HttpOnly)
    // Get all cookies and filter by domain match (including HttpOnly)
    const allCookies = await chrome.cookies.getAll({});
    const domainCookies = allCookies.filter(cookie => 
      isDomainMatch(cookie.domain, currentDomain)
    );
    let newCookies = 0;
    
    for (const cookie of domainCookies) {
      const cookieKey = getCookieKey(cookie);
      const size = calculateCookieSize(cookie);
      
      if (!cookieSizes.has(cookieKey)) {
        newCookies++;
      }
      
      cookieSizes.set(cookieKey, size);
      await saveCookieSize(cookieKey, size);
    }
    
    console.log(`[Cookie Monitor] Initialized tracking for ${domainCookies.length} cookies on ${currentDomain}, ${newCookies} new`);
    
    // Log top 5 cookies after initialization with a small delay to ensure proper loading
    setTimeout(async () => {
      await logTop5Cookies();
    }, 500);
  } catch (error) {
    console.error('[Cookie Monitor] Failed to initialize cookie tracking:', error);
  }
}

// Handle keyboard shortcuts
chrome.commands?.onCommand?.addListener(async (command) => {
  if (command === 'show-top-cookies') {
    await logTop5Cookies();
  }
});

// Create context menu
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'show-top-cookies',
    title: 'Show Top 5 Largest Cookies',
    contexts: ['page', 'action']
  });
});

// Handle context menu clicks
chrome.contextMenus?.onClicked?.addListener(async (info, tab) => {
  if (info.menuItemId === 'show-top-cookies') {
    await logTop5Cookies();
  }
});

// Initialize immediately when script loads (handles service worker wake-up)
initializeCookieTracking();