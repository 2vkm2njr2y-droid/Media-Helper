const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mediaApp', {
  getLanguage: () => ipcRenderer.invoke('language'),
  chooseFolder: () => ipcRenderer.invoke('choose-folder'),
  readFolder: (folder) => ipcRenderer.invoke('read-folder', folder),
  readBinary: (filePath) => ipcRenderer.invoke('read-binary', filePath),
  videoRotation: (filePath) => ipcRenderer.invoke('video-rotation', filePath),
  getLaunchFile: () => ipcRenderer.invoke('launch-file')
});
