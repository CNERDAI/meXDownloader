import { xGate, upstreamError } from './x-reliability.js';
import { spawn } from 'node:child_process';
import { readFile, writeFile, readdir, unlink, stat } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { availableParallelism } from 'node:os';

const children = new Set();
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => {
  for (const child of children) child.kill('SIGTERM');
  process.exit(0);
});
export function run(binary, args, timeout = 120000, env = process.env, captureStderr = false) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, args, { env });
    children.add(child);
    let output = '', stderr = '';
    const timer = setTimeout(() => { child.kill('SIGKILL'); reject(new Error('Processing timed out. Please retry.')); }, timeout);
    child.stdout?.on('data', d => { output = (output + d).slice(-2000000); });
    if (captureStderr) child.stderr?.on('data', d => { output = (output + d).slice(-2000000); });
    child.stderr?.on('data', d => { stderr = (stderr+d).slice(-8000); }); // Classify failures without exposing signed URLs or credentials.
    child.on('error', () => { clearTimeout(timer); children.delete(child); reject(new Error('Required processing executable is unavailable.')); });
    child.on('close', code => {
      clearTimeout(timer); children.delete(child);
      if (code === 0) resolve(output); else reject(upstreamError(stderr));
    });
  });
}
const number = v => Number.isFinite(v) ? v : null;
export function metadata(info, job) {
  return {
    title: info.title || job.videoId, videoId: job.videoId,
    sourceUrl: job.sourceUrl,
    channel: info.channel || info.uploader || null, channelUrl: info.channel_url || null,
    description: info.description ?? null, views: number(info.view_count), likes: number(info.like_count),
    comments: number(info.comment_count), publishedAt: info.upload_date?.replace(/^(\d{4})(\d{2})(\d{2})$/, '$1-$2-$3') || null,
    duration: number(info.duration), tags: info.tags || [], categories: info.categories || [],
    chapters: (info.chapters || []).map(c => ({ title: c.title, start: c.start_time, end: c.end_time })),
    license: info.license || null, capturedAt: new Date().toISOString(),
    format: job.format, quality: job.format === 'details' ? null : job.mergeQuality || job.audioQuality,
    sourceWidth: number(info.width), sourceHeight: number(info.height), sourceFps: number(info.fps),
  };
}
export function chooseCaption(info) {
  const original = info.language?.split(/[-_]/u)[0];
  const tracks = [];
  for (const [kind, values] of [['creator-captions', info.subtitles], ['automatic-captions', info.automatic_captions]]) {
    for (const [language, formats] of Object.entries(values || {})) {
      if (language === 'live_chat' || language.includes('-') && !language.endsWith('-orig') && kind === 'automatic-captions') continue;
      const usable = formats.filter(f => !/[?&]tlang=/.test(f.url || ''));
      if (!usable.length) continue;
      const same = original && language.split(/[-_]/u)[0] === original;
      if (original && !same) continue;
      tracks.push({ kind, language, formats: usable, score: (kind === 'creator-captions' ? 10 : 0) + (language.endsWith('-orig') ? 4 : 0) + (language === 'en' ? 1 : 0) });
    }
  }
  return tracks.sort((a,b) => b.score - a.score)[0] || null;
}
const clean = text => text.replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
export function normalizeSegments(segments) {
  const out = [];
  let previousCue;
  for (const s of segments) {
    let text = clean(s.text || '');
    const raw = text;
    const previous = previousCue;
    if (previous && (s.start < previous.end || (s.rolling && s.start <= previous.end + 0.02))) {
      const a = previous.text.split(/\s+/), b = text.split(/\s+/);
      for (let n = Math.min(a.length, b.length, s.carryCount ?? b.length); n > 0; n--) {
        if (a.slice(-n).join(' ') === b.slice(0,n).join(' ')) { text = b.slice(n).join(' '); break; }
      }
    }
    previousCue = { text: raw, start: s.start, end: s.end };
    if (text && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end >= s.start) out.push({ start: s.start, end: s.end, text });
  }
  return out;
}
export function parseCaptions(content, ext) {
  let segments;
  if (ext === 'json3') {
    segments = (JSON.parse(content).events || []).filter(e => e.segs).map(e => ({ start: e.tStartMs / 1000, end: (e.tStartMs + (e.dDurationMs || 0)) / 1000, text: e.segs.map(s => s.utf8 || '').join('') }));
  } else {
    const time = v => v.split(':').reduce((n,p) => n * 60 + Number(p.replace(',', '.')), 0);
    const rolling = /<(?:\d{2}:)?\d{2}:\d{2}\.\d{3}>/.test(content);
    segments = content.split(/\r?\n\r?\n/).flatMap(block => {
      const lines = block.split(/\r?\n/), i = lines.findIndex(l => l.includes(' --> '));
      if (i < 0) return [];
      const [start,end] = lines[i].split(' --> ');
      const text = lines.slice(i+1).join(' ');
      const firstTimestamp = text.search(/<(?:\d{2}:)?\d{2}:\d{2}\.\d{3}>/);
      const prefix = firstTimestamp < 0 ? null : clean(text.slice(0, firstTimestamp));
      return [{ start: time(start), end: time(end.split(' ')[0]), text, rolling, carryCount: prefix === null ? undefined : prefix ? prefix.split(/\s+/).length : 0 }];
    });
  }
  return normalizeSegments(segments).filter(s => Number.isFinite(s.start) && Number.isFinite(s.end));
}
export const whisperHealth = () => ({ ready: existsSync(process.env.WHISPER_BINARY || '/usr/local/bin/whisper-cli') && existsSync(process.env.WHISPER_MODEL || '/opt/whisper/ggml-small.bin'), engine: 'whisper.cpp 1.9.5', model: 'small' });
let active = false;
const queue = [];
export const transcriptionQueue = () => ({ active: Number(active), waiting: queue.length });
function serialized(action) {
  return new Promise((resolve,reject) => { queue.push({ action, resolve, reject }); drain(); });
}
async function drain() {
  if (active || !queue.length) return;
  active = true;
  const item = queue.shift();
  try { item.resolve(await item.action()); } catch (e) { item.reject(e); }
  finally { active = false; drain(); }
}
async function detectAudioLanguage(wav, context, whisper, threads) {
  const model = process.env.WHISPER_LANGUAGE_MODEL || '/opt/whisper/ggml-tiny.bin';
  if (!existsSync(model)) return 'auto';

  const samples = [];
  try {
    const duration = Number(await run(context.ffprobe, [
      '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', wav,
    ], 15000));
    if (!Number.isFinite(duration) || duration < 60) return 'auto';

    // Whisper's language detection starts at the beginning of each input file.
    const lastStart = duration - 30;
    for (const [index, start] of [0, lastStart / 2, lastStart].entries()) {
      const sample = `${context.base}-language-${index}.wav`;
      samples.push(sample);
      await run(context.ffmpeg, [
        '-nostdin', '-v', 'error', '-y', '-ss', start.toFixed(2), '-i', wav,
        '-t', '30', '-c:a', 'copy', sample,
      ], 15000);
    }

    const output = await run(whisper, [
      '-m', model, '-t', threads, '--detect-language', ...samples.flatMap(sample => ['-f', sample]),
    ], 45000, process.env, true);
    const votes = new Map();
    for (const [, language, probability] of output.matchAll(/auto-detected language: ([a-z]{2,3}) \(p = ([\d.]+)\)/gu)) {
      const confidence = Number(probability);
      if (confidence >= 0.55 && confidence <= 1) votes.set(language, (votes.get(language) || 0) + 1);
    }
    return [...votes].find(([, count]) => count >= 2)?.[0] || 'auto';
  } catch {
    // Auto-detection with the primary model is still available when sampling fails.
    return 'auto';
  } finally {
    await Promise.allSettled(samples.map(sample => unlink(sample)));
  }
}

