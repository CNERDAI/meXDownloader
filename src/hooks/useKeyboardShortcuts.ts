import { useEffect } from 'react';

export function useKeyboardShortcuts(callbacks: {
  onPaste?: (text: string) => void;
}) {
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'v' && callbacks.onPaste) {
        navigator.clipboard.readText().then((text) => {
          if (text.trim()) callbacks.onPaste?.(text.trim());
        }).catch(() => {});
      }
    };

    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [callbacks]);
}
