import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, chmod, access } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { enrich, metadata } from '../server/lib/details.js';
const missing = path => assert.rejects(access(path));
async function executable(dir, name, body) {
  const path = join(dir,name+'.mjs'); await writeFile(path, `#!${process.execPath}\n${body}`); await chmod(path,0o755); return path;
}
test('details-only captions finish without preparing media or claiming a media size', async () => {
  const dir=await mkdtemp(join(tmpdir(),'mexdl-details-caption-'));
  const binary=await executable(dir,'captions',`import{writeFileSync}from'node:fs';const a=process.argv;writeFileSync(a[a.indexOf('--output')+1].replace('%(ext)s','en.json3'),JSON.stringify({events:[{tStartMs:0,dDurationMs:1000,segs:[{utf8:'Fast captions.'}]}]}));`);
  const job={videoId:'abcdefghijk',format:'details',detailsRevision:0,details:{metadata:metadata({title:'Example',description:'Ready to read'}, {videoId:'abcdefghijk',format:'details'})}};
  await enrich(job,{subtitles:{en:[{url:'x'}]}},{binary,args:[],env:process.env,dir,prefix:'output',base:join(dir,'output'),prepareAudio:()=>assert.fail('Captions must not download audio')});
  assert.equal(job.details.transcript.text,'Fast captions.');assert.equal(job.details.metadata.description,'Ready to read');assert.equal(job.details.metadata.quality,null);assert.equal(job.details.metadata.fileSize,undefined);assert.equal(job.filePath,undefined);
});
test('forced audio ignores available captions and cleans temporary audio/WAV on success and failure', async () => {
  const dir=await mkdtemp(join(tmpdir(),'mexdl-details-audio-'));
  const model=join(dir,'model');await writeFile(model,'fixture');
  const whisper=await executable(dir,'whisper',`import{writeFileSync}from'node:fs';const a=process.argv;writeFileSync(a[a.indexOf('-of')+1]+'.json',JSON.stringify({result:{language:a[a.indexOf('-l')+1]},transcription:[{offsets:{from:0,to:1000},text:'Generated from audio.'}]}));`);
  const ffprobe=await executable(dir,'probe',`console.log(JSON.stringify({streams:[{codec_type:'audio'}]}));`);
  const ffmpeg=await executable(dir,'ffmpeg',`import{writeFileSync}from'node:fs';if(process.argv.includes('volumedetect'))console.error('max_volume: -3 dB');else writeFileSync(process.argv.at(-1),'wav');`);
  const savedBinary=process.env.WHISPER_BINARY,savedModel=process.env.WHISPER_MODEL;process.env.WHISPER_BINARY=whisper;process.env.WHISPER_MODEL=model;
  try {
    for (const fail of [false,true]) {
      const base=join(dir,fail?'failure':'success'),audio=base+'.m4a';let calls=0;
      const job={transcriptMode:'audio',audioLanguage:'fr',videoId:'abcdefghijk',format:'details',detailsRevision:0,details:{metadata:{description:'Retained'}}};
      const work=enrich(job,{subtitles:{en:[{url:'https://example.invalid/must-not-fetch'}]}}, {binary:'/must-not-run-caption-extraction',base,dir,prefix:'output',ffprobe:fail?'/unavailable':ffprobe,ffmpeg,prepareAudio:async()=>{calls++;await writeFile(audio,'audio');return audio;}});
      if(fail) await assert.rejects(work,/unavailable/);else {await work;assert.equal(job.details.transcript.source,'audio-transcription');assert.equal(job.details.transcript.language,'fr');assert.equal(job.details.transcript.text,'Generated from audio.');}
      assert.equal(job.details.captionStatus,'skipped-audio-selected');assert.equal(job.details.transcriptMode,'audio');assert.equal(calls,1);assert.equal(job.filePath,undefined);assert.equal(job.details.metadata.description,'Retained');await missing(audio);await missing(base+'.wav');
    }
  } finally {
    if(savedBinary===undefined)delete process.env.WHISPER_BINARY;else process.env.WHISPER_BINARY=savedBinary;
    if(savedModel===undefined)delete process.env.WHISPER_MODEL;else process.env.WHISPER_MODEL=savedModel;
  }
});

test('Auto-detect uses agreement across audio samples and falls back when they disagree', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'mexdl-language-'));
  t.after(async () => {
    const { rm } = await import('node:fs/promises');
    await rm(dir, { recursive: true, force: true });
  });
  const model = join(dir, 'model');
  await writeFile(model, 'fixture');
  const whisper = await executable(dir, 'whisper', `
    import { writeFileSync } from 'node:fs';
    import assert from 'node:assert/strict';
    const args = process.argv;
    if (args.includes('--detect-language')) {
      assert.equal(args.filter(a => a === '-f').length, 3);
      for (const language of process.env.TEST_AUDIO_VOTES.split(',')) {
        console.error('auto-detected language: ' + language + ' (p = 0.700000)');
      }
    } else {
      const language = args[args.indexOf('-l') + 1];
      writeFileSync(args[args.indexOf('-of') + 1] + '.json', JSON.stringify({
        result: { language }, transcription: [{ offsets: { from: 0, to: 1000 }, text: 'Speech sample.' }],
      }));
    }`);
  const ffprobe = await executable(dir, 'probe', `
    console.log(process.argv.includes('-show_entries') ? '93.5' : JSON.stringify({ streams: [{ codec_type: 'audio' }] }));
  `);
  const ffmpeg = await executable(dir, 'ffmpeg', `
    import { writeFileSync } from 'node:fs';
    if (process.argv.includes('volumedetect')) console.error('max_volume: -3 dB');
    else writeFileSync(process.argv.at(-1), 'wav');
  `);
  const env = { WHISPER_BINARY: whisper, WHISPER_MODEL: model, WHISPER_LANGUAGE_MODEL: model, TEST_AUDIO_VOTES: '' };
  const saved = Object.fromEntries(Object.keys(env).map(key => [key, process.env[key]]));
  Object.assign(process.env, env);
  try {
    for (const [votes, expected] of [['en,en,cy', 'en'], ['fr,cy,fr', 'fr'], ['en,cy,fr', 'auto']]) {
      process.env.TEST_AUDIO_VOTES = votes;
      const base = join(dir, expected);
      const job = { audioLanguage: 'auto', format: 'details', detailsRevision: 0, details: { metadata: {} } };
      await enrich(job, {}, { base, dir, ffprobe, ffmpeg, prepareAudio: async () => {
        const audio = base + '.m4a';
        await writeFile(audio, 'audio');
        return audio;
      }});
      assert.equal(job.details.transcript.language, expected);
      for (const index of [0, 1, 2]) await missing(`${base}-language-${index}.wav`);
    }
  } finally {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
