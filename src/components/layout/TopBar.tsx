import { ChevronDown, Download, Library, Settings } from 'lucide-react';
import { Button } from '../ui/Button';
import type { Tab } from '../../types';

const downloaders = [
  { name: 'YouTube', port: 3000, host: 'meyoutubedownloader.cnerd.ai',
    mark: 'M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2C0 8.1 0 12 0 12s0 3.9.5 5.8a3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1c.5-1.9.5-5.8.5-5.8s0-3.9-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z' },
  { name: 'Facebook', port: 3010, host: 'mefacebookdownloader.cnerd.ai',
    mark: 'M24 12.1a12 12 0 1 0-13.9 11.8v-8.3h-3v-3.5h3V9.5c0-3 1.8-4.6 4.5-4.6 1.3 0 2.7.2 2.7.2V8h-1.5c-1.5 0-2 .9-2 1.8v2.3h3.4l-.5 3.5h-2.9v8.3A12 12 0 0 0 24 12.1Z' },
  { name: 'LinkedIn', port: 3020, host: 'melinkedindownloader.cnerd.ai',
    mark: 'M20.5 20.5H17v-5.6c0-1.3 0-3-1.8-3s-2.1 1.4-2.1 2.9v5.7H9.6V9h3.3v1.6h.1a3.7 3.7 0 0 1 3.3-1.8c3.6 0 4.2 2.3 4.2 5.4v6.3ZM5.6 7.5a2 2 0 1 1 0-4 2 2 0 0 1 0 4Zm1.7 13H3.8V9h3.5v11.5ZM22.2 0H1.8C.8 0 0 .8 0 1.7v20.6c0 .9.8 1.7 1.8 1.7h20.4c1 0 1.8-.8 1.8-1.7V1.7C24 .8 23.2 0 22.2 0Z' },
  { name: 'X', port: 3030, host: 'mexdownloader.cnerd.ai',
    mark: 'M18.9 2H22l-6.8 7.8L23.2 22h-6.3L12 14.7 5.6 22H2.4l7.3-8.4L2 2h6.4l4.4 6.6L18.9 2Zm-1.1 18h1.7L7.4 3.9H5.6L17.8 20Z' },
] as const;

type Downloader = (typeof downloaders)[number];

function downloaderUrl(app: Downloader) {
  const { hostname } = window.location;
  return hostname === '127.0.0.1' || hostname === 'localhost'
    ? `http://${hostname}:${app.port}/`
    : `https://${app.host}/`;
}

function DownloaderMark({ app }: { app: Downloader }) {
  return (
    <svg aria-hidden="true" className="size-[18px]" viewBox="0 0 24 24" fill="currentColor">
      <path d={app.mark} />
    </svg>
  );
}

interface TopBarProps {
  activeTab: Tab;
  hasPendingWork: boolean;
  onTabChange: (tab: Tab) => void;
}

export function TopBar({ activeTab, onTabChange, hasPendingWork }: TopBarProps) {
  const currentDownloader: Downloader['name'] = 'X';
  const linkTarget = hasPendingWork ? '_blank' : undefined;
  const linkRel = hasPendingWork ? 'noopener noreferrer' : undefined;
  return (
    <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center px-3 sm:px-4 py-2.5 sm:grid-cols-[auto_minmax(0,1fr)_auto] bg-gradient-to-r from-surface-900 via-surface-900 to-surface-850 border-b border-surface-700 shrink-0 gap-2">
      <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
        <div className="hidden min-[380px]:flex size-8 shrink-0 rounded-lg bg-brand-600 items-center justify-center shadow-lg shadow-brand-600/20">
          <Download className="w-4.5 h-4.5 text-white" />
        </div>
        <details className="relative z-10" onKeyDown={event => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}>
          <summary aria-label="Switch downloader" className="flex cursor-pointer list-none items-center gap-1 text-sm focus-visible:outline-2 focus-visible:outline-brand-400 [&::-webkit-details-marker]:hidden">
            <span className="flex flex-col">
          <span className="font-bold text-sm text-white tracking-tight leading-tight">
            me<span className="text-brand-400">X</span>Downloader
          </span>
          <span className="text-[10px] text-slate-500 leading-tight hidden sm:block">
            Download X videos and audio
          </span>
            </span>
            <ChevronDown aria-hidden="true" className="size-4 shrink-0 text-slate-400" />
          </summary>
          <nav aria-label="Downloaders" className="absolute top-full left-0 mt-2 w-max rounded-lg border border-surface-700 bg-surface-900 p-1 shadow-lg">
            {downloaders.map(app => app.name === currentDownloader ? (
              <span key={app.name} aria-current="page" className="block px-3 py-2 text-xs font-semibold text-brand-400">
                {app.name} Downloader
              </span>
            ) : (
              <a
                key={app.name}
                href={downloaderUrl(app)}
                target={linkTarget}
                rel={linkRel}
                className="block rounded px-3 py-2 text-xs text-white hover:bg-surface-800 focus-visible:outline-2 focus-visible:outline-brand-400"
              >
                {app.name} Downloader{hasPendingWork && ' (opens in a new tab)'}
              </a>
            ))}
          </nav>
        </details>
      </div>

      <nav
        aria-label="Downloader shortcuts"
        className="col-span-2 row-start-2 flex items-center justify-center gap-1 sm:col-span-1 sm:col-start-2 sm:row-start-1"
      >
        {downloaders.map(app => {
          const label = `${app.name} Downloader`;
          const control = 'inline-flex size-9 shrink-0 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-brand-400';
          return app.name === currentDownloader ? (
            <span key={app.name} aria-current="page" aria-label={label} title={label} className={`${control} bg-brand-600/20 text-brand-400 ring-1 ring-inset ring-brand-400/40`}>
              <DownloaderMark app={app} />
            </span>
          ) : (
            <a
              key={app.name}
              href={downloaderUrl(app)}
              target={linkTarget}
              rel={linkRel}
              aria-label={label + (hasPendingWork ? ' (opens in a new tab)' : '')}
              title={label}
              className={`${control} text-slate-300 hover:bg-surface-800 hover:text-white`}
            >
              <DownloaderMark app={app} />
            </a>
          );
        })}
      </nav>

      <div className="col-start-2 row-start-1 flex items-center gap-1.5 sm:col-start-3">
        <Button
          variant={activeTab === 'download' ? 'primary' : 'ghost'}
          size="sm"
          icon={<Download className="w-4 h-4" />}
          aria-label="Download"
          onClick={() => onTabChange('download')}
        >
          <span className="hidden sm:inline">Download</span>
        </Button>

        <Button
          variant={activeTab === 'library' ? 'primary' : 'ghost'}
          size="sm"
          icon={<Library className="w-4 h-4" />}
          aria-label="Library"
          onClick={() => onTabChange('library')}
        >
          <span className="hidden sm:inline">Library</span>
        </Button>

        <div className="w-px h-5 bg-surface-700 mx-0.5 hidden sm:block" />

        <Button
          variant={activeTab === 'settings' ? 'primary' : 'ghost'}
          size="sm"
          icon={<Settings className="w-4 h-4" />}
          title="Settings"
          aria-label="Settings"
          aria-current={activeTab === 'settings' ? 'page' : undefined}
          onClick={() => onTabChange('settings')}
        />
      </div>
    </header>
  );
}
