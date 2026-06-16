const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  // 发送桌面通知
  sendNotification: (title, body) => {
    ipcRenderer.send('show-notification', { title, body });
  },

  // 设置窗口始终置顶
  setAlwaysOnTop: (flag) => {
    ipcRenderer.send('set-always-on-top', flag);
  }
});
