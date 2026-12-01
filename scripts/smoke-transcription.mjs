// Run inside a candidate/live application container after copying the reference WAV to /tmp.
import { enrich } from '/app/server/lib/details.js';
const job = { transcriptMode: 'audio', videoId: 'reference-jfk', filePath: '/tmp/acceptance-jfk.wav', detailsRevision: 0, details: { metadata: {} } };
const started = Date.now();
await enrich(job, { duration: 11, subtitles: { en: [{url:'https://example.invalid/should-not-fetch'}] } }, { base: '/tmp/acceptance-jfk-result', prefix: 'acceptance-jfk-result', dir: '/tmp', ffmpeg: 'ffmpeg', ffprobe: 'ffprobe' });
const transcript = job.details.transcript;
if (transcript.source !== 'audio-transcription' || !transcript.text.toLowerCase().includes('ask not') || !transcript.text.toLowerCase().includes('your country')) throw new Error('Reference transcription did not match expected speech');
console.log(JSON.stringify({ source: transcript.source, language: transcript.language, elapsedMs: Date.now()-started, segments: transcript.segments, text: transcript.text }));
