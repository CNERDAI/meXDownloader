import type { TranscriptMode } from '../../types/details';
import { useMemo, useState } from 'react';
import { Download, FileText, X, Clock, User } from 'lucide-react';
import { AudioLanguageSelect } from '../../components/ui/AudioLanguageSelect';
import { Button } from '../../components/ui/Button';
import { useSettingsStore } from '../../state/settings-store';
import { FORMAT_LABELS, QUALITY_LABELS } from '../../constants';
import { formatDuration } from '../../utils/format-time';
import type { VideoInfo, DownloadFormat, DownloadQuality, VideoQualityOption } from '../../types';

interface VideoPreviewProps {
  video: VideoInfo;
  onDownload: (
    format: DownloadFormat,
    quality: DownloadQuality,
    mergeQuality?: string | null,
    mergeQualityLabel?: string | null,
    transcriptMode?: TranscriptMode,
    audioLanguage?: string,
  ) => void;
  onDismiss: () => void;
}

function pickDefaultMerge(options: VideoQualityOption[], dq: DownloadQuality): string {
  if (options.length === 0) return 'highest';
  if (dq === 'best') return options[0].mergeQuality;
  const sources = options.filter(option => option.mergeQuality !== 'highest');
  const byResolution = sources.filter(option => option.height > 0);
  if (byResolution.length) {
    const cap = { high: 720, medium: 480, low: 360 }[dq];
    return (byResolution.find(option => option.height <= cap) ?? byResolution.at(-1))!.mergeQuality;
  }
  const index = dq === 'high' ? 0 : dq === 'medium' ? Math.floor(sources.length / 2) : sources.length - 1;
  return sources[index]?.mergeQuality ?? options[0].mergeQuality;
}

