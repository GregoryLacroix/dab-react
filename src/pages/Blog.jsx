import { Link } from 'react-router-dom';
import { PageLoader } from '../components/ui/Loaders.jsx';
import Button from '../components/ui/Button.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo from '../services/seo.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { useSearchParams } from 'react-router-dom';

export const postTitle = (p, lang) => (lang === 'en' && p.titleEn) || p.title;
export const postExcerpt = (p, lang) => (lang === 'en' && p.excerptEn) || p.excerpt;
export const postDate = (iso, lang) => new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Paris' }).format(new Date(iso));

// Carte d'article (liste du blog, « À lire aussi »)
export function PostCard({ post }) {
  const { t, l, lang } = useI18n();
  return (
    <article className="post-card">
      <Link to={l(`/blog/${post.slug}`)} className="post-card__link">
        {post.cover ? <img className="post-card__img" src={post.cover} alt="" loading="lazy" decoding="async" /> : <div className="post-card__img post-card__img--empty" aria-hidden="true">🖌️</div>}
        <div className="post-card__body">
          <p className="post-card__meta">{postDate(post.publishedAt, lang)} · {t('blog.minutes', { n: post.readingMinutes })}</p>
          <h2>{postTitle(post, lang)}</h2>
          {postExcerpt(post, lang) && <p>{postExcerpt(post, lang)}</p>}
          <span className="post-card__more">{t('blog.read')}</span>
        </div>
      </Link>
    </article>
  );
}

// Blog de l'atelier : /blog (anglais : /en/blog), si le blog est activé dans le back-office
export default function Blog() {
  const { t } = useI18n();
  const [params, setParams] = useSearchParams();
  const page = Math.max(1, Number(params.get('page')) || 1);
  const query = useQuery(() => api.blog.list(page, 12), [page]); // GET /api/blog
  const enabled = query.data?.enabled !== false;
  const posts = query.data?.data ?? [];
  const meta = query.data?.meta;
  useSeo({ title: t('blog.seoTitle'), description: t('blog.seoDesc'), path: '/blog', noindex: !enabled || page > 1 });

  return (
    <section className="section">
      <div className="container">
        <h1>{t('blog.title')}</h1>
        <p className="lead">{t('blog.intro')}</p>
        {query.loading && !query.data && <PageLoader />}
        {query.error && <p className="notice notice--error" role="alert">{t('blog.loadError')}</p>}
        {query.data && !enabled && <p className="notice">{t('blog.disabled')}</p>}
        {query.data && enabled && posts.length === 0 && <p className="notice">{t('blog.none')}</p>}
        <div className="post-grid">{posts.map((p) => <PostCard key={p.id} post={p} />)}</div>
        {meta && meta.pageCount > 1 && (
          <div className="post-pager">
            {page > 1 && <Button variant="ghost" onClick={() => setParams(page > 2 ? { page: page - 1 } : {})}>{t('blog.newer')}</Button>}
            {page < meta.pageCount && <Button variant="ghost" onClick={() => setParams({ page: page + 1 })}>{t('blog.older')}</Button>}
          </div>
        )}
      </div>
    </section>
  );
}
