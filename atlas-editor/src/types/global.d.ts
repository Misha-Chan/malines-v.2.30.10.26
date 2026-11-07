export interface AtlasFileFilter {
  name: string;
  extensions: string[];
}

export interface AtlasOpenTextResult {
  canceled: boolean;
  filePath?: string;
  content?: string;
}

export interface AtlasSaveTextResult {
  canceled: boolean;
  filePath?: string;
}

export interface AtlasOpenImageResult {
  canceled: boolean;
  filePath?: string;
  name?: string;
  dataUrl?: string;
}

export interface AtlasBridge {
  openTextFile(options?: {
    title?: string;
    filters?: AtlasFileFilter[];
  }): Promise<AtlasOpenTextResult>;
  saveTextFile(options: {
    title?: string;
    defaultPath?: string;
    content: string;
    filters?: AtlasFileFilter[];
  }): Promise<AtlasSaveTextResult>;
  openImageFile(): Promise<AtlasOpenImageResult>;
  getVersion(): Promise<string>;
  setDirty(dirty: boolean): void;
}

declare global {
  interface Window {
    atlas?: AtlasBridge;
  }
}
