// « Markdown simple » des articles du blog -> blocs, puis rendu React (RichText.jsx) ou HTML (pré-rendu des pages).
// Reconnu : ## titre, ### sous-titre, paragraphes, listes « - » et « 1. », citations « > », images seules sur leur ligne
// ![description](https://…), et dans le texte : **gras**, *italique*, [lien](https://… ou /page). Rien d'autre : pas de HTML.

const IMAGE = /^!\[([^\]]*)\]\((https?:\/\/[^\s)]+)\)$/;
const INLINE = /(\*\*[^*\n]+\*\*|\*[^*\s][^*\n]*\*|\[[^\]\n]+\]\((?:https?:\/\/[^\s)]+|\/[^\s)]*)\))/g;

/** Texte -> [{ type: 'h2'|'h3'|'p'|'ul'|'ol'|'quote'|'img', text?, items?, alt?, src? }] */
export function parseBlocks(source) {
  const lines = String(source ?? '').replace(/\r\n?/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  const flush = () => { if (para.length) { blocks.push({ type: 'p', text: para.join('\n') }); para = []; } };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trimEnd();
    const trimmed = line.trim();
    let m;
    if (trimmed === '') { flush(); continue; }
    if ((m = trimmed.match(/^(#{2,3})\s+(.+)$/))) { flush(); blocks.push({ type: m[1].length === 2 ? 'h2' : 'h3', text: m[2] }); continue; }
    if ((m = trimmed.match(IMAGE))) { flush(); blocks.push({ type: 'img', alt: m[1], src: m[2] }); continue; }
    const list = (re, type) => {
      flush();
      const items = [];
      while (i < lines.length && re.test(lines[i].trim())) { items.push(lines[i].trim().replace(re, '')); i++; }
      i--;
      blocks.push({ type, items });
    };
    if (/^[-*]\s+/.test(trimmed)) { list(/^[-*]\s+/, 'ul'); continue; }
    if (/^\d+[.)]\s+/.test(trimmed)) { list(/^\d+[.)]\s+/, 'ol'); continue; }
    if (trimmed.startsWith('>')) {
      flush();
      const q = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) { q.push(lines[i].trim().replace(/^>\s?/, '')); i++; }
      i--;
      blocks.push({ type: 'quote', text: q.join('\n') });
      continue;
    }
    para.push(trimmed);
  }
  flush();
  return blocks;
}

/** Texte en ligne -> [{ t: 'text'|'b'|'i'|'a'|'br', v?, href? }] */
export function parseInline(text) {
  const out = [];
  String(text ?? '').split('\n').forEach((line, n) => {
    if (n > 0) out.push({ t: 'br' });
    let last = 0;
    for (const m of line.matchAll(INLINE)) {
      if (m.index > last) out.push({ t: 'text', v: line.slice(last, m.index) });
      const tok = m[0];
      if (tok.startsWith('**')) out.push({ t: 'b', v: tok.slice(2, -2) });
      else if (tok.startsWith('*')) out.push({ t: 'i', v: tok.slice(1, -1) });
      else {
        const [, label, href] = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
        out.push({ t: 'a', v: label, href });
      }
      last = m.index + tok.length;
    }
    if (last < line.length) out.push({ t: 'text', v: line.slice(last) });
  });
  return out;
}

/** Texte brut sans mise en forme (résumés, description pour Google) */
export const plainText = (source) => parseBlocks(source)
  .flatMap((b) => (b.items ?? (b.type === 'img' ? [] : [b.text])))
  .map((s) => parseInline(s).map((x) => (x.t === 'br' ? ' ' : x.v)).join(''))
  .join(' ').replace(/\s+/g, ' ').trim();

const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const inlineHtml = (text) => parseInline(text).map((x) => {
  if (x.t === 'br') return '<br>';
  if (x.t === 'b') return `<strong>${esc(x.v)}</strong>`;
  if (x.t === 'i') return `<em>${esc(x.v)}</em>`;
  if (x.t === 'a') return `<a href="${esc(x.href)}"${x.href.startsWith('/') ? '' : ' rel="noopener"'}>${esc(x.v)}</a>`;
  return esc(x.v);
}).join('');

/** Rendu HTML (pré-rendu des pages pour Google) */
export function toHtml(source) {
  return parseBlocks(source).map((b) => {
    switch (b.type) {
      case 'h2': case 'h3': return `<${b.type}>${inlineHtml(b.text)}</${b.type}>`;
      case 'img': return `<img src="${esc(b.src)}" alt="${esc(b.alt ?? '')}" loading="lazy" style="max-width:100%;height:auto" />`;
      case 'ul': case 'ol': return `<${b.type}>${b.items.map((it) => `<li>${inlineHtml(it)}</li>`).join('')}</${b.type}>`;
      case 'quote': return `<blockquote>${inlineHtml(b.text)}</blockquote>`;
      default: return `<p>${inlineHtml(b.text)}</p>`;
    }
  }).join('\n');
}
