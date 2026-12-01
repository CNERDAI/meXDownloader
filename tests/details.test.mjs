import { test } from 'node:test';
import assert from 'node:assert/strict';
import { metadata, chooseCaption, parseCaptions, normalizeSegments } from '../server/lib/details.js';
test('metadata preserves unknown counts and excludes signed URLs and credentials', () => {
  const m = metadata({ title: 'Example', view_count: 0, upload_date: '20260102', url: 'secret', cookies: 'secret' }, { videoId: 'abcdefghijk', format: 'mp4' });
  assert.equal(m.views, 0); assert.equal(m.likes, null); assert.equal(m.publishedAt, '2026-01-02');
  assert.equal(m.url, undefined); assert.equal(m.cookies, undefined);
});
test('original-language creator captions take precedence over automatic and translated tracks', () => {
  const track = chooseCaption({ language: 'fr', subtitles: { en: [{url:'x'}], fr: [{url:'x'}] }, automatic_captions: { fr: [{url:'x'}] } });
  assert.equal(track.kind, 'creator-captions'); assert.equal(track.language, 'fr');
  assert.equal(chooseCaption({ automatic_captions: { en: [{url:'https://example.com?tlang=en'}], live_chat: [{url:'x'}] } }), null);
});
test('JSON3 rolling overlap is removed but later repeated speech is preserved', () => {
  const result = parseCaptions(JSON.stringify({ events: [
    {tStartMs:0,dDurationMs:2000,segs:[{utf8:'Hello world'}]},
    {tStartMs:1000,dDurationMs:2000,segs:[{utf8:'Hello world again'}]},
    {tStartMs:4000,dDurationMs:1000,segs:[{utf8:'Hello world again'}]},
  ]}), 'json3');
  assert.deepEqual(result.map(s=>s.text), ['Hello world','again','Hello world again']);
});
test('VTT preserves beginning and ending and removes inline formatting', () => {
  const result = parseCaptions('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\n<b>First</b> &amp; next\n\n00:01:00.000 --> 00:01:03.000\nLast sentence\n', 'vtt');
  assert.equal(result[0].text, 'First & next'); assert.equal(result[1].end, 63);
  assert.deepEqual(normalizeSegments([{start:0,end:1,text:''}]), []);
});

