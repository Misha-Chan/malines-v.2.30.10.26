import { contextBridge, ipcRenderer } from 'electron';
import type {
  AnalysisInput,
  AnalyzeResponse,
  AppInfo,
  AppSettings,
  PublicSettings,
  Scenario,
  StoredScenarioSummary,
} from '../shared/types';

const api = {
  analyze: (input: AnalysisInput): Promise<AnalyzeResponse> => ipcRenderer.invoke('analyze', input),
  getSettings: (): Promise<PublicSettings> => ipcRenderer.invoke('settings:get'),
  saveSettings: (settings: Partial<AppSettings>): Promise<PublicSettings> =>
    ipcRenderer.invoke('settings:save', settings),
  listScenarios: (): Promise<StoredScenarioSummary[]> => ipcRenderer.invoke('scenario:list'),
  getScenario: (id: string): Promise<Scenario | null> => ipcRenderer.invoke('scenario:get', id),
  deleteScenario: (id: string): Promise<boolean> => ipcRenderer.invoke('scenario:delete', id),
  clearScenarios: (): Promise<boolean> => ipcRenderer.invoke('scenario:clear'),
  openTextFile: (options?: { title?: string; filters?: Electron.FileFilter[] }) =>
    ipcRenderer.invoke('dialog:open-text', options),
  saveTextFile: (options: {
    title?: string;
    defaultPath?: string;
    content: string;
    filters?: Electron.FileFilter[];
  }) => ipcRenderer.invoke('dialog:save-text', options),
  getAppInfo: (): Promise<AppInfo> => ipcRenderer.invoke('app:info'),
  openExternal: (url: string): Promise<boolean> => ipcRenderer.invoke('shell:open-external', url),
};

contextBridge.exposeInMainWorld('ecc', api);

export type EccApi = typeof api;
