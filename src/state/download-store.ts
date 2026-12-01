import { create } from 'zustand';
import type { DownloadItem, DownloadFormat, DownloadQuality, DownloadStatus } from '../types';

interface DownloadState {
  downloads: DownloadItem[];
  latestDownloadId: string | null;

  addDownload: (item: Omit<DownloadItem, 'id' | 'status' | 'progress' | 'progressPct' | 'progressIndeterminate' | 'error' | 'addedAt' | 'completedAt' | 'fileSize'>) => string;
  removeDownload: (id: string) => void;
  clearCompleted: () => void;

  updateStatus: (id: string, status: DownloadStatus) => void;
  updateProgress: (id: string, progress: string) => void;
  updateProgressPct: (id: string, pct: number) => void;
  updateJobProgress: (id: string, pct: number, progressIndeterminate: boolean) => void;
  setError: (id: string, error: string) => void;
  setComplete: (id: string, fileSize: number) => void;

  getActiveDownloads: () => DownloadItem[];
  getQueuedDownloads: () => DownloadItem[];
}

export const useDownloadStore = create<DownloadState>((set, get) => ({
  downloads: [],
  latestDownloadId: null,

  addDownload: (item) => {
    const id = crypto.randomUUID();
    const download: DownloadItem = {
      ...item,
      mergeQuality: item.mergeQuality ?? null,
      mergeQualityLabel: item.mergeQualityLabel ?? null,
      id,
      status: 'queued',
      progress: '',
      progressPct: 0,
      progressIndeterminate: false,
      error: null,
      addedAt: Date.now(),
      completedAt: null,
      fileSize: null,
    };
    set((s) => ({ downloads: [download, ...s.downloads], latestDownloadId: id }));
    return id;
  },

  removeDownload: (id) =>
    set((s) => ({ downloads: s.downloads.filter((d) => d.id !== id) })),

  clearCompleted: () =>
    set((s) => ({ downloads: s.downloads.filter((d) => d.status !== 'complete') })),

  updateStatus: (id, status) =>
    set((s) => ({
      downloads: s.downloads.map((d) => (d.id === id ? { ...d, status } : d)),
    })),

  updateProgress: (id, progress) =>
    set((s) => ({
      downloads: s.downloads.map((d) => (d.id === id ? { ...d, progress } : d)),
    })),

  updateProgressPct: (id, pct) =>
    set((s) => ({
      downloads: s.downloads.map((d) => (d.id === id ? { ...d, progressPct: pct } : d)),
    })),

  updateJobProgress: (id, pct, progressIndeterminate) =>
    set((s) => ({
      downloads: s.downloads.map((d) =>
        d.id === id ? { ...d, progressPct: pct, progressIndeterminate } : d,
      ),
    })),

  setError: (id, error) =>
    set((s) => ({
      downloads: s.downloads.map((d) =>
        d.id === id
          ? { ...d, status: 'error' as const, error, progressIndeterminate: false }
          : d,
      ),
    })),

  setComplete: (id, fileSize) =>
    set((s) => ({
      downloads: s.downloads.map((d) =>
        d.id === id
          ? {
              ...d,
              status: 'complete' as const,
              progress: d.format === 'details' ? 'Details collected' : 'Download started',
              progressPct: 100,
              fileSize,
              completedAt: Date.now(),
              progressIndeterminate: false,
            }
          : d,
      ),
    })),

  getActiveDownloads: () =>
    get().downloads.filter((d) => d.status === 'fetching-info' || d.status === 'downloading'),

  getQueuedDownloads: () =>
    get().downloads.filter((d) => d.status === 'queued'),
}));

export function selectFormat(downloads: DownloadItem[]): (id: string, format: DownloadFormat) => DownloadItem[] {
  return (id, format) => downloads.map((d) => (d.id === id ? { ...d, format } : d));
}

export function selectQuality(downloads: DownloadItem[]): (id: string, quality: DownloadQuality) => DownloadItem[] {
  return (id, quality) => downloads.map((d) => (d.id === id ? { ...d, quality } : d));
}