import { mkdtemp, writeFile, chmod, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { enrich } from '../server/lib/details.js';
test('creator caption workflow returns full transcript without invoking audio tools', async () => {
  const dir=await mkdtemp(join(tmpdir(),'mexdl-test-'));
  try {
    const binary=join(dir,'captions.mjs');
    await writeFile(binary, `#!${process.execPath}\nimport{writeFileSync}from'node:fs';const a=process.argv;const out=a[a.indexOf('--output')+1].replace('%(ext)s','en.json3');writeFileSync(out,JSON.stringify({events:[{tStartMs:0,dDurationMs:1000,segs:[{utf8:'First sentence.'}]},{tStartMs:300000,dDurationMs:1000,segs:[{utf8:'Last sentence.'}]}]}));`);
    await chmod(binary,0o755);
    const job={videoId:'abcdefghijk',detailsRevision:0,details:{metadata:{}}};
    await enrich(job,{language:'en',subtitles:{en:[{url:'https://example.test/subtitle.json3'}]}},{binary,args:[],base:join(dir,'output'),dir,prefix:'output',env:process.env,ffmpeg:'/does-not-exist'});
    assert.equal(job.details.stage,'complete');
    assert.equal(job.details.transcript.source,'creator-captions');
    assert.equal(job.details.transcript.text,'First sentence. Last sentence.');
  } finally { await rm(dir,{recursive:true,force:true}); }
});
test('caption download failure is distinct from missing captions and preserves metadata on fallback failure', async () => {
  const job={videoId:'abcdefghijk',detailsRevision:0,details:{metadata:{title:'Preserved'}}};
  const saved=process.env.WHISPER_BINARY;process.env.WHISPER_BINARY='/unavailable';
  try {
    await assert.rejects(enrich(job,{subtitles:{en:[{url:'x'}]}},{binary:'/unavailable',args:[],dir:tmpdir(),prefix:'none',base:join(tmpdir(),'none')}),/unavailable/);
    assert.equal(job.details.captionStatus,'retrieval-failed');
    assert.equal(job.details.metadata.title,'Preserved');
  } finally { if(saved===undefined) delete process.env.WHISPER_BINARY; else process.env.WHISPER_BINARY=saved; }
});

test('release launcher preserves environment, read-only mounts and resource limits without running Docker', async () => {
  const dir=await mkdtemp(join(tmpdir(),'mexdl-release-test-'));
  try {
    const snapshot=join(dir,'snapshot.json');
    await writeFile(snapshot,JSON.stringify([{Config:{Env:['EXISTING_PROXY=fixture-value','PORT=old']},Mounts:[{Type:'bind',Source:'/config',Destination:'/etc/yt-dlp',RW:false}],HostConfig:{Memory:2000000000,NanoCpus:2000000000}}]));
    const {execFileSync}=await import('node:child_process');
    const script=`import runpy,subprocess,sys,json\nsubprocess.run=lambda args,**kwargs: print(json.dumps(args))\nsys.argv=['script',sys.argv[1],'candidate','new-image','existing-network','3001','no','v1.2.0']\nrunpy.run_path('scripts/run-release-container.py',run_name='__main__')`;
    const args=JSON.parse(execFileSync('python3',['-c',script,snapshot],{encoding:'utf8'}));
    assert.ok(args.includes('EXISTING_PROXY=fixture-value')); assert.ok(args.includes('PORT=3000'));
    assert.ok(args.includes('type=bind,src=/config,dst=/etc/yt-dlp,readonly')); assert.ok(args.includes('2000000000'));
    assert.equal(args.at(-1),'new-image');
  } finally { await rm(dir,{recursive:true,force:true}); }
});

test('digital silence is rejected before Whisper can hallucinate speech', async t => {
  const {spawnSync}=await import('node:child_process');
  if(spawnSync('ffmpeg',['-version']).status!==0) return t.skip('FFmpeg unavailable');
  const dir=await mkdtemp(join(tmpdir(),'mexdl-silence-test-'));
  const oldBinary=process.env.WHISPER_BINARY,oldModel=process.env.WHISPER_MODEL;
  try {
    const binary=join(dir,'must-not-run'); await writeFile(binary,'not executable');
    process.env.WHISPER_BINARY=binary;process.env.WHISPER_MODEL=binary;
    const audio=join(dir,'source.wav');
    assert.equal(spawnSync('ffmpeg',['-nostdin','-y','-f','lavfi','-i','anullsrc=r=16000:cl=mono','-t','1',audio]).status,0);
    await assert.rejects(enrich({filePath:audio,detailsRevision:0,details:{metadata:{}}},{duration:1},{base:join(dir,'out'),dir,prefix:'out',ffmpeg:'ffmpeg',ffprobe:'ffprobe'}),/No speech/);
  } finally {
    if(oldBinary===undefined)delete process.env.WHISPER_BINARY;else process.env.WHISPER_BINARY=oldBinary;
    if(oldModel===undefined)delete process.env.WHISPER_MODEL;else process.env.WHISPER_MODEL=oldModel;
    await rm(dir,{recursive:true,force:true});
  }
});

test('X VTT rolling display cues at adjacent boundaries do not duplicate carried lines or erase timed repeats', () => {
  const segments=parseCaptions(`WEBVTT\n\n00:00:00.400 --> 00:00:01.990\nDo<00:00:00.560><c> you</c><00:00:00.719><c> want</c><00:00:00.880><c> to</c><00:00:01.040><c> ride?</c>\n\n00:00:01.990 --> 00:00:02.000\nDo you want to ride?\n\n00:00:02.000 --> 00:00:05.000\nDo you want to ride?\nDo<00:00:02.560><c> you</c><00:00:02.719><c> want</c><00:00:02.880><c> to</c><00:00:03.040><c> ride?</c>\n`, 'vtt');
  assert.equal(segments.map(s=>s.text).join(' '),'Do you want to ride? Do you want to ride?');
});
