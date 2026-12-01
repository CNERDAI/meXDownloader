import type { TranscriptMode } from './types/details';
import { useState, useCallback, useEffect } from 'react';
import { SettingsPanel } from './features/settings/SettingsPanel';
import { RecentDetails } from './features/details/VideoDetailsPanel';
import { useSettingsStore } from './state/settings-store';
import { initializeLibrary, useLibraryStore } from './state/library-store';
import { TopBar } from './components/layout/TopBar';
import { UrlInput } from './features/search/UrlInput';
import { VideoPreview } from './features/search/VideoPreview';
import { DownloadQueue } from './features/download/DownloadQueue';
import { EmptyState } from './features/download/EmptyState';
import { LibraryView } from './features/library/LibraryView';
import { enqueueDownload } from './services/download-manager';
import { useDownloadStore } from './state/download-store';
import type { Tab, DownloadFormat, DownloadQuality } from './types';
import { GITHUB_URL, readVersionFromIndexHtml } from './constants';
import { fetchRuntimeAppVersion, type VideoLookup } from './services/x-service';

function applyVersionToDocument(version: string) {
  document.title = `meXDownloader v${version}`;
  let verMeta = document.querySelector('meta[name="application-version"]');
  if (!verMeta) {
    verMeta = document.createElement('meta');
    verMeta.setAttribute('name', 'application-version');
    document.head.appendChild(verMeta);
  }
  verMeta.setAttribute('content', version);
}

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('download');
  const [lookup, setLookup] = useState<VideoLookup | null>(null);
  const previewVideo = lookup?.selected;
  const [displayVersion, setDisplayVersion] = useState(() => readVersionFromIndexHtml());

  useEffect(() => { void initializeLibrary(); }, []);
  const latestDownloadId = useDownloadStore((s) => s.latestDownloadId);
  const hasCurrentDetails = useLibraryStore(s => s.entries.some(e => e.id === latestDownloadId && e.includeDetails));
  const downloads = useDownloadStore((s) => s.downloads);
  const isCollectingDetails = useLibraryStore(s => s.entries.some(entry =>
    entry.includeDetails && entry.jobId &&
    !['complete', 'error', 'interrupted', 'not-requested'].includes(entry.details?.stage || ''),
  ));
  const hasPendingWork = isCollectingDetails || downloads.some(item =>
    item.status === 'queued' || item.status === 'fetching-info' || item.status === 'downloading',
  );
  const visibleDownloads = downloads.filter(d =>
    d.id === latestDownloadId || (d.status !== 'complete' && d.status !== 'error'),
  );

  useEffect(() => {
    let cancelled = false;
    fetchRuntimeAppVersion().then((v) => {
      if (cancelled || !v) return;
      setDisplayVersion(v);
      applyVersionToDocument(v);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleDownload = useCallback(
    async (
      format: DownloadFormat,
      quality: DownloadQuality,
      mergeQuality?: string | null,
      mergeQualityLabel?: string | null,
      transcriptMode: TranscriptMode = 'captions-first',
      audioLanguage = 'auto',
    ) => {
      if (!previewVideo) return;

      try {
        const url = previewVideo.sourceUrl;
        await enqueueDownload(url, format, quality, mergeQuality, mergeQualityLabel, useSettingsStore.getState().includeDetails, previewVideo, transcriptMode, audioLanguage);
        setLookup(null);
      } catch (err) {
        console.error('Enqueue failed:', err);
      }
    },
    [previewVideo],
  );

  const handleDismissPreview = useCallback(() => {
    setLookup(null);
  }, []);

  return (
    <div className="flex flex-col h-full bg-surface-950">
      <TopBar activeTab={activeTab} onTabChange={setActiveTab} hasPendingWork={hasPendingWork} />

      <main className="flex-1 overflow-y-auto p-4 sm:p-6">
        {activeTab === 'download' && (
          <>
            <UrlInput onVideoFound={setLookup} />

            {lookup && previewVideo ? (
              <div className="mt-6">
                {lookup.clips.length > 1 && (
                  <label className="mx-auto mb-3 flex max-w-2xl items-center gap-2 text-sm text-slate-300">
                    <span className="shrink-0">Video clip</span>
                    <select
                      className="min-w-0 rounded-lg border border-surface-700 bg-surface-800 px-3 py-2 text-white focus-visible:outline-brand-400"
                      value={previewVideo.videoId}
                      onChange={event => {
                        const selected = lookup.clips.find(clip => clip.videoId === event.target.value);
                        if (selected) setLookup({ ...lookup, selected });
                      }}
                    >
                      {lookup.clips.map((clip, index) => (
                        <option key={clip.videoId} value={clip.videoId}>Clip {index + 1} · {Math.round(clip.duration)} sec</option>
                      ))}
                    </select>
                  </label>
                )}
                <VideoPreview
                  key={previewVideo.videoId}
                  video={previewVideo}
                  onDownload={handleDownload}
                  onDismiss={handleDismissPreview}
                />
              </div>
            ) : visibleDownloads.length === 0 && !hasCurrentDetails ? (
              <EmptyState />
            ) : null}

            <DownloadQueue downloads={visibleDownloads} />
            <RecentDetails downloadId={latestDownloadId} />
          </>
        )}

        {activeTab === 'settings' && <SettingsPanel />}
        {activeTab === 'library' && <LibraryView />}
      </main>

      <footer className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-4 px-4 py-2 bg-surface-900 border-t border-surface-700 text-[10px] shrink-0">
        <span className="whitespace-nowrap shrink-0 tabular-nums text-slate-400 font-medium">
          meXDownloader v{displayVersion || '…'}
          <span className="text-slate-600 mx-1.5" aria-hidden="true">|</span>
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white underline underline-offset-2">
            GitHub
          </a>
        </span>
        <span className="text-slate-500 text-center truncate min-w-0 px-1">
          Developed by CNerd dba of LandWorks Services LLC by Michael Kintner
        </span>
        <span className="whitespace-nowrap shrink-0 tabular-nums text-slate-500">
          {downloads.filter((d) => d.status === 'downloading' || d.status === 'fetching-info').length > 0
            ? `${downloads.filter((d) => d.status === 'downloading' || d.status === 'fetching-info').length} active`
            : 'Ready'}
        </span>
      </footer>
    </div>
  );
}
