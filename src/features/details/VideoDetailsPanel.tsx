import { useState } from 'react';
import type { LibraryEntry } from '../../types';
import type { TranscriptMode } from '../../types/details';
import { useLibraryStore, retryDetails } from '../../state/library-store';
import { AudioLanguageSelect } from '../../components/ui/AudioLanguageSelect';
import { Button } from '../../components/ui/Button';
import { enqueueDownload } from '../../services/download-manager';
import { triggerBrowserDownload } from '../../services/x-service';

import { buildDetailsExport, copyPayload, detailSections, labels, display, sectionNames } from './copy-payload';
import type { DetailSection, ExportFormat } from './copy-payload';
export function VideoDetailsPanel({ entry }: { entry: LibraryEntry }) {
  const [message,setMessage] = useState(''), [fallback,setFallback] = useState('');
  const [startingCollection, setStartingCollection] = useState(false);
  const [audioLanguage, setAudioLanguage] = useState(entry.audioLanguage ?? 'auto');
  const [format, setFormat] = useState<ExportFormat>('txt');
  const details = entry.details;
  const collecting = !details || !['complete','error','interrupted','not-requested'].includes(details.stage);
  async function copy(section: string) {
    const text = copyPayload(entry, section);
    try { await navigator.clipboard.writeText(text); setMessage('Copied'); setFallback(''); }
    catch { setFallback(text); setMessage('Select and copy the text below.'); }
  }
  async function collectDetails(mode: TranscriptMode) {
    setStartingCollection(true);
    try {
      await enqueueDownload(entry.sourceUrl, 'details', 'best', null, null, true, {
        videoId: entry.videoId, sourceUrl: entry.sourceUrl, title: entry.title, channelName: entry.channelName, thumbnailUrl: entry.thumbnailUrl,
        duration: entry.duration, availableVideoQualities: [],
      }, mode, audioLanguage);
      setMessage('Collection started. Open the newest Library result to follow its progress.');
    } catch { setMessage('Could not start collection. Try again shortly.'); }
    finally { setStartingCollection(false); }
  }
  function save(section: DetailSection) {
    let url: string | undefined;
    try {
      const file = buildDetailsExport(entry, section, format);
      url = URL.createObjectURL(new Blob([file.content], { type: file.mimeType }));
      triggerBrowserDownload(url, file.filename);
      setMessage(`Download started: ${file.filename}`);
    } catch {
      setMessage('Could not prepare the file. Try again or use Copy to keep the text.');
    } finally {
      if (url) { const objectUrl = url; window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60_000); }
    }
  }
  if (!entry.includeDetails) return (
    <div className="mt-3 space-y-2">
      <Button size="sm" variant="secondary" disabled={startingCollection} onClick={() => void collectDetails('captions-first')}>
        {startingCollection ? 'Starting…' : 'Get post text and transcript'}
      </Button>
      {message && <p role="status" className="text-xs text-slate-400">{message}</p>}
    </div>
  );
  return <section className="border-t border-surface-700 p-4 space-y-4 text-sm text-slate-300 break-words">
    <div className="flex flex-wrap gap-2">{['description','metadata','transcript','all'].map(section => <Button key={section} variant="secondary" size="sm" onClick={() => void copy(section)}>Copy {section}</Button>)}</div>
    <div className="flex flex-wrap items-center gap-2">
      <label className="flex items-center gap-2 text-xs text-slate-400">File format
        <select value={format} onChange={e => setFormat(e.target.value as ExportFormat)} className="bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500">
          <option value="txt">Text (.txt)</option><option value="md">Markdown (.md)</option><option value="json">JSON (.json)</option>
        </select>
      </label>
      {detailSections.map(section => <Button key={section} variant="secondary" size="sm" disabled={section === 'all' && collecting} onClick={() => save(section)}>Save {sectionNames[section]}</Button>)}
    </div>
    {!collecting && <div className="flex flex-wrap items-end gap-2">
      <AudioLanguageSelect value={audioLanguage} onChange={setAudioLanguage} />
      <Button size="sm" variant="secondary" disabled={collecting || startingCollection} onClick={() => void collectDetails('audio')}>{startingCollection ? 'Queuing audio…' : 'Transcribe from audio'}</Button>
      <span className="text-xs text-slate-400">Create a new transcript from full audio, keeping this result.</span>
    </div>}
    {collecting && <p className="text-xs text-slate-400">Save All is available when transcript collection finishes. Individual sections can be saved now.</p>}
    <p role="status" className="text-xs text-slate-400">{message || labels[details?.stage || 'queued'] || details?.stage} · {entry.saved ? 'Saved to Library' : 'Not saved to Library'}</p>
    {(entry.transcriptMode === 'audio' || details?.transcriptMode === 'audio') && <p className="text-xs text-slate-400">Transcript source selected: full audio transcription</p>}
    {details?.error && <p role="alert" className="text-amber-300">{details.error}</p>}
    {['error','interrupted'].includes(details?.stage || '') && <Button size="sm" variant="ghost" onClick={() => { void retryDetails(entry.id).catch(e => setMessage(e.message)); }}>Retry transcript</Button>}
    {fallback && <textarea aria-label="Text to copy" readOnly value={fallback} onFocus={e => e.target.select()} className="w-full h-48 bg-surface-950 p-3" />}
    <details open><summary className="cursor-pointer font-medium">Post text</summary><p className="whitespace-pre-wrap mt-3">{details?.metadata ? display(details.metadata.description) : collecting ? 'Getting post text…' : 'Not available'}</p></details>
    <details open><summary className="cursor-pointer font-medium">Transcript</summary>
      <p className="text-xs text-slate-400 mt-2">{details?.transcript ? `${details.transcript.source.replaceAll('-',' ')} · ${details.transcript.language || 'Language unavailable'}` : labels[details?.stage || 'queued']}</p>
      <p className="whitespace-pre-wrap mt-3 leading-relaxed">{details?.transcript?.text}</p>
      {details?.transcript && <details className="mt-3"><summary className="cursor-pointer">Show timestamps</summary>{details.transcript.segments.map((s,i) => <p key={i} className="mt-1"><span className="text-slate-400 tabular-nums">{Math.floor(s.start / 60)}:{String(Math.floor(s.start % 60)).padStart(2,'0')}</span> {s.text}</p>)}</details>}
    </details>
    {details?.metadata && (<details open><summary className="cursor-pointer font-medium">Video details</summary><dl className="mt-3 space-y-2">{Object.entries(details?.metadata || {}).filter(([key]) => key !== 'description').map(([key,value]) => <div key={key}><dt className="text-xs text-slate-400">{key.replace(/([A-Z])/g,' $1')}</dt><dd className="whitespace-pre-wrap">{display(value)}</dd></div>)}</dl></details>)}
  </section>;
}
export function RecentDetails({ downloadId }: { downloadId: string | null }) {
  const entry = useLibraryStore(s => s.entries.find(e => e.id === downloadId && e.includeDetails));
  const error = useLibraryStore(s => s.storageError);
  if (!entry && !error) return null;
  return <div className="max-w-3xl mx-auto mt-6 space-y-4">
    {error && <p role="alert" className="text-sm text-amber-300">{error}</p>}
    {entry && <article key={entry.id} className="bg-surface-900 border border-surface-700 rounded-lg overflow-hidden"><h2 className="font-semibold text-white p-4">{entry.title}</h2><VideoDetailsPanel entry={entry} /></article>}
  </div>;
}
