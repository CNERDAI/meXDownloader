const sourceId = /^[\w-]{1,32}$/u;

export function availableVideoQualities(formats) {
  const best = { mergeQuality: 'highest', label: 'Best available', height: 0 };
  const sources = (formats ?? []).filter(format => format.vcodec !== 'none' && sourceId.test(format.format_id ?? ''));
  const ranked = sources.map(format => ({
    mergeQuality: `source:${format.format_id}`,
    height: Number(format.height) > 0 ? Number(format.height) : 0,
    bitrate: Number(format.tbr) > 0 ? Number(format.tbr) : 0,
  })).sort((a, b) => b.height - a.height || b.bitrate - a.bitrate);
  const choices = new Map();
  for (const { mergeQuality, height, bitrate } of ranked) {
    const label = height ? `${height}p` : bitrate ? `Source · ${Math.round(bitrate)} kbps` : null;
    if (label && !choices.has(label)) choices.set(label, { mergeQuality, height, label });
  }
  return [best, ...choices.values()];
}

export function videoFormatSelector(quality) {
  return /^source:[\w-]{1,32}$/u.test(quality) ? quality.slice(7) : 'bv*+ba/b';
}