export async function enrich(job, info, context) {
  const update = (stage, extra = {}) => { job.details = { ...job.details, stage, ...extra }; job.detailsRevision++; };
  const forceAudio = job.transcriptMode === 'audio';
  update(forceAudio ? 'waiting-to-transcribe' : 'fetching-captions', { error: null, transcriptMode: forceAudio ? 'audio' : 'captions-first' });
  const track = forceAudio ? null : chooseCaption(info);
  let captionStatus = forceAudio ? 'skipped-audio-selected' : track ? 'retrieval-failed' : 'not-listed';
  if (track) {
    const knownFormats = track.formats.map(format => format.ext || format.url?.match(/\.(vtt|srt|json3)(?:[?#]|$)/u)?.[1]);
    const formats = [...new Set([...knownFormats.filter(ext => ['vtt', 'srt', 'json3'].includes(ext)), 'srt', 'vtt', 'json3'])];
    for (const ext of formats) {
      try {
        const infoPath = `${context.base}-info.json`;
        await writeFile(infoPath, JSON.stringify(info), {mode:0o600});
        await xGate(() => run(context.binary, [...context.args, '--skip-download', '--force-overwrites', '--no-playlist', track.kind === 'creator-captions' ? '--write-subs' : '--write-auto-subs', '--sub-langs', track.language.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&'), '--sub-format', ext, '--retries', '1', '--socket-timeout', '20', '--sleep-requests', '0.75', '--sleep-subtitles', '5', '--retry-sleep', 'http:5', '--output', `${context.base}.%(ext)s`, '--load-info-json', infoPath], 120000, context.env));
        const files = await readdir(context.dir);
        const name = files.find(f => f.startsWith(context.prefix + '.') && f.endsWith('.' + ext));
        if (!name) continue;
        captionStatus = 'empty-or-malformed';
        const segments = parseCaptions(await readFile(`${context.dir}/${name}`, 'utf8'), ext);
        if (!segments.length) { captionStatus = 'empty-or-malformed'; continue; }
        update('complete', { captionStatus: 'retrieved', transcript: { source: track.kind, language: track.language, text: segments.map(s=>s.text).join(' '), segments } });
        return;
      } catch (error) { if (error.status === 429) { captionStatus = 'rate-limited'; throw error; } /* Alternate format, then audio fallback. */ }
    }
  }
  update('waiting-to-transcribe', { captionStatus });
  await serialized(async () => {
    update('transcribing');
    if (!whisperHealth().ready) throw new Error('Audio transcription is unavailable on this server. Metadata is saved; retry after the transcription engine is configured.');
    const wav = `${context.base}.wav`;
    let mediaPath = job.filePath;
    const deadline = Math.max(600000, (info.duration || 0) * 6000);
    try {
      if (!mediaPath && context.prepareAudio) {
        update('fetching-audio');
        mediaPath = await context.prepareAudio();
        update('transcribing');
      }
      const probe = JSON.parse(await run(context.ffprobe, ['-v','quiet','-show_streams','-of','json',mediaPath]));
      if (!probe.streams?.some(s => s.codec_type === 'audio')) throw new Error('This download has no audio track.');
      await run(context.ffmpeg, ['-nostdin','-y','-i',mediaPath,'-vn','-ar','16000','-ac','1','-c:a','pcm_s16le',wav], deadline);
      const volume = await run(context.ffmpeg, ['-nostdin','-i',wav,'-af','volumedetect','-f','null','-'], deadline, process.env, true);
      const peak = volume.match(/max_volume:\s*(-?[\d.]+|\-inf) dB/);
      if (peak && (peak[1] === '-inf' || Number(peak[1]) <= -90)) throw new Error('No speech was detected in the downloaded audio (silent recording).');
      const whisper = process.env.WHISPER_BINARY || '/usr/local/bin/whisper-cli';
      const threads = String(Math.min(4, availableParallelism()));
      const requestedLanguage = job.audioLanguage || 'auto';
      const language = requestedLanguage === 'auto'
        ? await detectAudioLanguage(wav, context, whisper, threads)
        : requestedLanguage;
      await run(whisper, [
        '-m', process.env.WHISPER_MODEL || '/opt/whisper/ggml-small.bin',
        '-f', wav, '-l', language, '-t', threads, '-oj', '-of', `${context.base}-transcript`,
      ], deadline);
      const result = JSON.parse(await readFile(`${context.base}-transcript.json`, 'utf8'));
      const segments = normalizeSegments((result.transcription || []).map(s => ({ start: s.offsets.from / 1000, end: s.offsets.to / 1000, text: s.text })));
      if (!segments.length || !segments.some(s => /[\p{L}\p{N}]/u.test(s.text.replace(/\[[^\]]*\]/g, '')))) throw new Error('No speech was detected in the downloaded audio.');
      update('complete', { transcript: { source: 'audio-transcription', language: result.result?.language || null, text: segments.map(s=>s.text).join(' '), segments } });
    } finally {
      await unlink(wav).catch(()=>{});
      if (context.prepareAudio && mediaPath) await unlink(mediaPath).catch(()=>{});
    }
  });
  if (job.filePath) job.details.metadata.fileSize = (await stat(job.filePath)).size;
}
