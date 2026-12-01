import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';
const source = await readFile(new URL('../src/features/details/copy-payload.ts', import.meta.url), 'utf8');
const js = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const { buildDetailsExport, copyPayload, detailSections } = await import('data:text/javascript;base64,' + Buffer.from(js).toString('base64'));
const text = 'Beginning. ' + 'middle '.repeat(100000) + 'Ending.';
const entry = { title: 'Example Video', videoId: 'abcdefghijk', sourceUrl: 'https://x.com/Rainmaker1973/status/2127356976665620787/video/1', details: { stage: 'complete', metadata: { description: 'Paragraph one\n\nParagraph two', views: 0, likes: null, tags: ['a','b'], chapters: [{title:'Start'}] }, transcript: { text, source: 'creator-captions', language: 'en', segments:[{start:0,end:1.25,text:'First segment.'},{start:7200.123,end:7203,text:'Final segment.'}] } } };
test('all section/format exports retain complete payloads with correct names and MIME types', () => {
  for (const section of detailSections) {
    const plain = buildDetailsExport(entry, section, 'txt');
    if (section === 'all' || section === 'transcript') assert.ok(plain.content.includes(text)); else if(section === 'description') assert.ok(plain.content.includes(copyPayload(entry, section))); else assert.ok(plain.content.includes('Views: 0'));
    assert.equal(plain.filename, `Example Video - ${section[0].toUpperCase()+section.slice(1)}.txt`);
    assert.equal(plain.mimeType, 'text/plain;charset=utf-8');
    const md = buildDetailsExport(entry, section, 'md');
    assert.ok(md.content.startsWith('# Example Video\n\nhttps://x.com/Rainmaker1973/status/2127356976665620787/video/1'));
    assert.equal(md.mimeType, 'text/markdown;charset=utf-8');
    assert.ok(md.filename.endsWith('.md'));
    if (section === 'transcript' || section === 'all') {
      assert.ok(md.content.includes(text)); assert.ok(md.content.includes('creator-captions')); assert.ok(md.content.includes('**Language:** en'));
    }
    if (section === 'description' || section === 'all') assert.ok(md.content.includes('Paragraph one\n\nParagraph two'));
    if (section === 'metadata' || section === 'all') {
      assert.ok(md.content.includes('**Views:** 0')); assert.ok(md.content.includes('**Likes:** Not available')); assert.ok(md.content.includes('Start'));
    }
  }
});
test('missing, processing, and failed transcripts retain status without starting work', () => {
  for (const details of [undefined, {stage:'transcribing'}, {stage:'error',error:'Please retry'}]) {
    const item = {...entry, details};
    for (const format of ['txt','md']) {
      const result = buildDetailsExport(item,'all',format).content;
      assert.ok(result.includes(copyPayload(item,'transcript')));
      assert.ok(buildDetailsExport(item,'description',format).content.includes('Not available'));
      assert.ok(buildDetailsExport(item,'metadata',format).content.includes('Not available'));
    }
  }
});
test('portable filenames sanitize titles, preserve Unicode, trim suffixes and fall back to ID', () => {
  const name = title => buildDetailsExport({...entry,title},'transcript','txt').filename;
  assert.equal(name('A/B\\C:D*E?F"G<H>I|J\u0000. '), 'ABCDEFGHIJ - Transcript.txt');
  assert.equal(name(' <>:"/\\|?*... '), 'abcdefghijk - Transcript.txt');
  assert.equal(name('😀'.repeat(125)), '😀'.repeat(120)+' - Transcript.txt');
  assert.equal(name('x'.repeat(119)+'.z'), 'x'.repeat(119)+' - Transcript.txt');
});

test('Save All includes the entire entry, nested metadata, transcript and first/last timestamps in all formats', () => {
 const item={...entry,duration:7205,channelName:'Channel',format:'details',details:{...entry.details,metadata:{...entry.details.metadata,nested:{last:'SENTINEL'}},transcript:{...entry.details.transcript,text:text+' LAST WORD'}}};
 for(const format of ['txt','md','json']) {
  const file=buildDetailsExport(item,'all',format);
  assert.ok(file.content.includes('SENTINEL'));assert.ok(file.content.includes('LAST WORD'));assert.ok(file.content.includes('Final segment.'));assert.ok(file.content.includes('Channel'));
  if(format==='json'){const data=JSON.parse(file.content);assert.deepEqual(data.transcript,item.details.transcript);assert.deepEqual(data.metadata,item.details.metadata);assert.equal(data.videoDetails.duration,7205);assert.equal(data.coverage.segmentCount,2);}
  else {assert.ok(file.content.includes('00:00:00.000'));assert.ok(file.content.includes('02:00:00.123'));assert.ok(file.content.includes('Video Details')||file.content.includes('VIDEO DETAILS'));}
 }
});
test('JSON supports individual sections and incomplete results are clearly labeled', () => {
 for(const section of detailSections)assert.doesNotThrow(()=>JSON.parse(buildDetailsExport(entry,section,'json').content));
 for(const format of ['txt','md','json'])assert.ok(buildDetailsExport({...entry,details:{stage:'transcribing'}},'all',format).content.includes('INCOMPLETE'));
});

test('Text is flat labeled prose, Markdown has styled lists, and JSON retains nested structure', () => {
 const item={...entry,details:{...entry.details,metadata:{views:123,chapters:[{title:'End chapter',start:4,end:5}]}}};
 const txt=buildDetailsExport(item,'all','txt').content;
 assert.ok(txt.includes('Chapters 1 Title: End chapter'));assert.ok(!/[{}[\]#*`]/.test(txt));
 assert.ok(txt.includes('02:00:00.123 - 02:00:03.000: Final segment.'));
 const md=buildDetailsExport(item,'all','md').content;
 assert.ok(md.includes('## Metadata'));assert.ok(md.includes('- **Chapters 1 Title:** End chapter'));assert.ok(md.includes('### Timestamps'));assert.ok(!md.includes('```json'));
 assert.equal(JSON.parse(buildDetailsExport(item,'all','json').content).metadata.chapters[0].title,'End chapter');
});
