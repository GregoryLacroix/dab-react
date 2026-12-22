import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import { parseBlocks, parseInline } from '../services/markdown.js';
import { useI18n } from '../i18n/I18nProvider.jsx';

// Texte d'article mis en forme (voir services/markdown.js) : éléments React, jamais de HTML brut
function Inline({ text }) {
  const { l } = useI18n();
  return parseInline(text).map((x, k) => {
    if (x.t === 'br') return <br key={k} />;
    if (x.t === 'b') return <strong key={k}>{x.v}</strong>;
    if (x.t === 'i') return <em key={k}>{x.v}</em>;
    if (x.t === 'a') return x.href.startsWith('/')
      ? <Link key={k} to={l(x.href)}>{x.v}</Link>
      : <a key={k} href={x.href} target="_blank" rel="noopener noreferrer">{x.v}</a>;
    return <Fragment key={k}>{x.v}</Fragment>;
  });
}

export default function RichText({ source, className = 'richtext' }) {
  return (
    <div className={className}>
      {parseBlocks(source).map((b, k) => {
        switch (b.type) {
          case 'h2': return <h2 key={k}><Inline text={b.text} /></h2>;
          case 'h3': return <h3 key={k}><Inline text={b.text} /></h3>;
          case 'img': return <figure key={k}><img src={b.src} alt={b.alt ?? ''} loading="lazy" decoding="async" />{b.alt && <figcaption>{b.alt}</figcaption>}</figure>;
          case 'ul': return <ul key={k}>{b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}</ul>;
          case 'ol': return <ol key={k}>{b.items.map((it, j) => <li key={j}><Inline text={it} /></li>)}</ol>;
          case 'quote': return <blockquote key={k}><Inline text={b.text} /></blockquote>;
          default: return <p key={k}><Inline text={b.text} /></p>;
        }
      })}
    </div>
  );
}
