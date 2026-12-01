import type { LibraryEntry } from '../../types';
export const detailSections = ['description', 'metadata', 'transcript', 'all'] as const;
export type DetailSection = typeof detailSections[number];
export type ExportFormat = 'txt' | 'md' | 'json';
export const sectionNames: Record<DetailSection, string> = { description: 'Description', metadata: 'Metadata', transcript: 'Transcript', all: 'All' };
export const labels: Record<string,string> = { queued: 'Queued', 'waiting-for-media': 'Waiting for download', 'fetching-captions': 'Fetching captions', 'waiting-to-transcribe': 'Waiting to transcribe', 'fetching-audio': 'Getting temporary audio for transcript', transcribing: 'Transcribing audio', complete: 'Transcript ready', error: 'Transcript needs attention', interrupted: 'Processing interrupted' };
export const display = (value: unknown): string => value == null || value === '' ? 'Not available' : Array.isArray(value) ? value.map(v => typeof v === 'object' ? JSON.stringify(v) : String(v)).join(', ') || 'Not available' : String(value);
export function copyPayload(entry: LibraryEntry, section: string) {
  const d = entry.details, m = d?.metadata;
  const metadata = Object.entries(m || {}).filter(([key]) => key !== 'description').map(([key,value]) => `${key}: ${display(value)}`).join('\n');
  const transcript = d?.transcript?.text || `Transcript status: ${labels[d?.stage || ''] || 'Details were not collected'}${d?.error ? '\n' + d.error : ''}`;
  if (section === 'description') return display(m?.description);
  if (section === 'metadata') return metadata || 'Metadata not available';
  if (section === 'transcript') return transcript;
  return `${entry.title}\n${entry.sourceUrl}\n\nMETADATA\n${metadata}\n\nDESCRIPTION\n${display(m?.description)}\n\nTRANSCRIPT\nSource: ${display(d?.transcript?.source)}\nLanguage: ${display(d?.transcript?.language)}\n${transcript}`;
}

export function buildDetailsExport(entry: LibraryEntry, section: DetailSection, format: ExportFormat) {
  // Control characters are invalid in portable filenames.
  // eslint-disable-next-line no-control-regex
  const safeTitle = (value: string) => Array.from(value.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '').trim()).slice(0, 120).join('').replace(/[. ]+$/u, '');
  const title = safeTitle(entry.title) || safeTitle(entry.videoId) || 'Video';
  const filename = `${title} - ${sectionNames[section]}.${format}`;
  const data = fullExportData(entry);
  if (format === 'json') {
    const selected = section === 'all' ? data : { schemaVersion: data.schemaVersion, status: data.status, sourceUrl: data.sourceUrl, [section]: data[section], collection: data.collection };
    return { filename, mimeType: 'application/json;charset=utf-8', content: JSON.stringify(selected, null, 2) + '\n' };
  }
  const markdown = format === 'md';
  const escape = (value: string) => value.replace(/([\\`*_{}[\]<>#|])/g, '\\$1');
  const literal = (value: string) => markdown ? escape(value) : value;
  const renderFields = (value: unknown) => fieldRows(value).map(([key, value]) => markdown
    ? `- **${escape(key)}:** ${escape(value).replace(/\n/g, '\n  ')}`
    : `${key}: ${value}`).join('\n');
  const segments = entry.details?.transcript?.segments || [];
  const timed = segments.map(s => markdown
    ? `- **${timestamp(s.start)} - ${timestamp(s.end)}:** ${escape(s.text).replace(/\n/g, '\n  ')}`
    : `${timestamp(s.start)} - ${timestamp(s.end)}: ${s.text}`).join('\n');
  const provenance = renderFields({source: entry.details?.transcript?.source, language: entry.details?.transcript?.language});
  const transcript = `${provenance}\n\n${literal(copyPayload(entry, 'transcript'))}\n\n${markdown ? '### Timestamps' : 'Timestamps'}\n\n${timed || 'No timestamps were collected.'}`;
  const metadata = renderFields(data.metadata) || 'Metadata not available';
  const blocks: [string, string][] = section === 'all' ? [
    ['Video Details', renderFields(data.videoDetails)],
    ['Metadata', metadata],
    ['Description', literal(copyPayload(entry, 'description'))],
    ['Transcript', transcript],
    ['Collection and Coverage', renderFields({collection:data.collection, coverage:data.coverage, exportIntegrity:data.exportIntegrity})],
  ] : [[sectionNames[section], section === 'transcript' ? transcript : section === 'metadata' ? metadata : literal(copyPayload(entry, section))]];
  const header = markdown ? `# ${escape(entry.title)}\n\n${data.sourceUrl}\n\n${escape(data.status)}` : `${entry.title}\n${data.sourceUrl}\n${data.status}`;
  const body = blocks.map(([heading, content]) => `${markdown ? '## ' + heading : heading.toUpperCase()}\n\n${content}`).join('\n\n');
  return {filename, mimeType: markdown ? 'text/markdown;charset=utf-8' : 'text/plain;charset=utf-8', content: `${header}\n\n${body}\n\nEND OF EXPORT\n`};

}

export function exportStatus(entry: LibraryEntry) {
  return entry.details?.stage === 'complete' ? 'Collected result' : `INCOMPLETE — ${labels[entry.details?.stage || ''] || 'Details were not collected'}`;
}
export function timestamp(seconds: number) {
  const n = Math.max(0, seconds);
  return `${String(Math.floor(n / 3600)).padStart(2,'0')}:${String(Math.floor(n / 60) % 60).padStart(2,'0')}:${(n % 60).toFixed(3).padStart(6,'0')}`;
}
export function fullExportData(entry: LibraryEntry) {
  const {details, ...videoDetails} = entry;
  const segments = details?.transcript?.segments || [];
  const lastEnd = segments.reduce((end, s) => Math.max(end, s.end), 0);
  const duration = Number(details?.metadata?.duration || entry.duration || 0);
  return {
    schemaVersion: 1, status: exportStatus(entry), sourceUrl: entry.sourceUrl,
    videoDetails, metadata: details?.metadata || null, description: details?.metadata?.description ?? null,
    transcript: details?.transcript || null,
    collection: { transcriptMode: details?.transcriptMode || entry.transcriptMode || 'captions-first', stage: details?.stage || 'not-collected', error: details?.error || null, captionStatus: details?.captionStatus || null, revision: details?.revision ?? null },
    exportIntegrity: { descriptionCharacters: String(details?.metadata?.description || '').length, transcriptCharacters: details?.transcript?.text.length || 0, timestampSegments: segments.length },
    coverage: { segmentCount: segments.length, lastSegmentEnd: lastEnd, videoDuration: duration, trailingGapSeconds: Math.max(0, duration-lastEnd), note: 'Timestamps describe the collected source; silence or missing source captions can leave gaps.' },
  };
}

function fieldRows(value: unknown, path: string[] = []): [string, string][] {
  if (Array.isArray(value) && value.length) return value.flatMap((item, i) => fieldRows(item, [...path, String(i + 1)]));
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, item]) => fieldRows(item, [...path, key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, c => c.toUpperCase())]));
  }
  return [[path.join(' ') || 'Value', Array.isArray(value) ? 'Not available' : display(value)]];
}
