import { useId, useRef, useState } from 'react';
import RichText from '../components/RichText.jsx';
import { Btn, inputCls } from './ui.jsx';

// Zone de texte avec mise en forme simple (même syntaxe que le blog, voir services/markdown.js) :
// boutons Gras, Italique, Sous-titre, Liste, Lien, et un onglet « Aperçu » qui montre le rendu du site.
const TOOLS = [
  ['Gras', (s) => `**${s || 'texte en gras'}**`],
  ['Italique', (s) => `*${s || 'texte en italique'}*`],
  ['Sous-titre', (s) => `\n### ${s || 'Sous-titre'}\n`],
  ['Liste', (s) => `\n${(s || 'premier point\ndeuxième point').split('\n').map((x) => `- ${x.replace(/^[-*]\s+/, '')}`).join('\n')}\n`],
  ['Lien', (s) => `[${s || 'texte du lien'}](https://)`],
];

// Aperçu dans le back-office (Tailwind remet les listes et titres à zéro)
const PREVIEW = 'text-[15px] leading-relaxed [&_p]:mb-3 [&_ul]:mb-3 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_h3]:mb-1 [&_h3]:mt-3 [&_h3]:text-base [&_h3]:font-semibold [&_h2]:mt-3 [&_h2]:text-lg [&_h2]:font-semibold [&_a]:underline [&_blockquote]:border-l-4 [&_blockquote]:pl-3';

const HINT = 'Entrée = retour à la ligne ; ligne vide = nouveau paragraphe. Sélectionnez un mot puis cliquez sur un bouton pour le mettre en forme.';

export default function MarkdownField({ label, value, onChange, error, hint, rows = 8, maxLength }) {
  const [view, setView] = useState('edit');
  const area = useRef(null);
  const id = useId();

  const insert = (make) => {
    const el = area.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const text = make(value.slice(start, end));
    onChange(value.slice(0, start) + text + value.slice(end));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + text.length, start + text.length); });
  };

  return (
    <div className="block">
      <label htmlFor={id} className="mb-1 block text-sm font-medium text-black">{label}</label>
      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {[['edit', 'Rédiger'], ['preview', 'Aperçu']].map(([v, l]) => (
            <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)}
              className={`rounded-full border px-3 py-1 text-sm font-medium ${view === v ? 'border-black bg-black text-white' : 'border-sand-400 hover:bg-sand-200'}`}>{l}</button>
          ))}
          {view === 'edit' && <span className="mx-1 text-black/30">|</span>}
          {view === 'edit' && TOOLS.map(([l, make]) => <Btn key={l} variant="ghost" onClick={() => insert(make)}>{l}</Btn>)}
        </div>
        {view === 'edit' ? (
          <textarea id={id} ref={area} aria-describedby={`${id}-hint`} className={`${inputCls} leading-relaxed`} rows={rows} value={value} maxLength={maxLength}
            onChange={(e) => onChange(e.target.value)} />
        ) : (
          <div className="rounded-lg border border-sand-200 bg-white p-4">
            {value.trim() ? <RichText source={value} className={PREVIEW} /> : <p className="text-sm text-black/60">Rien à afficher pour l’instant.</p>}
          </div>
        )}
      </div>
      <span id={`${id}-hint`} className="mt-1 block text-xs text-black/70">{[hint, HINT].filter(Boolean).join(' ')}</span>
      {error && <span role="alert" className="mt-1 block text-xs text-red-700">{error}</span>}
    </div>
  );
}
