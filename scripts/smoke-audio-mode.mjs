import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
const base=process.argv[2] || 'http://127.0.0.1:3030';
const url=process.env.SMOKE_VIDEO_URL || 'https://x.com/Rainmaker1973/status/2127356976665620787/video/1';
const started=Date.now();
const start=await fetch(base+'/api/x/jobs',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({url,format:'details',transcriptMode:'audio'})});
assert.ok(start.ok);const {jobId}=await start.json();
while(Date.now()-started<240000){
 const response=await fetch(`${base}/api/x/jobs/${jobId}/details`,{signal:AbortSignal.timeout(15000)});assert.ok(response.ok);const details=await response.json();
 if(details.stage==='error')throw new Error(details.error);
 if(details.stage==='complete'){
  assert.equal(details.transcriptMode,'audio');assert.equal(details.captionStatus,'skipped-audio-selected');assert.equal(details.transcript.source,'audio-transcription');assert.ok(details.transcript.text);assert.ok(details.transcript.segments.length);
  const status=await fetch(`${base}/api/x/jobs/${jobId}/status`).then(r=>r.json());
  if(status.status!=='ready'){await new Promise(r=>setTimeout(r,1000));continue;}
  assert.equal((await fetch(`${base}/api/x/jobs/${jobId}/file`)).status,404);
  assert.ok(!(await readdir('/tmp')).some(f=>f.startsWith(`mexdl-${jobId}.`)||f.startsWith(`mexdl-${jobId}-`)));
  console.log(JSON.stringify({test:'forced-audio',source:details.transcript.source,characters:details.transcript.text.length,segments:details.transcript.segments.length,elapsedMs:Date.now()-started}));
  await fetch(`${base}/api/x/jobs/${jobId}/complete`,{method:'POST'});process.exit(0);
 }
 await new Promise(r=>setTimeout(r,1000));
}
throw new Error('Forced audio mode timed out');
