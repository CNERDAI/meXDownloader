import { VideoDetailsPanel } from '../details/VideoDetailsPanel';
import { Trash2, ExternalLink, Library } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useLibraryStore } from '../../state/library-store';
import { FORMAT_LABELS, QUALITY_LABELS } from '../../constants';
import { formatDuration, formatFileSize, formatDate } from '../../utils/format-time';

export function LibraryView() {
  const storageError = useLibraryStore(s => s.storageError);
  const ready = useLibraryStore(s => s.ready);
  const entries = useLibraryStore((s) => s.entries);
  const removeEntry = useLibraryStore((s) => s.removeEntry);
  const clearAll = useLibraryStore((s) => s.clearAll);

  if (!ready) return <p role="status" className="text-slate-400">Loading Library…</p>;
  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <div className="w-16 h-16 rounded-2xl bg-surface-800 flex items-center justify-center mb-4">
          <Library className="w-8 h-8 text-slate-600" />
        </div>
        <h2 className="text-lg font-semibold text-white mb-1">Your Library is empty</h2>
        <p className="text-sm text-slate-500 max-w-sm">
          Your downloads and collected details will appear here. Switch to the Download tab to get started.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full max-w-3xl mx-auto">
      {storageError && <p role="alert" className="text-amber-300 mb-4">{storageError}</p>}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-semibold text-white">
          Library ({entries.length})
        </h2>
        <Button variant="ghost" size="sm" onClick={clearAll}>
          Clear all
        </Button>
      </div>

      <div className="space-y-2">
        {entries.map((entry) => (
          <div
            key={entry.id}
            className="bg-surface-900 border border-surface-700 rounded-lg p-3 group"
          >
            <div className="flex items-center gap-3"
          >
            {/* Thumbnail */}
            {entry.thumbnailUrl ? (
              <img
                src={entry.thumbnailUrl}
                alt=""
                className="w-20 h-12 object-cover rounded shrink-0"
              />
            ) : (
              <div className="w-20 h-12 bg-surface-800 rounded shrink-0" />
            )}

            {/* Info */}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-medium text-white truncate">{entry.title}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">{entry.channelName}</p>
              <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-600 flex-wrap">
                <span>{FORMAT_LABELS[entry.format] || entry.format}</span>
                {(entry.format === 'mp4' || entry.format === 'webm') && entry.mergeQualityLabel ? (
                  <span>· {entry.mergeQualityLabel}</span>
                ) : null}
                {(entry.format === 'mp3' || entry.format === 'm4a') ? (
                  <span>· {QUALITY_LABELS[entry.quality]}</span>
                ) : null}
                <span>{formatDuration(entry.duration)}</span>
                {entry.format !== 'details' && <span>{formatFileSize(entry.fileSize)}</span>}
                <span>{formatDate(entry.downloadedAt)}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="shrink-0 flex items-center gap-1 ">
              <a
                href={entry.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 text-slate-500 hover:text-white transition-colors"
                title="Open on X"
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={() => removeEntry(entry.id)}
                className="p-1.5 text-slate-500 hover:text-red-400 transition-colors"
                title="Remove from history"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
            </div>
            {entry.includeDetails ? (
              <details className="mt-3">
                <summary className="text-sm text-slate-300 cursor-pointer">Post text, video details, and transcript</summary>
                <VideoDetailsPanel entry={entry} />
              </details>
            ) : <VideoDetailsPanel entry={entry} />}
          </div>
        ))}
      </div>
    </div>
  );
}
