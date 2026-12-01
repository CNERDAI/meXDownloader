import { Download } from 'lucide-react';

export function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center py-16 text-center">
      <div className="w-16 h-16 rounded-2xl bg-surface-800 flex items-center justify-center mb-4">
        <Download className="w-8 h-8 text-slate-600" />
      </div>
      <h2 className="text-lg font-semibold text-white mb-1">
        Download X Videos
      </h2>
      <p className="text-sm text-slate-500 max-w-sm">
        Paste an X URL above to get started. Choose your format and quality, then download.
      </p>
    </div>
  );
}
