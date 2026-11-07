import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';

let mainWindow: BrowserWindow | null = null;
let isDirty = false;

const devServerUrl = process.env.VITE_DEV_SERVER_URL;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1600,
    height: 1000,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#050505',
    title: 'Malines Atlas Editor',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  if (devServerUrl) {
    void mainWindow.loadURL(devServerUrl);
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    void mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('close', (event) => {
    if (!isDirty || !mainWindow || mainWindow.isDestroyed()) return;
    const choice = dialog.showMessageBoxSync(mainWindow, {
      type: 'warning',
      buttons: ['البقاء في المحرر', 'إغلاق دون حفظ'],
      defaultId: 0,
      cancelId: 0,
      title: 'تغييرات غير محفوظة',
      message: 'لديك تغييرات غير محفوظة في الخريطة.',
      detail: 'إذا أغلقت الآن فستفقد التعديلات التي لم تحفظها.',
    });
    if (choice === 0) {
      event.preventDefault();
    } else {
      isDirty = false;
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('app:version', () => app.getVersion());

ipcMain.on('app:set-dirty', (_event, dirty: boolean) => {
  isDirty = Boolean(dirty);
});

ipcMain.handle(
  'dialog:open-text',
  async (_event, options?: { title?: string; filters?: Electron.FileFilter[] }) => {
    if (!mainWindow) return { canceled: true };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: options?.title ?? 'فتح ملف',
      properties: ['openFile'],
      filters: options?.filters ?? [
        { name: 'JSON', extensions: ['json', 'geojson'] },
        { name: 'كل الملفات', extensions: ['*'] },
      ],
    });
    const filePath = result.filePaths[0];
    if (result.canceled || !filePath) return { canceled: true };
    const content = await fs.readFile(filePath, 'utf8');
    return { canceled: false, filePath, content };
  },
);

ipcMain.handle(
  'dialog:save-text',
  async (
    _event,
    options: {
      title?: string;
      defaultPath?: string;
      content: string;
      filters?: Electron.FileFilter[];
    },
  ) => {
    if (!mainWindow) return { canceled: true };
    const result = await dialog.showSaveDialog(mainWindow, {
      title: options.title ?? 'حفظ الملف',
      defaultPath: options.defaultPath,
      filters: options.filters ?? [
        { name: 'JSON', extensions: ['json'] },
        { name: 'كل الملفات', extensions: ['*'] },
      ],
    });
    if (result.canceled || !result.filePath) return { canceled: true };
    await fs.writeFile(result.filePath, options.content, 'utf8');
    return { canceled: false, filePath: result.filePath };
  },
);

ipcMain.handle('dialog:open-image', async () => {
  if (!mainWindow) return { canceled: true };
  const result = await dialog.showOpenDialog(mainWindow, {
    title: 'اختيار صورة خلفية للخريطة',
    properties: ['openFile'],
    filters: [{ name: 'الصور', extensions: ['png', 'jpg', 'jpeg', 'webp'] }],
  });
  const filePath = result.filePaths[0];
  if (result.canceled || !filePath) return { canceled: true };

  const ext = path.extname(filePath).toLowerCase().replace('.', '');
  const mime = ext === 'jpg' || ext === 'jpeg' ? 'image/jpeg' : `image/${ext}`;
  const bytes = await fs.readFile(filePath);
  return {
    canceled: false,
    filePath,
    name: path.basename(filePath),
    dataUrl: `data:${mime};base64,${bytes.toString('base64')}`,
  };
});
