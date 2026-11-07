import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('atlas', {
  openTextFile: (options?: { title?: string; filters?: Electron.FileFilter[] }) =>
    ipcRenderer.invoke('dialog:open-text', options),
  saveTextFile: (options: {
    title?: string;
    defaultPath?: string;
    content: string;
    filters?: Electron.FileFilter[];
  }) => ipcRenderer.invoke('dialog:save-text', options),
  openImageFile: () => ipcRenderer.invoke('dialog:open-image'),
  getVersion: () => ipcRenderer.invoke('app:version'),
  setDirty: (dirty: boolean) => ipcRenderer.send('app:set-dirty', dirty),
});
