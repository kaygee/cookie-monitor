// Popup functionality for Cookie Size Monitor extension

document.addEventListener('DOMContentLoaded', async () => {
  await loadPopupData();
});

async function loadPopupData() {
  try {
    // Get current tab domain
    const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
    let currentDomain = null;
    if (tabs[0] && tabs[0].url) {
      currentDomain = new URL(tabs[0].url).hostname;
    }
    
    if (!currentDomain) {
      document.getElementById('cookie-count').textContent = 'No active tab';
      return;
    }
    
    // Get accessible cookies for current domain only
    // Get all cookies and filter by domain match (including HttpOnly)
    const allCookies = await chrome.cookies.getAll({});
    const domainCookies = allCookies.filter(cookie => 
      isDomainMatch(cookie.domain, currentDomain)
    );
    document.getElementById('cookie-count').textContent = `${domainCookies.length} cookies on ${currentDomain}`;

    // Display top 5 largest cookies
    await displayTop5Cookies(currentDomain);

    // Load recent changes from storage
    const result = await chrome.storage.local.get(['lastCookieChange', 'recentChanges']);
    
    if (result.lastCookieChange) {
      displayRecentChange(result.lastCookieChange);
    }

    // Load multiple recent changes if they exist
    if (result.recentChanges && result.recentChanges.length > 0) {
      displayRecentChanges(result.recentChanges);
    }

  } catch (error) {
    console.error('Error loading popup data:', error);
    document.getElementById('status').textContent = 'Error';
    document.getElementById('cookie-count').textContent = 'Unable to load';
  }
}

// Calculate cookie size (same as background script)
function calculateCookieSize(cookie) {
  const name = cookie.name || '';
  const value = cookie.value || '';
  const domain = cookie.domain || '';
  const path = cookie.path || '';
  
  return new TextEncoder().encode(name + value + domain + path).length;
}

// Display top 5 largest cookies for current domain in table format
async function displayTop5Cookies(currentDomain) {
  try {
    if (!currentDomain) return;
    
    // Get all cookies and filter by domain match (including HttpOnly)
    const allCookies = await chrome.cookies.getAll({});
    const domainCookies = allCookies.filter(cookie => 
      isDomainMatch(cookie.domain, currentDomain)
    );
    const cookieData = domainCookies.map(cookie => ({
      name: cookie.name,
      domain: cookie.domain,
      size: calculateCookieSize(cookie),
      httpOnly: cookie.httpOnly,
      secure: cookie.secure
    }));

    // Sort by size (descending) and take top 5
    const top5 = cookieData
      .sort((a, b) => b.size - a.size)
      .slice(0, 5);

    const topCookiesList = document.getElementById('top-cookies-list');
    
    if (top5.length === 0) {
      topCookiesList.innerHTML = '<div class="no-changes">No cookies found</div>';
      return;
    }

    topCookiesList.innerHTML = `
      <table style="width: 100%; border-collapse: collapse; font-size: 12px; background: white; color: #333; border-radius: 6px; overflow: hidden;">
        <thead>
          <tr style="background-color: #f8f9fa; border-bottom: 2px solid #dee2e6;">
            <th style="padding: 8px; text-align: left; border-right: 1px solid #dee2e6; color: #495057; font-weight: 600;">#</th>
            <th style="padding: 8px; text-align: left; border-right: 1px solid #dee2e6; color: #495057; font-weight: 600;">Name</th>
            <th style="padding: 8px; text-align: left; border-right: 1px solid #dee2e6; color: #495057; font-weight: 600;">Domain</th>
            <th style="padding: 8px; text-align: right; border-right: 1px solid #dee2e6; color: #495057; font-weight: 600;">Size (bytes)</th>
            <th style="padding: 8px; text-align: center; color: #495057; font-weight: 600;">Flags</th>
          </tr>
        </thead>
        <tbody>
          ${top5.map((cookie, index) => `
            <tr style="border-bottom: 1px solid #dee2e6;${index % 2 === 1 ? ' background-color: #f8f9fa;' : ' background-color: white;'}">
              <td style="padding: 6px 8px; border-right: 1px solid #dee2e6; font-weight: bold; color: #495057;">${index + 1}</td>
              <td style="padding: 6px 8px; border-right: 1px solid #dee2e6; max-width: 120px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: #212529;" title="${cookie.name}">${cookie.name}</td>
              <td style="padding: 6px 8px; border-right: 1px solid #dee2e6; font-size: 11px; color: #6c757d;">${cookie.domain}</td>
              <td style="padding: 6px 8px; border-right: 1px solid #dee2e6; text-align: right; font-family: monospace; color: #495057;">${cookie.size}</td>
              <td style="padding: 6px 8px; text-align: center; font-size: 10px;">
                ${cookie.httpOnly ? '<span style="background: #ff6b35; color: white; padding: 1px 4px; border-radius: 2px; margin-right: 2px;">HTTP</span>' : ''}
                ${cookie.secure ? '<span style="background: #4CAF50; color: white; padding: 1px 4px; border-radius: 2px;">SEC</span>' : ''}
              </td>
            </tr>
          `).join('')}
        </tbody>
      </table>
    `;

  } catch (error) {
    console.error('Error loading top cookies:', error);
    const topCookiesList = document.getElementById('top-cookies-list');
    topCookiesList.innerHTML = '<div class="no-changes">Error loading cookies</div>';
  }
}

