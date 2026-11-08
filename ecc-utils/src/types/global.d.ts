import type {
  AnalysisInput,
  AnalyzeResponse,
  AppInfo,
  AppSettings,
  PublicSettings,
  Scenario,
  StoredScenarioSummary,
} from '../../shared/types';

export interface EccApi {
  analyze: (input: AnalysisInput) => Promise<AnalyzeResponse>;
  getSettings: () => Promise<PublicSettings>;
  saveSettings: (settings: Partial<AppSettings>) => Promise<PublicSettings>;
  listScenarios: () => Promise<StoredScenarioSummary[]>;
  getScenario: (id: string) => Promise<Scenario | null>;
  deleteScenario: (id: string) => Promise<boolean>;
  clearScenarios: () => Promise<boolean>;
  openTextFile: (options?: { title?: string; filters?: Array<{ name: string; extensions: string[] }> }) => Promise<{
    canceled: boolean;
    filePath?: string;
    content?: string;
    name?: string;
    error?: string;
  }>;
  saveTextFile: (options: {
    title?: string;
    defaultPath?: string;
    content: string;
    filters?: Array<{ name: string; extensions: string[] }>;
  }) => Promise<{ canceled: boolean; filePath?: string }>;
  getAppInfo: () => Promise<AppInfo>;
  openExternal: (url: string) => Promise<boolean>;
}

declare global {
  interface Window {
    ecc: EccApi;
  }
}

export {};
