const languages = ['en', 'ar', 'zh', 'nl', 'fr', 'de', 'hi', 'it', 'ja', 'ko', 'pl', 'pt', 'es', 'tr', 'uk', 'cy'];
const names = new Intl.DisplayNames(['en'], { type: 'language' });

export function AudioLanguageSelect({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  return (
    <label className="block text-xs text-slate-300">
      Audio language
      <select
        value={value}
        onChange={event => onChange(event.target.value)}
        className="mt-1.5 w-full rounded-lg border border-surface-700 bg-surface-800 px-2 py-2 text-xs text-white focus:border-brand-500 focus:outline-none"
      >
        <option value="auto">Auto-detect</option>
        {languages.map(code => <option key={code} value={code}>{names.of(code)}</option>)}
      </select>
    </label>
  );
}
