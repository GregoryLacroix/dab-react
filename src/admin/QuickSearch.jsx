import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../services/api.js';
import { HELP } from './help/helpContent.js';
import { euro, formatDate } from './ui.jsx';
import { confirmLeave } from './useUnsavedChanges.js';

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
export const SHORTCUT = isMac ? '⌘ K' : 'Ctrl K';

/**
 * Recherche rapide du back-office (Ctrl + K / ⌘ + K) : pages du menu et rubriques d'aide (dans le navigateur),
 * commandes, clients, produits et devis (GET /api/admin/search). Flèches pour choisir, Entrée pour ouvrir, Échap pour fermer.
 * pages : [[chemin, libellé, groupe]] (le menu du back-office)
 */
export default function QuickSearch({ open, onClose, pages }) {
  const navigate = useNavigate();
  const input = useRef(null);
  const listRef = useRef(null);
  const [q, setQ] = useState('');
  const [remote, setRemote] = useState(null);
  const [loading, setLoading] = useState(false);
  const [active, setActive] = useState(0);
  const lastFocus = useRef(null);

  // Ouverture : on retient l'élément qui avait le focus (rendu à la fermeture) et on place le curseur dans le champ
  useEffect(() => {
    if (!open) return undefined;
    lastFocus.current = document.activeElement;
    setQ('');
    setRemote(null);
    setActive(0);
    const id = window.setTimeout(() => input.current?.focus(), 0);
    return () => { window.clearTimeout(id); lastFocus.current?.focus?.(); };
  }, [open]);

  // Recherche côté serveur (commandes, clients…), 250 ms après la dernière frappe ; une réponse dépassée est ignorée
  useEffect(() => {
    const term = q.trim();
    if (!open || term.length < 2) { setRemote(null); setLoading(false); return undefined; }
    let alive = true;
    setLoading(true);
    const id = window.setTimeout(() => {
      api.adminSearch(term).then((r) => { if (alive) setRemote(r); }, () => { if (alive) setRemote(null); }).finally(() => { if (alive) setLoading(false); });
    }, 250);
    return () => { alive = false; window.clearTimeout(id); };
  }, [q, open]);

  const groups = useMemo(() => {
    const words = fold(q).split(/\s+/).filter(Boolean);
    const match = (text) => words.length > 0 && words.every((w) => fold(text).includes(w));
    const out = [];
    const pageHits = pages.filter(([, label, group]) => match(`${label} ${group ?? ''}`)).slice(0, 6)
      .map(([to, label, group]) => ({ key: `p${to}`, to, icon: '📄', title: label, sub: group }));
    if (pageHits.length) out.push(['Pages', pageHits]);
    const r = remote ?? {};
    const add = (title, items) => { if (items?.length) out.push([title, items]); };
    add('Commandes', r.orders?.map((o) => ({ key: `o${o.reference}`, icon: '📦', title: `${o.reference} · ${o.customer}`,
      sub: `${euro(o.total)} · ${o.status} · ${formatDate(o.date)}`, to: `/admin/commandes?q=${encodeURIComponent(o.reference)}&open=${encodeURIComponent(o.reference)}` })));
    add('Clients', r.customers?.map((c) => ({ key: `c${c.id}`, icon: '👤', title: c.name || c.email, sub: c.email,
      to: `/admin/clients?q=${encodeURIComponent(c.email)}&open=${c.id}` })));
    add('Produits', r.products?.map((p) => ({ key: `r${p.id}`, icon: '🪨', title: p.name,
      sub: `${p.published ? 'Publié' : 'Brouillon'} · stock ${p.stock}`, to: `/admin/produits/${p.id}` })));
    add('Devis', r.quotes?.map((d) => ({ key: `d${d.id}`, icon: '🖌️', title: `${d.reference} · ${d.name}`, sub: `${d.status} · ${formatDate(d.date)}`,
      to: `/admin/devis?q=${encodeURIComponent(d.email)}&open=${encodeURIComponent(d.reference)}` })));
    const helpHits = [];
    HELP.forEach((c) => c.sections.forEach((s) => { if (match(`${s.title} ${c.title}`)) helpHits.push({ key: `h${s.id}`, icon: '❓', title: s.title, sub: `Mode d’emploi · ${c.title}`, to: `/admin/aide#${s.id}` }); }));
    if (helpHits.length) out.push(['Aide', helpHits.slice(0, 4)]);
    return out;
  }, [q, remote, pages]);
  const flat = groups.flatMap(([, items]) => items);

  useEffect(() => { setActive(0); }, [q]);
  useEffect(() => { listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' }); }, [active]);

  if (!open) return null;
  const go = (item) => { if (!confirmLeave()) return; onClose(); navigate(item.to); }; // modifications non enregistrées : on demande avant
  const onKey = (e) => {
    if (e.key === 'Escape') { e.preventDefault(); onClose(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(flat.length - 1, a + 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(0, a - 1)); }
    else if (e.key === 'Enter' && flat[active]) { e.preventDefault(); go(flat[active]); }
    else if (e.key === 'Tab') e.preventDefault(); // le focus reste dans la fenêtre
  };
  let index = -1;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center bg-black/40 p-4 pt-[10vh]" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-label="Recherche rapide" className="w-full max-w-xl overflow-hidden rounded-2xl bg-white shadow-2xl" onKeyDown={onKey}>
        <div className="flex items-center gap-3 border-b border-sand-200 px-4">
          <span aria-hidden="true">🔍</span>
          <input ref={input} type="text" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" spellCheck={false}
            placeholder="Commande, client, produit, devis, page…" className="w-full bg-transparent py-4 text-base outline-none"
            role="combobox" aria-expanded={flat.length > 0} aria-controls="qs-list" aria-autocomplete="list"
            aria-activedescendant={flat[active] ? `qs-${flat[active].key}` : undefined} aria-label="Rechercher dans le back-office" />
          {loading && <span className="text-xs text-black/60" role="status">…</span>}
          <kbd className="hidden rounded border border-sand-300 px-1.5 text-xs text-black/60 sm:inline">Échap</kbd>
        </div>
        <div ref={listRef} id="qs-list" role="listbox" aria-label="Résultats" className="max-h-[60vh] overflow-y-auto p-2">
          {q.trim().length === 0 && (
            <p className="px-3 py-6 text-center text-sm text-black/60">
              Tapez un numéro de commande (CMD-1042), un nom, un e-mail, un produit, un devis (DEV-1003)… ou le nom d’une page.
            </p>
          )}
          {q.trim().length > 0 && flat.length === 0 && !loading && <p className="px-3 py-6 text-center text-sm text-black/60">Aucun résultat pour « {q.trim()} ».</p>}
          {groups.map(([title, items]) => (
            <div key={title} role="group" aria-label={title} className="mb-1">
              <p className="px-3 pb-1 pt-2 text-xs font-bold uppercase tracking-wider text-black/50">{title}</p>
              {items.map((it) => {
                index += 1;
                const i = index;
                return (
                  <div key={it.key} id={`qs-${it.key}`} role="option" aria-selected={i === active} onMouseMove={() => setActive(i)} onClick={() => go(it)}
                    className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${i === active ? 'bg-black text-white' : 'hover:bg-sand-100'}`}>
                    <span aria-hidden="true">{it.icon}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{it.title}</span>
                      {it.sub && <span className={`block truncate text-xs ${i === active ? 'text-white/75' : 'text-black/60'}`}>{it.sub}</span>}
                    </span>
                    {i === active && <span className="text-xs" aria-hidden="true">Entrée ↵</span>}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
        <p className="border-t border-sand-200 px-4 py-2 text-xs text-black/60">↑ ↓ pour choisir · Entrée pour ouvrir · {SHORTCUT} pour rouvrir n’importe où</p>
      </div>
    </div>
  );
}
