// Content script to enhance console logging and provide additional functionality
// This script runs in the context of web pages

// Listen for messages from the background script
chrome.runtime.onMessage?.addListener((message, sender, sendResponse) => {
  if (message.type === 'COOKIE_SIZE_INCREASED') {
    console.log(
      '%c[Cookie Monitor]', 
      'color: #ff6b35; font-weight: bold; background: #fff; padding: 2px 4px; border-radius: 3px;',
      message.data
    );
  }
});

// Add a visual indicator that the extension is active
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', addExtensionIndicator);
} else {
  addExtensionIndicator();
}

function addExtensionIndicator() {
  // Only add indicator once
  if (document.querySelector('#cookie-monitor-indicator')) {
    return;
  }

  // Create a small, unobtrusive indicator
  const indicator = document.createElement('div');
  indicator.id = 'cookie-monitor-indicator';
  indicator.style.cssText = `
    position: fixed;
    top: 10px;
    right: 10px;
    background: #ff6b35;
    color: white;
    padding: 4px 8px;
    border-radius: 4px;
    font-size: 10px;
    font-family: monospace;
    z-index: 999999;
    opacity: 0.7;
    pointer-events: none;
    transition: opacity 0.3s ease;
  `;
  indicator.textContent = '🍪 Monitor Active';
  
  document.body?.appendChild(indicator);
  
  // Fade out after 3 seconds
  setTimeout(() => {
    if (indicator.parentNode) {
      indicator.style.opacity = '0';
      setTimeout(() => {
        indicator.remove();
      }, 300);
    }
  }, 3000);
}

// Only log initial message once per browser session
(async () => {
  try {
    const result = await chrome.storage.session.get(['extensionInitialized']);
    if (!result.extensionInitialized) {
      console.log(
        '%c[Cookie Monitor]', 
        'color: #ff6b35; font-weight: bold; background: #fff; padding: 2px 4px; border-radius: 3px;',
        'Extension loaded. Monitoring cookie size changes... Press Ctrl+Shift+C (Cmd+Shift+C on Mac) to show top 3 largest cookies.'
      );
      await chrome.storage.session.set({ extensionInitialized: true });
    }
  } catch (error) {
    // Fallback if session storage isn't available
    console.log(
      '%c[Cookie Monitor]', 
      'color: #ff6b35; font-weight: bold; background: #fff; padding: 2px 4px; border-radius: 3px;',
      'Extension loaded. Monitoring cookie size changes... Press Ctrl+Shift+C (Cmd+Shift+C on Mac) to show top 3 largest cookies.'
    );
  }
})();