import { Loader2, CheckCircle2, AlertCircle, Trash2, Clock } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useDownloadStore } from '../../state/download-store';
import { FORMAT_LABELS, QUALITY_LABELS } from '../../constants';
import { formatDuration, formatFileSize } from '../../utils/format-time';
import type { DownloadItem } from '../../types';

const progressBarClass =
  'w-full h-1.5 rounded-full overflow-hidden accent-brand-500 [&::-webkit-progress-bar]:bg-surface-800 [&::-webkit-progress-value]:bg-brand-500 [&::-moz-progress-bar]:bg-brand-500';

export function DownloadQueue({ downloads }: { downloads: DownloadItem[] }) {
  const removeDownload = useDownloadStore((s) => s.removeDownload);
  const clearCompleted = useDownloadStore((s) => s.clearCompleted);

  if (downloads.length === 0) return null;

  const hasCompleted = downloads.some((d) => d.status === 'complete');
  const showProgressBar = (status: string) =>
    status === 'queued' || status === 'fetching-info' || status === 'downloading' || status === 'complete';

  return (
    <div className="w-full max-w-2xl mx-auto mt-6">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-white">Activity</h2>
        {hasCompleted && (
          <Button variant="ghost" size="sm" onClick={clearCompleted}>
            Clear completed
          </Button>
        )}
      </div>

      <div className="space-y-2">
        {downloads.map((item) => (
          <div
            key={item.id}
            className="bg-surface-900 border border-surface-700 rounded-lg overflow-hidden"
          >
            <div className="flex items-center gap-3 p-3">
              {item.thumbnailUrl ? (
                <img
                  src={item.thumbnailUrl}
                  alt=""
                  className="w-16 h-10 object-cover rounded shrink-0"
                />
              ) : (
                <div className="w-16 h-10 bg-surface-800 rounded shrink-0" />
              )}

              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-white truncate">{item.title}</p>
                <div className="flex items-center gap-2 mt-0.5 text-[10px] text-slate-500 flex-wrap">
                  <span>{FORMAT_LABELS[item.format] || item.format}</span>
                  {(item.format === 'mp4' || item.format === 'webm') && item.mergeQualityLabel ? (
                    <span>· {item.mergeQualityLabel}</span>
                  ) : null}
                  {(item.format === 'mp3' || item.format === 'm4a') ? (
                    <span>· {QUALITY_LABELS[item.quality]}</span>
                  ) : null}
                  {item.duration > 0 && <span>{formatDuration(item.duration)}</span>}
                  {!!item.fileSize && <span>{formatFileSize(item.fileSize)}</span>}
                </div>
                {showProgressBar(item.status) && (
                  <div className="mt-2 space-y-1">
                    {item.progressIndeterminate ? (
                      <progress className={progressBarClass} max={100} />
                    ) : (
                      <progress
                        className={progressBarClass}
                        max={100}
                        value={Math.max(0, Math.min(100, item.progressPct))}
                      />
                    )}
                    <p className="text-[10px] text-slate-400 whitespace-nowrap">
                      {item.progress || (item.status === 'complete' ? 'Complete' : 'Queued…')}
                    </p>
                  </div>
                )}
              </div>

              <div className="shrink-0 flex items-center gap-2">
                {item.status === 'queued' && <Clock className="w-4 h-4 text-slate-500" />}
                {item.status === 'fetching-info' && (
                  <div className="flex items-center gap-1.5">
                    <Loader2 className="w-4 h-4 text-brand-400 animate-spin" />
                    <span className="text-[10px] text-slate-400">{item.progress}</span>
                  </div>
                )}
                {item.status === 'downloading' && (
                  <Loader2 className="w-4 h-4 text-brand-400 animate-spin shrink-0" />
                )}
                {item.status === 'complete' && <CheckCircle2 className="w-4 h-4 text-green-400" />}
                {item.status === 'error' && (
                  <span className="inline-flex" aria-label="Download failed">
                    <AlertCircle className="w-4 h-4 text-red-400 shrink-0" />
                  </span>
                )}

                <button
                  onClick={() => removeDownload(item.id)}
                  className="text-slate-600 hover:text-slate-300 transition-colors"
                  title="Remove"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {item.status === 'error' && item.error && (
              <div className="px-3 pb-3 border-t border-surface-800 bg-surface-950/40">
                <p className="text-[10px] font-medium text-red-300 mt-2 mb-1">Error</p>
                <pre className="text-[10px] text-red-400/95 whitespace-pre-wrap break-words max-h-60 overflow-y-auto font-sans leading-relaxed">
                  {item.error}
                </pre>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