function displayRecentChange(change) {
  const changesList = document.getElementById('recent-changes-list');
  const timeAgo = getTimeAgo(change.timestamp);
  
  changesList.innerHTML = `
    <div class="change-item">
      <strong>${change.name}</strong> on ${change.domain}
      <br>
      ${change.oldSize} → ${change.newSize} bytes (+${change.newSize - change.oldSize})
      <br>
      <em>${timeAgo}</em>
    </div>
  `;
}

function displayRecentChanges(changes) {
  const changesList = document.getElementById('recent-changes-list');
  
  if (changes.length === 0) {
    changesList.innerHTML = '<div class="no-changes">No recent changes detected</div>';
    return;
  }

  // Show the most recent 3 changes
  const recentChanges = changes.slice(-3).reverse();
  
  changesList.innerHTML = recentChanges.map(change => {
    const timeAgo = getTimeAgo(change.timestamp);
    return `
      <div class="change-item">
        <strong>${change.name}</strong> on ${change.domain}
        <br>
        ${change.oldSize} → ${change.newSize} bytes (+${change.newSize - change.oldSize})
        <br>
        <em>${timeAgo}</em>
      </div>
    `;
  }).join('');
}

// Check if cookie domain matches current domain
function isDomainMatch(cookieDomain, currentDomain) {
  // Remove leading dot from cookie domain if present
  const cleanCookieDomain = cookieDomain.startsWith('.') ? cookieDomain.slice(1) : cookieDomain;
  
  // Check exact match or if current domain is a subdomain of cookie domain
  return cleanCookieDomain === currentDomain || currentDomain.endsWith('.' + cleanCookieDomain);
}

function getTimeAgo(timestamp) {
  const now = Date.now();
  const diff = now - timestamp;
  
  const seconds = Math.floor(diff / 1000);
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  
  if (days > 0) {
    return `${days} day${days !== 1 ? 's' : ''} ago`;
  } else if (hours > 0) {
    return `${hours} hour${hours !== 1 ? 's' : ''} ago`;
  } else if (minutes > 0) {
    return `${minutes} minute${minutes !== 1 ? 's' : ''} ago`;
  } else {
    return 'Just now';
  }
}

// Listen for storage changes to update the popup in real-time
chrome.storage.onChanged?.addListener((changes, namespace) => {
  if (namespace === 'local' && (changes.lastCookieChange || changes.recentChanges)) {
    loadPopupData();
  }
});