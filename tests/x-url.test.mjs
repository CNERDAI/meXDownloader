import test from 'node:test';
import assert from 'node:assert/strict';
import { parseXUrl } from '../server/lib/x-url.js';

test('accepts a native post on X or Twitter and preserves explicit media selection', () => {
  const postUrl = 'https://x.com/rainmaker1973/status/2127356976665620787';
  assert.deepEqual(parseXUrl('https://x.com/Rainmaker1973/status/2127356976665620787/video/1?s=20'), {
    postUrl, clipUrl: postUrl + '/video/1', mediaId: undefined,
  });
  assert.deepEqual(parseXUrl('https://mobile.twitter.com/Rainmaker1973/status/2127356976665620787#clip=456'), {
    postUrl, clipUrl: null, mediaId: '456',
  });
  assert.ok(parseXUrl('https://x.com/i/web/status/123'));
});

test('rejects non-post links and URLs outside the allowed origin', () => {
  for (const url of [
    'https://x.com/SpaceX',
    'http://x.com/name/status/123',
    'https://x.com.example.test/name/status/123',
    'https://x.com@127.0.0.1/name/status/123',
    'https://user@x.com/name/status/123',
    'https://x.com:1234/name/status/123',
    'https://t.co/post',
    'https://x.com/name/status/123/video/0',
  ]) assert.equal(parseXUrl(url), null, url);
});
