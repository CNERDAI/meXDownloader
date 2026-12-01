import { useState, useCallback } from 'react';
import { Link, AlertTriangle, Loader2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { validateXUrl, getVideoLookup, type VideoLookup } from '../../services/x-service';
import { EXAMPLE_X_URL } from '../../constants';

interface UrlInputProps {
  onVideoFound: (lookup: VideoLookup) => void;
}

export function UrlInput({ onVideoFound }: UrlInputProps) {
  const [url, setUrl] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = useCallback(async () => {
    const validationError = validateXUrl(url);
    if (validationError) {
      setError(validationError);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const info = await getVideoLookup(url.trim());
      onVideoFound(info);
      setUrl('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch video info');
    } finally {
      setIsLoading(false);
    }
  }, [url, onVideoFound]);

  return (
    <div className="w-full max-w-2xl mx-auto">
      {/* Compliance notice */}
      <div className="flex gap-2 p-2.5 mb-4 rounded-lg bg-amber-500/10 border border-amber-500/20">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <p className="text-xs text-amber-300/90 leading-relaxed">
          Only download content you have the right to use. You are responsible for
          complying with X's Terms of Service and copyright law.
        </p>
      </div>

      <div className="flex gap-2">
        <div className="relative flex-1 min-w-0">
          <div className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500">
            <Link className="w-4 h-4" />
          </div>
          <input
            aria-label="X video post link"
            type="url"
            value={url}
            onChange={(e) => { setUrl(e.target.value); setError(''); }}
            placeholder="Paste an X video post link…"
            className="w-full bg-surface-800 border border-surface-700 rounded-lg pl-10 pr-3 py-2.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-brand-500 transition-colors"
            onKeyDown={(e) => { if (e.key === 'Enter') handleSubmit(); }}
            disabled={isLoading}
            autoFocus
          />
        </div>
        <Button
          variant="primary"
          size="lg"
          onClick={handleSubmit}
          disabled={!url.trim() || isLoading}
          icon={isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : undefined}
        >
          {isLoading ? 'Loading video information…' : 'Find video'}
        </Button>
      </div>

      <button
        type="button"
        onClick={() => { setUrl(EXAMPLE_X_URL); setError(''); }}
        disabled={isLoading}
        className="mt-2 rounded text-xs text-brand-400 hover:text-brand-300 focus-visible:outline-2 focus-visible:outline-brand-400"
      >
        Try the Rainmaker1973 example
      </button>

      {error && (
        <p role="alert" className="text-xs text-red-400 mt-2 whitespace-pre-line">{error}</p>
      )}
    </div>
  );
}
