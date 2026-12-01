export type TranscriptMode = 'captions-first' | 'audio';
export interface Segment { start: number; end: number; text: string }
export interface VideoDetails {
  transcriptMode?: TranscriptMode;
  stage: string;
  metadata: Record<string, unknown> | null;
  transcript: { source: string; language: string | null; text: string; segments: Segment[] } | null;
  error: string | null;
  captionStatus?: string;
  revision?: number;
}
