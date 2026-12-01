import { useEffect, useState } from 'react';
import { useSettingsStore } from '../../state/settings-store';
import { FORMAT_LABELS, PROXY_SIGNUP_URL, QUALITY_LABELS } from '../../constants';
import { fetchProxyConfigured } from '../../services/x-service';
import type { DownloadFormat, DownloadQuality } from '../../types';

export function SettingsPanel() {
  const includeDetails = useSettingsStore(s => s.includeDetails);
  const setIncludeDetails = useSettingsStore(s => s.setIncludeDetails);
  const defaultFormat = useSettingsStore((s) => s.defaultFormat);
  const defaultQuality = useSettingsStore((s) => s.defaultQuality);
  const setDefaultFormat = useSettingsStore((s) => s.setDefaultFormat);
  const setDefaultQuality = useSettingsStore((s) => s.setDefaultQuality);
  const [proxyConfigured, setProxyConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    let active = true;
    void fetchProxyConfigured().then((value) => { if (active) setProxyConfigured(value); });
    return () => { active = false; };
  }, []);

  return (
    <div className="w-full max-w-md mx-auto py-8">
      <h2 className="text-lg font-semibold text-white mb-6">Settings</h2>

      <div className="space-y-5">
        <label className="flex gap-2 text-sm text-slate-300"><input type="checkbox" checked={includeDetails} onChange={e => setIncludeDetails(e.target.checked)} />Include post text, video details, and transcript by default</label>
        <div>
          <label htmlFor="default-format" className="block text-xs text-slate-400 mb-1.5">Default Format</label>
          <select id="default-format"
            value={defaultFormat}
            onChange={(e) => setDefaultFormat(e.target.value as DownloadFormat)}
            className="w-full bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500"
          >
            {Object.entries(FORMAT_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="default-quality" className="block text-xs text-slate-400 mb-1.5">Default Quality</label>
          <select id="default-quality"
            value={defaultQuality}
            onChange={(e) => setDefaultQuality(e.target.value as DownloadQuality)}
            className="w-full bg-surface-800 border border-surface-700 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-brand-500"
          >
            {Object.entries(QUALITY_LABELS).map(([key, label]) => (
              <option key={key} value={key}>{label}</option>
            ))}
          </select>
        </div>

        <div className="border-t border-surface-700 pt-5">
          <h3 className="text-sm font-medium text-white mb-1.5">Proxy</h3>
          <p className="text-sm text-slate-300">
            Status:{' '}
            {proxyConfigured === null ? 'Unknown (server not reachable)' : proxyConfigured ? 'Proxy is set on the server' : 'No proxy set. Downloads use a direct connection.'}
          </p>
          <p className="text-xs text-slate-400 mt-2">
            If your hosted copy cannot reach public X videos, you can configure a proxy
            and set <code className="text-slate-300">YTDLP_PROXY</code> in the server .env file. See the README for steps.
          </p>
          <a
            href={PROXY_SIGNUP_URL}
            target="_blank"
            rel="noopener noreferrer sponsored"
            className="inline-block mt-3 text-sm text-brand-500 hover:underline"
          >
            Get a Webshare proxy account
          </a>
          <p className="text-xs text-slate-500 mt-1">Affiliate link. The project owner may earn a commission.</p>
        </div>
      </div>
    </div>
  );
}
