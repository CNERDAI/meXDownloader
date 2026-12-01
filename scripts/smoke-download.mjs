#!/usr/bin/env node

const baseUrl = (process.argv[2] || 'http://127.0.0.1:3030').replace(/\/$/u, '');
const expectedAppVersion = process.argv[3] || null;
const testUrl = process.env.SMOKE_VIDEO_URL || 'https://x.com/Rainmaker1973/status/2127356976665620787/video/1';
const format = process.env.SMOKE_FORMAT || 'm4a';
const jsonPost = body => ({ method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const maxWaitMs = Number.parseInt(process.env.SMOKE_MAX_WAIT_MS || '120000', 10);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function fetchJson(path, init) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...init,
    signal: AbortSignal.timeout(path === '/api/x/info' ? 90_000 : 15_000),
  }).catch(error => { throw new Error(`${path}: ${error.message}`); });
  const text = await response.text();
  let body = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    throw new Error(`${path} returned invalid JSON (${response.status}): ${text.slice(0, 300)}`);
  }
  if (!response.ok) {
    throw new Error(`${path} failed (${response.status}): ${body.error || text}`);
  }
  return body;
}

function assertFreshYtDlp(version) {
  const match = String(version || '').match(/^(\d{4})\.(\d{2})\.(\d{2})/u);
  assert(match, `health returned an invalid yt-dlp version: ${version}`);
  const releaseTime = Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  const ageDays = Math.floor((Date.now() - releaseTime) / 86_400_000);
  assert(ageDays <= 90, `yt-dlp ${version} is ${ageDays} days old`);
}

async function waitForJob(jobId) {
  const deadline = Date.now() + maxWaitMs;
  let lastStatus = 'unknown';
  while (Date.now() < deadline) {
    const status = await fetchJson(`/api/x/jobs/${encodeURIComponent(jobId)}/status`);
    lastStatus = status.status || lastStatus;
    if (status.status === 'ready') return;
    if (status.status === 'error') throw new Error(status.error || 'download job failed');
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error(`download job timed out after ${maxWaitMs}ms (last status: ${lastStatus})`);
}

try {
  const health = await fetchJson('/api/health');
  assert(health.status === 'ok', `unexpected health status: ${health.status}`);
  assert(health.ffmpegOk === true, `ffmpeg is not healthy: ${health.ffmpegDetail || 'unknown'}`);
  assertFreshYtDlp(health.ytdlpVersion);
  if (expectedAppVersion) {
    assert(
      health.appVersion === expectedAppVersion,
      `expected app ${expectedAppVersion}, received ${health.appVersion}`,
    );
  }

  const info = await fetchJson('/api/x/info', jsonPost({ url: testUrl }));
  assert(info.videoId && info.sourceUrl, 'metadata response did not identify the video');

  const started = await fetchJson('/api/x/jobs', jsonPost({
    url: info.sourceUrl,
    format,
    quality: 'best',
    includeDetails: process.env.SMOKE_DETAILS === '1',
  }));
  assert(started.jobId, 'download start did not return a job id');
  await waitForJob(started.jobId);

  const fileResponse = await fetch(
    `${baseUrl}/api/x/jobs/${encodeURIComponent(started.jobId)}/file`,
    { signal: AbortSignal.timeout(30_000) },
  );
  assert(fileResponse.ok, `download file failed with HTTP ${fileResponse.status}`);
  const file = await fileResponse.arrayBuffer();
  assert(file.byteLength >= 1_000, `downloaded test file is too small (${file.byteLength} bytes)`);

  if (process.env.SMOKE_DETAILS === '1') {
    assert(health.transcription?.ready, 'transcription engine/model is not ready');
    const deadline = Date.now() + Math.max(maxWaitMs, 600000);
    let details;
    do {
      details = await fetchJson(`/api/x/jobs/${encodeURIComponent(started.jobId)}/details`);
      if (details.stage === 'error') throw new Error(details.error || 'enrichment failed');
      if (details.stage === 'complete') break;
      await new Promise(resolve => setTimeout(resolve, 1000));
    } while (Date.now() < deadline);
    assert(details.stage === 'complete' && details.transcript?.text?.trim(), 'complete transcript was not produced');
    assert(details.metadata?.videoId === info.videoId, 'details video identity mismatch');
    console.log(`[smoke-details] source=${details.transcript.source} language=${details.transcript.language} characters=${details.transcript.text.length}`);
  }
  assert(fileResponse.headers.get('content-disposition')?.includes('.' + format), 'download extension does not match selected format');
  if (process.env.SMOKE_OUTPUT) {
    const { writeFile } = await import('node:fs/promises');
    await writeFile(process.env.SMOKE_OUTPUT, Buffer.from(file));
  }
  assert((await fetch(`${baseUrl}/api/x/jobs/${started.jobId}/complete`, { method: 'POST' })).ok, 'completion acknowledgement failed');
  console.log(
    `[smoke-download] passed app=${health.appVersion} yt-dlp=${health.ytdlpVersion} video=${info.videoId} bytes=${file.byteLength}`,
  );
} catch (error) {
  console.error(`[smoke-download] failed: ${error?.message || error}`);
  process.exit(1);
}
