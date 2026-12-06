const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('quota', {
  list: () => ipcRenderer.invoke('platforms:list'),
  save: p => ipcRenderer.invoke('platforms:save', p),
  remove: id => ipcRenderer.invoke('platforms:delete', id),
  query: id => ipcRenderer.invoke('platforms:query', id),
  login: id => ipcRenderer.invoke('platforms:login', id),
  pickCli: () => ipcRenderer.invoke('cli:pick'),
});
