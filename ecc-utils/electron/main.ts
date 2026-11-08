import { app, BrowserWindow, dialog, ipcMain, shell } from 'electron';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { AnalysisInput, AppInfo, AppSettings } from '../shared/types';
import { analyze } from './orchestrator';
import {
  appendAudit,
  clearScenarios,
  deleteScenario,
  getScenario,
  listScenarios,
  loadSettings,
  publicSettings,
  saveSettings,
} from './storage';

let mainWindow: BrowserWindow | null = null;
let analyzeInFlight = false;
const devServerUrl = process.env.VITE_DEV_SERVER_URL;

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1520,
    height: 980,
    minWidth: 1120,
    minHeight: 720,
    backgroundColor: '#050505',
    title: 'Malines ECC Utils',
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
    void mainWindow.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'));
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    void shell.openExternal(url);
    return { action: 'deny' };
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(() => {
  app.setAboutPanelOptions({
    applicationName: 'Malines ECC Utils',
    applicationVersion: app.getVersion(),
    copyright: 'Malines',
    credits: 'Business viability simulator with deterministic calculations.',
  });
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('app:info', (): AppInfo => ({ version: app.getVersion(), platform: process.platform }));

ipcMain.handle('settings:get', async () => publicSettings(await loadSettings()));

ipcMain.handle('settings:save', async (_event, input: Partial<AppSettings>) => saveSettings(input));

ipcMain.handle('scenario:list', async () => listScenarios());
ipcMain.handle('scenario:get', async (_event, id: string) => getScenario(id));
ipcMain.handle('scenario:delete', async (_event, id: string) => deleteScenario(id));
ipcMain.handle('scenario:clear', async () => {
  await clearScenarios();
  return true;
});

ipcMain.handle('analyze', async (_event, input: AnalysisInput) => {
  if (analyzeInFlight) {
    return {
      ok: false,
      error: {
        code: 'E_BUSY',
        message_ar: 'يوجد تحليل قيد التنفيذ بالفعل. انتظر حتى ينتهي أو أعد المحاولة.',
        retryable: true,
      },
    };
  }
  analyzeInFlight = true;
  const started = Date.now();
  try {
    const response = await analyze(input);
    const scenarioId = response.ok ? response.scenario.id : input.scenario_id ?? null;
    await appendAudit({
      event: 'analyze',
      ok: response.ok,
      error_code: response.ok ? null : response.error.code,
      scenario_id: scenarioId,
      year: input.year ?? 1,
      has_change: Boolean(input.change_text?.trim()),
      provider: response.ok ? response.meta.provider : undefined,
      model: response.ok ? response.meta.model : undefined,
      latency_ms: response.ok ? response.meta.latency_ms : Date.now() - started,
      repair_attempts: response.ok ? response.meta.repair_attempts : undefined,
      warning_count: response.ok ? response.warnings.length : undefined,
    }).catch(() => undefined);
    return response;
  } finally {
    analyzeInFlight = false;
  }
});

ipcMain.handle(
  'dialog:open-text',
  async (_event, options?: { title?: string; filters?: Electron.FileFilter[] }) => {
    if (!mainWindow) return { canceled: true };
    const result = await dialog.showOpenDialog(mainWindow, {
      title: options?.title ?? 'فتح ملف السياق',
      properties: ['openFile'],
      filters: options?.filters ?? [
        { name: 'JSON', extensions: ['json'] },
        { name: 'كل الملفات', extensions: ['*'] },
      ],
    });
    const filePath = result.filePaths[0];
    if (result.canceled || !filePath) return { canceled: true };
    const stat = await fs.stat(filePath);
    if (stat.size > 2 * 1024 * 1024) {
      return { canceled: false, filePath, error: 'حجم الملف يتجاوز 2MB.' };
    }
    const content = await fs.readFile(filePath, 'utf8');
    return { canceled: false, filePath, content, name: path.basename(filePath) };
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

ipcMain.handle('shell:open-external', async (_event, url: string) => {
  if (!/^https?:\/\//i.test(url)) return false;
  await shell.openExternal(url);
  return true;
});