export function VideoPreview({ video, onDownload, onDismiss }: VideoPreviewProps) {
  const includeDetails = useSettingsStore(s => s.includeDetails);
  const setIncludeDetails = useSettingsStore(s => s.setIncludeDetails);
  const defaultFormat = useSettingsStore((s) => s.defaultFormat);
  const defaultQuality = useSettingsStore((s) => s.defaultQuality);

  const [format, setFormat] = useState<DownloadFormat>(defaultFormat);
  const [audioLanguage, setAudioLanguage] = useState('auto');
  const [transcriptMode, setTranscriptMode] = useState<TranscriptMode>('captions-first');
  const [quality, setQuality] = useState<DownloadQuality>(defaultQuality);
  /** User-picked merge tier; null = use default for current format/options. */
  const [pickedMerge, setPickedMerge] = useState<string | null>(null);

  const defaultMerge = useMemo(
    () => pickDefaultMerge(video.availableVideoQualities, defaultQuality),
    [video.availableVideoQualities, defaultQuality],
  );

  const mergeOptions = video.availableVideoQualities;

  const mergeQuality = useMemo(() => {
    if (format !== 'mp4' && format !== 'webm') return defaultMerge;
    const candidate = pickedMerge ?? defaultMerge;
    return mergeOptions.some((o) => o.mergeQuality === candidate) ? candidate : defaultMerge;
  }, [format, mergeOptions, pickedMerge, defaultMerge]);

  const selectedMergeLabel = useMemo(
    () => mergeOptions.find((o) => o.mergeQuality === mergeQuality)?.label ?? mergeQuality,
    [mergeOptions, mergeQuality],
  );

  return (
    <div className="w-full max-w-2xl mx-auto bg-surface-900 border border-surface-700 rounded-xl overflow-hidden">
      <div className="flex flex-col sm:flex-row">
        <div className="relative sm:w-64 shrink-0">
          {video.thumbnailUrl && <img
            src={video.thumbnailUrl}
            alt={video.title}
            className="w-full h-36 sm:h-full object-cover"
          />}
          {video.duration > 0 && <div className="absolute bottom-2 right-2 bg-black/80 text-white text-xs px-1.5 py-0.5 rounded">
            {formatDuration(video.duration)}
          </div>}
        </div>

        <div className="flex-1 p-4 flex flex-col gap-3">
          <div className="flex items-start justify-between gap-2">
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-white leading-snug line-clamp-2">
                {video.title}
              </h3>
              <div className="flex items-center gap-3 mt-1.5 text-xs text-slate-400">
                {video.channelName && <span className="flex items-center gap-1">
                  <User className="w-3 h-3" />
                  {video.channelName}
                </span>}
                {video.duration > 0 && <span className="flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatDuration(video.duration)}
                </span>}
              </div>
            </div>
            <button type="button" aria-label="Dismiss preview" onClick={onDismiss} className="text-slate-500 hover:text-white shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>

          <div>
            <label htmlFor="download-format" className="text-[10px] uppercase tracking-wide text-slate-500 block mb-1.5">Get</label>
            <select id="download-format"
              value={format}
              onChange={(e) => setFormat(e.target.value as DownloadFormat)}
              className="w-full bg-surface-800 border border-surface-700 rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
            >
              {Object.entries(FORMAT_LABELS).map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
              ))}
            </select>
          </div>

          {(format === 'mp4' || format === 'webm') && (
            <div>
              <label className="text-[10px] uppercase tracking-wide text-slate-500 block mb-2">
                Video quality
              </label>
              <div className="flex flex-wrap gap-2">
                {mergeOptions.map((opt) => (
                  <button
                    key={opt.mergeQuality}
                    type="button"
                    onClick={() => setPickedMerge(opt.mergeQuality)}
                    className={
                      mergeQuality === opt.mergeQuality
                        ? 'px-3 py-1.5 rounded-lg text-xs font-medium border border-brand-500 bg-brand-600/90 text-white'
                        : 'px-3 py-1.5 rounded-lg text-xs font-medium border border-surface-600 bg-surface-800 text-slate-300 hover:border-surface-500'
                    }
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(format === 'mp3' || format === 'm4a') && (
            <div>
              <label htmlFor="download-audio-quality" className="text-[10px] uppercase tracking-wide text-slate-500 block mb-1.5">
                Audio quality
              </label>
              <select id="download-audio-quality"
                value={quality}
                onChange={(e) => setQuality(e.target.value as DownloadQuality)}
                className="w-full bg-surface-800 border border-surface-700 rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-brand-500"
              >
                {Object.entries(QUALITY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>{label}</option>
                ))}
              </select>
            </div>
          )}

          {(format === 'details' || includeDetails) && <label className="block text-xs text-slate-300">Transcript source
            <select value={transcriptMode} onChange={e => setTranscriptMode(e.target.value as TranscriptMode)} className="mt-1.5 w-full bg-surface-800 border border-surface-700 rounded-lg px-2 py-2 text-xs text-white focus:outline-none focus:border-brand-500">
              <option value="captions-first">Captions first (faster)</option>
              <option value="audio">Always transcribe audio</option>
            </select>
            <span className="block mt-1 text-slate-400">{transcriptMode === 'audio' ? 'Uses the full audio even if captions exist. Takes longer; speech recognition may contain errors.' : 'Uses X captions, with audio fallback when needed.'}</span>
          </label>}
          {(format === 'details' || includeDetails) && <AudioLanguageSelect value={audioLanguage} onChange={setAudioLanguage} />}
          <div className="flex flex-wrap items-end justify-between gap-3">
            {format !== 'details' ? <label className="flex-1 min-w-48 text-xs text-slate-300">
              <span className="flex items-center gap-2"><input type="checkbox" checked={includeDetails} onChange={e => setIncludeDetails(e.target.checked)} className="accent-brand-500" />Include post text, video details, and transcript</span>

            </label> : <p className="flex-1 text-xs text-slate-400">Collect post text, video details, and transcript without downloading a media file.</p>}
          <Button
            variant="primary"
            size="md"
            icon={format === 'details' ? <FileText className="w-4 h-4" /> : <Download className="w-4 h-4" />}
            onClick={() => {
              if (format === 'mp4' || format === 'webm') {
                onDownload(format, quality, mergeQuality, selectedMergeLabel, includeDetails ? transcriptMode : 'captions-first', audioLanguage);
              } else {
                onDownload(format, quality, null, null, format === 'details' || includeDetails ? transcriptMode : 'captions-first', audioLanguage);
              }
            }}
            className="self-end"
          >
            {format === 'details' ? 'Get details' : 'Download'}
          </Button>
          </div>
        </div>
      </div>
      {video.description?.trim() && (
        <details open className="border-t border-surface-700 p-4 text-sm text-slate-300">
          <summary className="cursor-pointer font-medium">Post text</summary>
          <p className="mt-2 max-h-40 overflow-y-auto whitespace-pre-wrap break-words">{video.description}</p>
        </details>
      )}
    </div>
  );
}
