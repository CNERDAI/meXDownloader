export function upstreamError(text = '') {
  const limited = /429|too many requests|not a bot|bot.check/i.test(text);
  const error = new Error(limited ? 'X is temporarily limiting requests. Please wait a minute and try again. Collected details are retained.' : 'X retrieval failed or timed out. Please try again shortly.');
  if (!limited && /login|log in|sign in|registered users|logged[ -]in|private|protected|suspended|deleted|not available|unavailable|404|no video|not a video|unable to extract (?:video|data.sources)|unsupported url/i.test(text)) {
    return Object.assign(new Error('X did not provide a playable video. The post may be protected, deleted, or contain no video.'), { status: 422 });
  }
  error.status = limited ? 429 : 502;
  error.retryAfter = limited ? 60 : 5;
  return error;
}
export function createExtractionGate({gap = 5000, cooldown = 60000, now = Date.now, sleep = ms => new Promise(r => setTimeout(r,ms))} = {}) {
  let tail = Promise.resolve(), next = 0, blocked = 0, pending = 0;
  return async action => {
    if (pending >= 16) { const error = new Error('The video service is busy. Please try again shortly.'); error.status=503; throw error; }
    pending++;
    const work = tail.then(async () => {
      if (blocked > now()) throw upstreamError('429');
      if (next > now()) await sleep(next-now());
      try { return await action(); }
      catch (error) { if (error.status === 429) blocked=now()+cooldown; throw error; }
      finally { next=now()+gap; }
    });
    tail=work.catch(()=>{});
    try { return await work; } finally { pending--; }
  };
}
export function createMetadataCache(load, {ttl=300000, limit=32, now=Date.now} = {}) {
  const cache=new Map(), inflight=new Map();
  return async key => {
    const item=cache.get(key);
    if(item && item.expires>now()) return item.value;
    if(inflight.has(key)) return inflight.get(key);
    const work=Promise.resolve().then(()=>load(key)).then(value=>{
      cache.delete(key);cache.set(key,{value,expires:now()+ttl});
      if(cache.size>limit)cache.delete(cache.keys().next().value);
      return value;
    }).finally(()=>inflight.delete(key));
    inflight.set(key,work);return work;
  };
}
export const xGate=createExtractionGate();
