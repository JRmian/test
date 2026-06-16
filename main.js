const { app, BrowserWindow, Tray, Menu, Notification, nativeImage, ipcMain } = require('electron');
const path = require('path');

let mainWindow = null;
let tray = null;
let isQuitting = false;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 460,
    height: 680,
    minWidth: 380,
    minHeight: 600,
    resizable: true,
    frame: true,
    title: '🍅 Pomodoro Timer',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, 'renderer', 'index.html'));

  // 关闭窗口时最小化到托盘而不是退出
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

function createTrayIcon() {
  // 用 Canvas 风格的数据 URL 创建一个简单的 16x16 番茄色方块作为托盘图标
  const size = 16;
  const canvas = Buffer.alloc(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const x = i % size;
    const y = Math.floor(i / size);
    const cx = size / 2, cy = size / 2, r = size / 2 - 1;
    const dist = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2);
    const offset = i * 4;
    if (dist <= r) {
      canvas[offset] = 255;     // R
      canvas[offset + 1] = 76;  // G
      canvas[offset + 2] = 48;  // B
      canvas[offset + 3] = 255; // A
    } else {
      canvas[offset + 3] = 0;
    }
  }
  const icon = nativeImage.createFromBuffer(canvas, { width: size, height: size });
  return icon;
}

function createTray() {
  const icon = createTrayIcon();
  tray = new Tray(icon);

  const contextMenu = Menu.buildFromTemplate([
    {
      label: '显示窗口',
      click: () => {
        if (mainWindow) {
          mainWindow.show();
          mainWindow.focus();
        }
      }
    },
    { type: 'separator' },
    {
      label: '退出',
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  ]);

  tray.setToolTip('🍅 Pomodoro Timer');
  tray.setContextMenu(contextMenu);

  tray.on('double-click', () => {
    if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
    }
  });
}

// IPC 处理
function setupIPC() {
  ipcMain.on('show-notification', (_event, { title, body }) => {
    if (Notification.isSupported()) {
      const notification = new Notification({ title, body, silent: false });
      notification.show();
    }
  });

  ipcMain.on('set-always-on-top', (_event, flag) => {
    if (mainWindow) {
      mainWindow.setAlwaysOnTop(flag);
    }
  });
}

app.whenReady().then(() => {
  setupIPC();
  createWindow();
  createTray();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow) {
      mainWindow.show();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('before-quit', () => {
  isQuitting = true;
});
