const postHosts = new Set([
  'x.com', 'www.x.com', 'm.x.com', 'mobile.x.com',
  'twitter.com', 'www.twitter.com', 'm.twitter.com', 'mobile.twitter.com',
]);

export function parseXUrl(value) {
  if (typeof value !== 'string' || value.length > 2048) return null;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !postHosts.has(url.hostname)) return null;
    const match = url.pathname.match(/^\/([\w]{1,15}|i\/web)\/status\/(\d{1,20})(\/video\/[1-9]\d{0,2})?\/?$/u);
    if (!match) return null;

    const [, account, postId, clipPath = ''] = match;
    const postUrl = `https://x.com/${account.toLowerCase()}/status/${postId}`;
    const mediaId = url.hash.match(/^#clip=(\d{1,20})$/u)?.[1];
    return { postUrl, clipUrl: clipPath ? postUrl + clipPath : null, mediaId };
  } catch {
    return null;
  }
}
