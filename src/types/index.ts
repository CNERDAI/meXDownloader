import type { VideoDetails, TranscriptMode } from './details';
export type DownloadFormat = 'mp3' | 'mp4' | 'm4a' | 'webm' | 'details';
export type DownloadQuality = 'best' | 'high' | 'medium' | 'low';
export type DownloadStatus = 'queued' | 'fetching-info' | 'downloading' | 'complete' | 'error';

/** One selectable video merge tier from the server (yt-dlp mergevideo quality). */
export interface VideoQualityOption {
  mergeQuality: string;
  label: string;
  height: number;
}

export interface VideoInfo {
  videoId: string;
  sourceUrl: string;
  title: string;
  duration: number;
  channelName: string;
  thumbnailUrl: string;
  description?: string | null;
  availableVideoQualities: VideoQualityOption[];
}

export interface DownloadItem {
  includeDetails?: boolean;
  transcriptMode?: TranscriptMode;
  audioLanguage?: string;
  id: string;
  videoId: string;
  url: string;
  title: string;
  channelName: string;
  thumbnailUrl: string;
  duration: number;
  format: DownloadFormat;
  quality: DownloadQuality;
  /** mp4/webm: yt-dlp merge tier (e.g. 1080p). */
  mergeQuality?: string | null;
  mergeQualityLabel?: string | null;
  status: DownloadStatus;
  progress: string;
  /** 0–100 while downloading (from yt-dlp) */
  progressPct: number;
  /** True when yt-dlp is active but byte total is unknown (show indeterminate bar) */
  progressIndeterminate: boolean;
  error: string | null;
  addedAt: number;
  completedAt: number | null;
  fileSize: number | null;
}

export interface LibraryEntry {
  includeDetails?: boolean;
  transcriptMode?: TranscriptMode;
  audioLanguage?: string;
  jobId?: string;
  details?: VideoDetails;
  saved?: boolean;
  id: string;
  videoId: string;
  sourceUrl: string;
  title: string;
  channelName: string;
  thumbnailUrl: string;
  duration: number;
  format: DownloadFormat;
  quality: DownloadQuality;
  mergeQuality?: string | null;
  mergeQualityLabel?: string | null;
  fileSize: number;
  downloadedAt: number;
}

export interface UserSettings {
  defaultFormat: DownloadFormat;
  defaultQuality: DownloadQuality;
}

export type Tab = 'download' | 'library' | 'settings';
