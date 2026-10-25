const { app, BrowserWindow, globalShortcut, screen, Tray, Menu, nativeImage, ipcMain, session, clipboard, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { execFile } = require('child_process');
const { autoUpdater } = require('electron-updater');

// Enable DNS-over-HTTPS via Google DoH so ISPs with blocked or slow railway.app DNS resolve smoothly
app.commandLine.appendSwitch('enable-features', 'DnsOverHttps');
app.commandLine.appendSwitch('dns-over-https-templates', 'https://dns.google/dns-query');

let mainWindow = null;      // The Obsidian Pill Dock
let dashboardWindow = null;   // The Main Companion Dashboard
let tray = null;
let isQuitting = false;
let pendingOAuthUrl = null;
let isAuthenticated = false; // State to track whether user is signed in

function getAuthStateFilePath() {
  return path.join(app.getPath('userData'), 'cuboidal_auth_state.json');
}

function loadSavedAuthState() {
  try {
    const p = getAuthStateFilePath();
    if (fs.existsSync(p)) {
      const data = JSON.parse(fs.readFileSync(p, 'utf8'));
      return !!data.isAuthenticated;
    }
  } catch (e) {
    console.warn('[Cuboidal Electron] Could not read auth state:', e.message);
  }
  return false;
}

function saveAuthState(state) {
  try {
    const p = getAuthStateFilePath();
    fs.writeFileSync(p, JSON.stringify({ isAuthenticated: !!state }), 'utf8');
  } catch (e) {
    console.warn('[Cuboidal Electron] Could not save auth state:', e.message);
  }
}

// Register custom protocol for Google OAuth Deep Linking (cuboidal://)
if (process.defaultApp) {
  if (process.argv.length >= 2) {
    app.setAsDefaultProtocolClient('cuboidal', process.execPath, [path.resolve(process.argv[1])]);
  }
} else {
  app.setAsDefaultProtocolClient('cuboidal');
}

function handleDeepLink(url) {
  if (!url) return;
  const cleanUrl = url.trim().replace(/^"|"$/g, '');
  console.log('[Cuboidal Electron] Deep link received:', cleanUrl);
  pendingOAuthUrl = cleanUrl;
  if (dashboardWindow && dashboardWindow.webContents) {
    dashboardWindow.webContents.send('oauth-callback', cleanUrl);
    if (dashboardWindow.isMinimized()) dashboardWindow.restore();
    dashboardWindow.show();
    dashboardWindow.focus();
  }
}

// Single Instance Lock: Ensure only one instance runs and forward deep link
const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', (event, commandLine) => {
    const deepLink = commandLine.find((arg) => typeof arg === 'string' && (arg.startsWith('cuboidal://') || arg.replace(/^"|"$/g, '').startsWith('cuboidal://')));
    if (deepLink) {
      handleDeepLink(deepLink);
    }
    if (dashboardWindow) {
      if (dashboardWindow.isMinimized()) dashboardWindow.restore();
      dashboardWindow.show();
      dashboardWindow.focus();
    }
  });
}

// macOS deep link event
app.on('open-url', (event, url) => {
  event.preventDefault();
  handleDeepLink(url);
});

// Cold start deep link check
const startupDeepLink = process.argv.find((arg) => typeof arg === 'string' && (arg.startsWith('cuboidal://') || arg.replace(/^"|"$/g, '').startsWith('cuboidal://')));
if (startupDeepLink) {
  pendingOAuthUrl = startupDeepLink.trim().replace(/^"|"$/g, '');
}

function resolveAppIcon() {
  const p1 = path.join(__dirname, 'icon.ico');
  const p2 = path.join(__dirname, '../public/icon.ico');
  if (fs.existsSync(p1)) return p1;
  if (fs.existsSync(p2)) return p2;
  return null;
}

