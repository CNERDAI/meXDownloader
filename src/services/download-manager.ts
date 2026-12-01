import type { TranscriptMode } from '../types/details';
import { useDownloadStore } from '../state/download-store';
import { useLibraryStore, initializeLibrary, monitorDetails } from '../state/library-store';
import {
  getVideoInfo,
  downloadMedia,
  triggerBrowserDownload,
  checkProxyHealth,
} from './x-service';
import type { DownloadFormat, DownloadQuality, LibraryEntry, VideoInfo } from '../types';
import { MAX_CONCURRENT_DOWNLOADS } from '../constants';
import type { JobStatusExtra } from './x-service';

let processing = false;

export async function enqueueDownload(
  url: string,
  format: DownloadFormat,
  quality: DownloadQuality,
  mergeQuality?: string | null,
  mergeQualityLabel?: string | null,
  includeDetails = true,
  preview?: VideoInfo,
  transcriptMode: TranscriptMode = 'captions-first',
  audioLanguage = 'auto',
) {
  includeDetails = includeDetails || format === 'details' || transcriptMode === 'audio';
  const healthy = await checkProxyHealth();
  if (!healthy) {
    throw new Error(
      'X proxy server is not running.\n\n' +
      'Start it with: npm run server\n' +
      'Or run both together: npm run dev:full',
    );
  }

  await initializeLibrary();
  const info = preview ?? await getVideoInfo(url);
  const store = useDownloadStore.getState();
  const id = store.addDownload({
    videoId: info.videoId,
    includeDetails,
    transcriptMode,
    audioLanguage,
    url: info.sourceUrl,
    title: info.title,
    channelName: info.channelName,
    thumbnailUrl: info.thumbnailUrl,
    duration: info.duration,
    format,
    quality,
    mergeQuality: format === 'mp4' || format === 'webm' ? mergeQuality ?? null : null,
    mergeQualityLabel: format === 'mp4' || format === 'webm' ? mergeQualityLabel ?? null : null,
  });
  store.updateProgress(id, 'Queued…');
  store.updateProgressPct(id, 2);

  processQueue();
}

export function processQueue() {
  if (processing) return;
  processing = true;
  _processLoop().finally(() => { processing = false; });
}

async function _processLoop() {
  const store = useDownloadStore.getState;

  while (true) {
    const active = store().getActiveDownloads();
    const queued = store().getQueuedDownloads();

    if (queued.length === 0) break;
    if (active.length >= MAX_CONCURRENT_DOWNLOADS) break;

    const next = queued[0];
    processItem(next.id).catch(() => {});

    await new Promise((r) => setTimeout(r, 200));
  }
}

async function processItem(id: string) {
  const store = useDownloadStore.getState();
  const item = store.downloads.find((d) => d.id === id);
  if (!item || item.status !== 'queued') return;

  try {
    store.updateStatus(id, 'fetching-info');
    store.updateProgress(id, 'Fetching video info…');
    store.updateProgressPct(id, 8);

    store.updateStatus(id, 'downloading');
    store.updateProgress(id, 'Preparing download…');
    store.updateProgressPct(id, 15);

    const mapPhasePct = (jobPct: number, status?: string): number => {
      if (status === 'queued') return 15;
      if (status === 'fetching-file') return 96;
      if (status === 'saving-file') return 99;
      if (status === 'ready') return 100;
      const bounded = Math.max(0, Math.min(100, jobPct));
      // Map server job progress into the middle of the full client flow.
      return Math.round(15 + (bounded * 80) / 100);
    };

    const libraryEntry: LibraryEntry = { id, videoId: item.videoId, sourceUrl: item.url, title: item.title, channelName: item.channelName, thumbnailUrl: item.thumbnailUrl, duration: item.duration, format: item.format, quality: item.quality, mergeQuality: item.mergeQuality, mergeQualityLabel: item.mergeQualityLabel, fileSize: 0, downloadedAt: Date.now(), includeDetails: item.includeDetails, transcriptMode: item.transcriptMode, audioLanguage: item.audioLanguage, saved: false };
    useLibraryStore.getState().addEntry(libraryEntry);
    const { downloadUrl, filename, fileSize } = await downloadMedia(
      item.url,
      item.format,
      item.quality,
      (pct, progressIndeterminate, extra?: JobStatusExtra) => {
        const uiPct = mapPhasePct(pct, extra?.status);
        useDownloadStore.getState().updateJobProgress(id, uiPct, progressIndeterminate);
        let line = item.format === 'details' ? 'Getting details…' : 'Preparing download…';
        if (extra?.status === 'queued' && extra.queuePosition > 0) {
          line = `Waiting for a server slot… #${extra.queuePosition} in queue (${extra.activeJobs}/${extra.maxConcurrentJobs} active)`;
        } else if (extra?.status === 'fetching-file') {
          line = 'Finalizing and fetching file…';
        } else if (extra?.status === 'saving-file') {
          line = 'Starting browser download…';
        } else if (item.format === 'details') {
          line = extra?.status === 'queued' ? 'Waiting to get details…' : 'Getting details and transcript…';
        } else if (progressIndeterminate) {
          line = 'Downloading…';
        } else if (pct > 0) {
          line = `Downloading… ${Math.max(0, Math.min(100, pct))}%`;
        }
        useDownloadStore.getState().updateProgress(id, line);
      },
      item.mergeQuality ?? undefined,
      item.includeDetails,
      jobId => {
        useLibraryStore.getState().updateEntry(id, { jobId });
        if (item.includeDetails) void monitorDetails(id, jobId);
      },
      item.transcriptMode,
      item.audioLanguage,
    );

    if (item.format !== 'details') triggerBrowserDownload(downloadUrl, filename);

    store.setComplete(id, fileSize);

    useLibraryStore.getState().updateEntry(id, { fileSize });

    processQueue();
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Download failed';
    useDownloadStore.getState().setError(id, msg);
    processQueue();
  }
}
