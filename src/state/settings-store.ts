import { create } from 'zustand';
import type { DownloadFormat, DownloadQuality } from '../types';

const STORAGE_KEY = 'mexdl-settings';

interface SettingsState {
  includeDetails: boolean;
  setIncludeDetails: (value: boolean) => void;
  defaultFormat: DownloadFormat;
  defaultQuality: DownloadQuality;

  setDefaultFormat: (format: DownloadFormat) => void;
  setDefaultQuality: (quality: DownloadQuality) => void;
}

function loadSettings(): { defaultFormat: DownloadFormat; defaultQuality: DownloadQuality; includeDetails: boolean } {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        includeDetails: parsed.includeDetails !== false,
        defaultFormat: parsed.defaultFormat || 'mp3',
        defaultQuality: parsed.defaultQuality || 'best',
      };
    }
  } catch {
    // Fall through to defaults
  }
  return { includeDetails: true, defaultFormat: 'mp3', defaultQuality: 'best' };
}

function persist(state: { defaultFormat: DownloadFormat; defaultQuality: DownloadQuality; includeDetails: boolean }) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Storage unavailable
  }
}

export const useSettingsStore = create<SettingsState>((set) => {
  const initial = loadSettings();

  return {
    ...initial,
    setIncludeDetails: (includeDetails) => set(s => { persist({ ...s, includeDetails }); return { includeDetails }; }),

    setDefaultFormat: (defaultFormat) =>
      set((s) => {
        const next = { ...s, defaultFormat };
        persist(next);
        return { defaultFormat };
      }),

    setDefaultQuality: (defaultQuality) =>
      set((s) => {
        const next = { ...s, defaultQuality };
        persist(next);
        return { defaultQuality };
      }),
  };
});