// 1. The Obsidian Pill Dock Window (UNTOUCHED LOGIC & METRICS)
function createWindow() {
  const primaryDisplay = screen.getPrimaryDisplay();
  const { width, height } = primaryDisplay.workAreaSize;

  const windowWidth = 260;
  const windowHeight = 90;
  // Positioned Bottom-Center: Hovering ~32px above the taskbar
  const x = Math.round((width - windowWidth) / 2);
  const y = height - windowHeight - 32;

  mainWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    x: x,
    y: y,
    frame: false,
    transparent: true,
    alwaysOnTop: true,
    focusable: false,      // NEVER steals focus from Word, Slack, VS Code, WhatsApp
    skipTaskbar: true,
    resizable: false,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
    },
  });

  const distPath = path.join(__dirname, '../dist/index.html');

  if (fs.existsSync(distPath) && !process.env.VITE_DEV) {
    mainWindow.loadFile(distPath, { query: { view: 'dock' } });
  } else {
    mainWindow.loadURL('http://localhost:5173?view=dock').catch(() => {
      mainWindow.loadFile(distPath, { query: { view: 'dock' } });
    });
  }

  mainWindow.once('ready-to-show', () => {
    // Only show Dock if authenticated; otherwise keep hidden until user signs in
    if (isAuthenticated) {
      mainWindow.showInactive();
    }
  });

  mainWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      mainWindow.hide();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// 2. The Main Companion Dashboard Window
function createDashboardWindow() {
  if (dashboardWindow) {
    if (dashboardWindow.isMinimized()) dashboardWindow.restore();
    dashboardWindow.show();
    dashboardWindow.focus();
    return;
  }

  dashboardWindow = new BrowserWindow({
    width: 1140,
    height: 740,
    minWidth: 960,
    minHeight: 640,
    frame: true,
    title: "Cuboidal — The Obsidian Voice Layer",
    backgroundColor: '#f4faff',
    icon: resolveAppIcon() || undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      webSecurity: false,
    },
  });

  const distPath = path.join(__dirname, '../dist/index.html');

  if (fs.existsSync(distPath) && !process.env.VITE_DEV) {
    dashboardWindow.loadFile(distPath, { query: { view: 'dashboard' } });
  } else {
    dashboardWindow.loadURL('http://localhost:5173?view=dashboard').catch(() => {
      dashboardWindow.loadFile(distPath, { query: { view: 'dashboard' } });
    });
  }

  dashboardWindow.once('ready-to-show', () => {
    dashboardWindow.show();
  });

  // Forward any pending OAuth deep link once dashboard loads
  dashboardWindow.webContents.on('did-finish-load', () => {
    if (pendingOAuthUrl) {
      dashboardWindow.webContents.send('oauth-callback', pendingOAuthUrl);
      pendingOAuthUrl = null;
    }
  });

  // Intercept any popups or window.open calls and route to external OS default browser
  dashboardWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  // Guard against in-app webview navigation to external OAuth / websites
  dashboardWindow.webContents.on('will-navigate', (event, targetUrl) => {
    if (targetUrl.startsWith('https://') || targetUrl.startsWith('http://')) {
      if (!targetUrl.startsWith('http://localhost:5173')) {
        event.preventDefault();
        shell.openExternal(targetUrl);
      }
    }
  });

  // Hides to tray on close so the background dock stays alive
  dashboardWindow.on('close', (event) => {
    if (!isQuitting) {
      event.preventDefault();
      dashboardWindow.hide();
    }
  });

  dashboardWindow.on('closed', () => {
    dashboardWindow = null;
  });
}

