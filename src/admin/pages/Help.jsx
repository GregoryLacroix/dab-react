import { Fragment, useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { HELP, sectionText } from '../help/helpContent.js';
import { Card, PageHeader, inputCls } from '../ui.jsx';

// Recherche insensible aux accents et aux majuscules
const fold = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// **gras** et `code` dans les textes de l'aide
function Rich({ text }) {
  return text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((part, i) => {
    if (part.startsWith('**') && part.endsWith('**')) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith('`') && part.endsWith('`')) return <code key={i} className="break-words rounded bg-sand-100 px-1 py-0.5 text-[0.85em]">{part.slice(1, -1)}</code>;
    return <Fragment key={i}>{part}</Fragment>;
  });
}

function Block({ b }) {
  if (b.h) return <h4 className="mt-5 text-base font-semibold text-black">{b.h}</h4>;
  if (b.p) return <p className="mt-3 leading-relaxed text-black/85"><Rich text={b.p} /></p>;
  if (b.note) return <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm leading-relaxed text-black/85"><Rich text={b.note} /></p>;
  if (b.steps) {
    return (
      <ol className="mt-3 space-y-2">
        {b.steps.map((s, i) => (
          <li key={i} className="flex gap-3 leading-relaxed text-black/85">
            <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black text-xs font-bold text-white">{i + 1}</span>
            <span><Rich text={s} /></span>
          </li>
        ))}
      </ol>
    );
  }
  if (b.list) return <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-relaxed text-black/85">{b.list.map((s, i) => <li key={i}><Rich text={s} /></li>)}</ul>;
  if (b.table) {
    return (
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[32rem] border-collapse text-sm">
          <thead><tr>{b.table.head.map((h) => <th key={h} className="border-b border-sand-200 px-2 py-2 text-left font-semibold">{h}</th>)}</tr></thead>
          <tbody>
            {b.table.rows.map((row, i) => (
              <tr key={i} className="align-top">{row.map((c, j) => <td key={j} className="border-b border-sand-100 px-2 py-2 text-black/85"><Rich text={c} /></td>)}</tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }
  return null;
}

export default function Help() {
  const { hash } = useLocation();
  const [query, setQuery] = useState('');
  const [tocOpen, setTocOpen] = useState(false); // téléphone : sommaire replié
  const target = decodeURIComponent(hash.slice(1));

  // Recherche : on garde les sections qui contiennent tous les mots tapés
  const chapters = useMemo(() => {
    const words = fold(query).split(/\s+/).filter(Boolean);
    if (!words.length) return HELP;
    return HELP.map((c) => ({ ...c, sections: c.sections.filter((s) => { const t = fold(sectionText(s)); return words.every((w) => t.includes(w)); }) }))
      .filter((c) => c.sections.length);
  }, [query]);
  const found = chapters.reduce((n, c) => n + c.sections.length, 0);

  // Arrivée depuis un bouton « ? » : on descend jusqu'à la bonne section
  useEffect(() => {
    if (!target) return;
    setQuery('');
    const t = window.setTimeout(() => document.getElementById(target)?.scrollIntoView({ block: 'start' }), 50);
    return () => window.clearTimeout(t);
  }, [target]);

  return (
    <>
      <PageHeader title="Mode d’emploi" />
      <div className="mb-6 max-w-xl">
        <label htmlFor="help-search" className="mb-1 block text-sm font-medium">Rechercher dans l’aide</label>
        <input id="help-search" type="search" className={inputCls} placeholder="Ex. certificat, remboursement, cron…" value={query} onChange={(e) => setQuery(e.target.value)} />
        {query && <p className="mt-1 text-xs text-black/70" aria-live="polite">{found ? `${found} rubrique${found > 1 ? 's' : ''} trouvée${found > 1 ? 's' : ''}` : 'Aucune rubrique ne correspond.'}</p>}
      </div>

      <div className="lg:flex lg:items-start lg:gap-8">
        {/* Sommaire (sur ordinateur, il reste visible en faisant défiler) */}
        <nav aria-label="Sommaire de l’aide" className="mb-6 lg:sticky lg:top-6 lg:mb-0 lg:max-h-[calc(100vh-3rem)] lg:w-60 lg:shrink-0 lg:overflow-y-auto">
          <Card className="p-4">
            <p className="mb-2 hidden text-xs font-bold uppercase tracking-wider text-black/70 lg:block">Sommaire</p>
            <button type="button" className="flex w-full items-center justify-between text-xs font-bold uppercase tracking-wider text-black/70 lg:hidden"
              aria-expanded={tocOpen} aria-controls="help-toc" onClick={() => setTocOpen((v) => !v)}>
              <span>Sommaire</span><span aria-hidden="true">{tocOpen ? '▴' : '▾'}</span>
            </button>
            <div id="help-toc" className={`${tocOpen ? 'mt-3 grid' : 'hidden'} gap-3 sm:grid-cols-2 lg:grid lg:grid-cols-1`}>
              {chapters.map((c) => (
                <div key={c.id}>
                  <p className="text-sm font-semibold">{c.title}</p>
                  <ul className="mt-1 space-y-0.5">
                    {c.sections.map((s) => (
                      <li key={s.id}><Link to={`#${s.id}`} onClick={() => setTocOpen(false)} className={`block rounded px-2 py-1 text-sm hover:bg-sand-100 ${s.id === target ? 'bg-sand-200 font-medium' : 'text-black/80'}`}>{s.title}</Link></li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
        </nav>

        <div className="min-w-0 max-w-3xl flex-1 space-y-10">
          {chapters.map((c) => (
            <section key={c.id} aria-labelledby={`chap-${c.id}`}>
              <h2 id={`chap-${c.id}`} className="mb-4 text-2xl font-bold">{c.title}</h2>
              <div className="space-y-4">
                {c.sections.map((s) => (
                  <Card key={s.id} id={s.id} className={`scroll-mt-6 p-5 ${s.id === target ? 'ring-2 ring-black' : ''}`}>
                    <h3 className="text-lg font-bold">{s.title}</h3>
                    {s.blocks.map((b, i) => <Block key={i} b={b} />)}
                  </Card>
                ))}
              </div>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
