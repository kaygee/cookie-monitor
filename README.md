# Cookie Size Monitor

A Chrome extension that monitors browser cookies and tracks size changes in real-time, helping developers identify potential issues with cookie bloat and storage optimization.

## Features

### 🔍 Real-time Cookie Monitoring
- Tracks cookie size changes as they happen
- Logs size increases to the browser console with detailed information
- Monitors all cookies for the current domain

### 📊 Top Cookie Analysis
- Displays the 5 largest cookies for the current domain
- Shows cookie details including domain, path, size, and security flags (HttpOnly, Secure)
- Sortable table view with comprehensive cookie information

### ⌨️ Quick Access
- **Keyboard shortcut**: `Ctrl+Shift+C` (Windows/Linux) or `Cmd+Shift+C` (Mac)
- **Right-click context menu**: "Show Top 5 Largest Cookies"
- **Extension popup**: Visual dashboard with cookie statistics

### 💾 Persistent Tracking
- Maintains cookie size history across browser sessions
- Stores monitoring data in local storage
- Tracks changes even when service worker goes dormant

## Installation

1. Clone this repository or download the source files
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right
4. Click "Load unpacked" and select the project directory
5. The Cookie Size Monitor extension should now appear in your extensions list

## Usage

### Automatic Monitoring
Once installed, the extension automatically:
- Begins monitoring cookies when you visit any website
- Shows a brief "🍪 Monitor Active" indicator on page load
- Logs cookie size increases to the browser console

### Manual Inspection
To view the largest cookies:
1. **Popup Interface**: Click the extension icon in the toolbar
2. **Keyboard Shortcut**: Press `Ctrl+Shift+C` (or `Cmd+Shift+C` on Mac)
3. **Context Menu**: Right-click on any page and select "Show Top 5 Largest Cookies"

### Console Output
The extension logs detailed information including:
- Cookie name and domain
- Previous size → New size (with increase amount)
- Top 5 largest cookies list with full details

## Technical Details

### Architecture
- **Manifest V3** Chrome extension
- **Service Worker**: `background.js` - Handles cookie monitoring and storage
- **Content Script**: `content.js` - Provides console logging and page indicators
- **Popup**: `popup.html/js` - User interface dashboard

### Permissions Required
- `cookies` - Read and monitor cookie changes
- `activeTab` - Access current tab information
- `storage` - Persist cookie size data
- `scripting` - Inject console logging scripts
- `contextMenus` - Add right-click menu options

### Cookie Size Calculation
Cookie size includes:
- Cookie name
- Cookie value  
- Domain
- Path

Calculated using UTF-8 encoding for accurate byte measurements.

### Data Storage
- Uses Chrome's local storage API
- Stores cookie size history keyed by `domain:path:name`
- Maintains recent change history for the popup interface

## Development

### File Structure
```
cookie-monitor/
├── manifest.json     # Extension configuration
├── background.js     # Service worker for cookie monitoring
├── content.js        # Content script for page interaction
├── popup.html        # Extension popup interface
├── popup.js          # Popup functionality
└── README.md         # Documentation
```

### Key Functions
- `calculateCookieSize()` - Computes cookie size in bytes
- `initializeCookieTracking()` - Sets up monitoring for current domain
- `logTop5Cookies()` - Displays largest cookies in console
- `isDomainMatch()` - Checks if cookie belongs to current domain

## Browser Compatibility

- Chrome 88+ (Manifest V3 support required)
- Chromium-based browsers with extension support

## Privacy & Security

- **No data transmission**: All monitoring happens locally
- **Domain-specific**: Only monitors cookies for the currently active domain  
- **No cookie modification**: Read-only access to cookie data
- **Local storage only**: No external servers or analytics

## License

This project is open source. Feel free to modify and distribute according to your needs.

## Contributing

Issues and pull requests are welcome. When contributing:
1. Test thoroughly across different websites
2. Ensure service worker handles suspension/wake properly  
3. Verify popup updates reflect real-time changes
4. Follow existing code style and patterns