// 3. System Tray Menu
function createTray() {
  const iconFile = resolveAppIcon();
  const icon = iconFile
    ? nativeImage.createFromPath(iconFile)
    : nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAAXNSR0IArs4c6QAAAARnQU1BAACxjwv8YQUAAAAJcEhZcwAADsMAAA7DAcdvqGQAAAAYSURBVDhPY3hPwv9fCg1D1YAMRg3QgA0A02Zq/3N1LQsAAAAASUVORK5CYII=');
  
  tray = new Tray(icon);
  tray.setToolTip('Cuboidal: The Obsidian Pill');

  const contextMenu = Menu.buildFromTemplate([
    { 
      label: 'Open Dashboard', 
      click: () => {
        createDashboardWindow();
      } 
    },
    { type: 'separator' },
    { 
      label: 'Toggle Dictation / Edit', 
      click: () => {
        if (mainWindow && isAuthenticated) {
          mainWindow.webContents.send('hotkey-trigger');
        } else if (!isAuthenticated) {
          createDashboardWindow();
        }
      } 
    },
    { type: 'separator' },
    { 
      label: 'Quit Cuboidal', 
      click: () => { 
        isQuitting = true;
        app.quit(); 
      } 
    }
  ]);
  
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    createDashboardWindow();
  });
}

// Auto-Launch on Windows Startup
ipcMain.handle('get-auto-launch', () => {
  try {
    return app.getLoginItemSettings().openAtLogin;
  } catch (e) {
    return false;
  }
});

ipcMain.handle('set-auto-launch', (event, enable) => {
  try {
    app.setLoginItemSettings({
      openAtLogin: enable,
      openAsHidden: true,
    });
    return app.getLoginItemSettings().openAtLogin;
  } catch (e) {
    console.error('Failed to set auto-launch:', e);
    return false;
  }
});

// 4. Native Win32 Keyboard & Selection Bridge
function getNativeBinPath() {
  const p1 = path.join(__dirname, 'bin/cuboidal-native.exe');
  const p2 = p1.replace('app.asar', 'app.asar.unpacked');
  if (fs.existsSync(p2)) return p2;
  return p1;
}

// Native Win32 Selection Capture (Ctrl+C)
ipcMain.handle('native-capture-selection', async () => {
  const bin = getNativeBinPath();
  if (!fs.existsSync(bin)) {
    return { has_selection: false, selected_text: '' };
  }
  const previousClipboard = clipboard.readText();
  return new Promise((resolve) => {
    execFile(bin, ['copy'], (err) => {
      if (err) {
        resolve({ has_selection: false, selected_text: '' });
        return;
      }
      setTimeout(() => {
        try {
          const newClipboard = clipboard.readText();
          if (newClipboard && newClipboard.trim() && newClipboard !== previousClipboard) {
            resolve({ has_selection: true, selected_text: newClipboard.trim() });
          } else {
            resolve({ has_selection: false, selected_text: '' });
          }
        } catch {
          resolve({ has_selection: false, selected_text: '' });
        }
      }, 75);
    });
  });
});

// Native Win32 Text Injection (Ctrl+V)
ipcMain.handle('native-inject', async (event, text) => {
  if (!text) return false;
  const bin = getNativeBinPath();
  if (!fs.existsSync(bin)) {
    return false;
  }
  try {
    clipboard.writeText(text);
  } catch (e) {
    console.error('Clipboard write error:', e);
  }
  return new Promise((resolve) => {
    execFile(bin, ['paste'], (err) => {
      resolve(!err);
    });
  });
});

// 5. Dynamic Hotkey Manager
let activeHotkey = 'Alt+Space';

function registerHotkey(shortcutStr) {
  if (!shortcutStr || typeof shortcutStr !== 'string') {
    return { success: false, error: 'Invalid hotkey format', hotkey: activeHotkey };
  }
  try {
    if (activeHotkey) {
      try { globalShortcut.unregister(activeHotkey); } catch (e) {}
    }
    const success = globalShortcut.register(shortcutStr, () => {
      if (mainWindow) {
        mainWindow.webContents.send('hotkey-trigger');
      }
    });

    if (success) {
      activeHotkey = shortcutStr;
      console.log(`[Cuboidal Electron] Hotkey successfully registered: ${shortcutStr}`);
      return { success: true, hotkey: shortcutStr };
    } else {
      console.warn(`[Cuboidal Electron] Failed to register: ${shortcutStr}, restoring: ${activeHotkey}`);
      if (activeHotkey && activeHotkey !== shortcutStr) {
        globalShortcut.register(activeHotkey, () => {
          if (mainWindow) mainWindow.webContents.send('hotkey-trigger');
        });
      }
      return { 
        success: false, 
        error: `Could not register "${shortcutStr}". It may be reserved by Windows or another active app.`,
        hotkey: activeHotkey 
      };
    }
  } catch (err) {
    console.error('[Cuboidal Electron] Error registering shortcut:', err);
    return { success: false, error: err.message, hotkey: activeHotkey };
  }
}

