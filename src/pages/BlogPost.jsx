import { useParams } from 'react-router-dom';
import { Link } from 'react-router-dom';
import { PageLoader } from '../components/ui/Loaders.jsx';
import RichText from '../components/RichText.jsx';
import NotFound from './NotFound.jsx';
import { api } from '../services/api.js';
import useQuery from '../services/useQuery.js';
import useSeo, { SITE_NAME, SITE_URL } from '../services/seo.js';
import { plainText } from '../services/markdown.js';
import { useI18n } from '../i18n/I18nProvider.jsx';
import { PostCard, postDate, postExcerpt, postTitle } from './Blog.jsx';

// Un article : /blog/{adresse} (anglais : /en/blog/{adresse}) ; texte anglais facultatif, sinon le français
export default function BlogPost() {
  const { slug } = useParams();
  const { t, l, lang } = useI18n();
  const query = useQuery(() => api.blog.get(slug), [slug]); // GET /api/blog/{slug}
  const post = query.data;
  const body = post ? ((lang === 'en' && post.bodyEn) || post.body) : '';
  const description = post ? (postExcerpt(post, lang) || plainText(body).slice(0, 158)) : '';

  useSeo(post ? {
    title: postTitle(post, lang), description, path: `/blog/${post.slug}`, image: post.cover ?? undefined, type: 'article',
    jsonLd: {
      '@context': 'https://schema.org', '@type': 'BlogPosting', headline: postTitle(post, lang), description,
      image: post.cover ? [post.cover] : undefined, datePublished: post.publishedAt, dateModified: post.updatedAt,
      author: { '@type': 'Organization', name: SITE_NAME, url: SITE_URL }, publisher: { '@type': 'Organization', name: SITE_NAME, logo: { '@type': 'ImageObject', url: `${SITE_URL}/logo.png` } },
      mainEntityOfPage: `${SITE_URL}/blog/${post.slug}`, inLanguage: lang === 'en' && post.bodyEn ? 'en-GB' : 'fr-FR',
    },
  } : { title: t('blog.title'), path: `/blog/${slug}`, noindex: true });

  if (query.error?.status === 404) return <NotFound />;
  if (!post) return query.error ? <section className="section container"><p className="notice notice--error" role="alert">{t('blog.loadError')}</p></section> : <PageLoader />;

  return (
    <article className="section post">
      <div className="container post__container">
        <p className="post__back"><Link to={l('/blog')}>← {t('blog.back')}</Link></p>
        <h1>{postTitle(post, lang)}</h1>
        <p className="post__meta">{postDate(post.publishedAt, lang)} · {t('blog.minutes', { n: post.readingMinutes })}</p>
        {post.cover && <img className="post__cover" src={post.cover} alt="" />}
        <RichText source={body} className="richtext post__body" />
        {post.more?.length > 0 && (
          <aside className="post__more">
            <h2>{t('blog.more')}</h2>
            <div className="post-grid">{post.more.map((p) => <PostCard key={p.id} post={p} />)}</div>
          </aside>
        )}
      </div>
    </article>
  );
}