// IPC Listeners for Dynamic Hotkey Updates
ipcMain.on('update-hotkey', (event, newHotkey) => {
  const result = registerHotkey(newHotkey);
  event.reply('hotkey-updated', result);
});

ipcMain.on('get-hotkey', (event) => {
  event.reply('current-hotkey', activeHotkey);
});

// IPC Handler to open external URLs in default system browser (Google OAuth)
ipcMain.handle('open-external-url', async (event, targetUrl) => {
  if (targetUrl && (targetUrl.startsWith('https://') || targetUrl.startsWith('http://'))) {
    await shell.openExternal(targetUrl);
    return true;
  }
  return false;
});

// IPC Handler to retrieve any pending OAuth deep link from cold launch
ipcMain.handle('get-pending-oauth-url', () => {
  const url = pendingOAuthUrl;
  pendingOAuthUrl = null;
  return url;
});

// IPC Handlers for Auth-Gated Dock & Hotkey Lifecycle
ipcMain.on('auth-status-changed', (event, data) => {
  const nextAuth = !!(data && data.isAuthenticated);
  console.log(`[Cuboidal Electron] Auth status changed: ${isAuthenticated} -> ${nextAuth}`);
  isAuthenticated = nextAuth;
  saveAuthState(nextAuth);

  if (isAuthenticated) {
    // User signed in: Register global hotkey and reveal dock window
    registerHotkey(activeHotkey);
    if (!mainWindow) {
      createWindow();
    } else if (!mainWindow.isVisible()) {
      mainWindow.showInactive();
    }
  } else {
    // User signed out: Unregister hotkey and hide dock window
    if (activeHotkey) {
      try { globalShortcut.unregister(activeHotkey); } catch (e) {}
    }
    if (mainWindow && mainWindow.isVisible()) {
      mainWindow.hide();
    }
  }
});

ipcMain.handle('get-auth-status', () => {
  return isAuthenticated;
});

// Application Lifecycle
app.whenReady().then(() => {
  // Auto-grant microphone permissions
  session.defaultSession.setPermissionRequestHandler((webContents, permission, callback) => {
    if (permission === 'media') {
      callback(true);
    } else {
      callback(false);
    }
  });

  // Initialize auth state from local storage cache
  isAuthenticated = loadSavedAuthState();
  console.log(`[Cuboidal Electron] Initial auth state on startup: ${isAuthenticated}`);

  createWindow();           // Prepare Obsidian Pill Dock (shown only if authenticated)
  createDashboardWindow();  // Launch Main Companion Dashboard
  createTray();             // Launch System Tray

  // Register Initial Global Hotkey ONLY IF AUTHENTICATED
  if (isAuthenticated) {
    registerHotkey(activeHotkey);
  }

  // Background Auto-Updates via GitHub Releases (cuboidal-releases)
  if (app.isPackaged) {
    autoUpdater.autoDownload = true;
    autoUpdater.autoInstallOnAppQuit = true;
    autoUpdater.checkForUpdatesAndNotify().catch((err) => {
      console.warn('[Cuboidal AutoUpdater] Check error:', err.message);
    });

    autoUpdater.on('update-available', (info) => {
      console.log(`[Cuboidal AutoUpdater] Update available: v${info.version}`);
    });

    autoUpdater.on('update-downloaded', (info) => {
      console.log(`[Cuboidal AutoUpdater] Update downloaded: v${info.version}`);
    });
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
      createDashboardWindow();
    }
  });
});

app.on('before-quit', () => {
  isQuitting = true;
});

app.on('will-quit', () => {
  globalShortcut.unregisterAll();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
