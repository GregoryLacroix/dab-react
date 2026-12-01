import { useState } from 'react';
import { api } from '../../services/api.js';
import useQuery from '../../services/useQuery.js';
import usePaged, { useDebounced } from '../usePaged.js';
import { Btn, Card, ConfirmDialog, ErrorBox, Field, Loading, PageHeader, Pagination, formatDate, inputCls } from '../ui.jsx';

const empty = { subject: '', subjectEn: '', body: '', bodyEn: '', buttonLabel: '', buttonLabelEn: '', buttonUrl: '' };
const STATUS = { 'en cours': 'bg-amber-100 text-amber-800', 'terminée': 'bg-emerald-100 text-emerald-800', 'annulée': 'bg-red-100 text-red-800' };

// Newsletter : abonnés (double confirmation faite par le visiteur), rédaction, essai, envoi
export default function Newsletter() {
  const summary = useQuery(() => api.newsletter.summary(), []);
  const [filter, setFilter] = useState('');
  const [q, setQ] = useState('');
  const dq = useDebounced(q);
  const paged = usePaged((p) => api.newsletter.subscribers(p), { status: filter, q: dq }, 10);

  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');
  const [info, setInfo] = useState('');
  const [confirmSend, setConfirmSend] = useState(false);
  const [target, setTarget] = useState(null);
  const [actionError, setActionError] = useState(null);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const confirmed = summary.data?.confirmed ?? 0;
  const running = summary.data?.campaigns?.find((c) => c.status === 'en cours');

  const post = async (mode) => {
    setBusy(mode); setErrors({}); setInfo(''); setActionError(null);
    try {
      const res = await api.newsletter.send({ ...form, mode });
      if (mode === 'test') setInfo(`Message d’essai envoyé à ${res.to}. Vérifiez votre boîte (et le dossier spam).`);
      else {
        setInfo(`Envoi lancé : ${res.sent} message(s) déjà parti(s) sur ${res.total}. Le reste part automatiquement par lots (tâche planifiée).`);
        setForm(empty);
        summary.reload();
      }
    } catch (err) {
      if (Object.keys(err.violations ?? {}).length) setErrors(err.violations); else setActionError(err);
    } finally {
      setBusy(''); setConfirmSend(false);
    }
  };
  const cancel = async (c) => {
    try { await api.newsletter.cancel(c.id); summary.reload(); } catch (err) { setActionError(err); }
  };
  const removeSubscriber = async () => {
    try { await api.newsletter.removeSubscriber(target.id); paged.reload(); summary.reload(); } catch (err) { setActionError(err); }
    setTarget(null);
  };

  return (
    <>
      <PageHeader title="Newsletter" />
      <p className="mb-4 text-sm text-black/80">
        Les visiteurs s’inscrivent depuis le pied de page du site, puis confirment par e-mail (double confirmation). Chaque message contient un lien de désinscription
        et l’adresse est alors supprimée. Les envois partent par lots toutes les 10 minutes pour respecter les limites de l’hébergeur.
      </p>
      {summary.error && <div className="mb-4"><ErrorBox error={summary.error} onRetry={summary.reload} /></div>}
      {actionError && <div className="mb-4"><ErrorBox error={actionError} /></div>}

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <Card className="p-4"><p className="text-sm text-black/70">Abonnés confirmés</p><p className="text-2xl font-semibold">{summary.data ? confirmed : '…'}</p></Card>
        <Card className="p-4"><p className="text-sm text-black/70">En attente de confirmation</p><p className="text-2xl font-semibold">{summary.data ? summary.data.pending : '…'}</p></Card>
        <Card className="p-4"><p className="text-sm text-black/70">Envoi en cours</p><p className="text-2xl font-semibold">{running ? `${running.sent + running.failed} / ${running.total}` : 'Aucun'}</p></Card>
      </div>

      <h2 className="mb-2 text-lg font-semibold">Écrire un message</h2>
      <Card className="mb-6 p-4">
        <form className="grid gap-4 sm:grid-cols-2" noValidate onSubmit={(e) => e.preventDefault()}>
          <Field label="Objet" error={errors.subject}><input className={inputCls} value={form.subject} onChange={set('subject')} maxLength={200} /></Field>
          <Field label="Objet (anglais, facultatif)" error={errors.subjectEn}><input className={inputCls} value={form.subjectEn} onChange={set('subjectEn')} maxLength={200} /></Field>
          <Field label="Message" hint="Une ligne vide = nouveau paragraphe. Les adresses https:// deviennent des liens." error={errors.body}>
            <textarea className={inputCls} rows={9} value={form.body} onChange={set('body')} />
          </Field>
          <Field label="Message (anglais, facultatif)" hint="Sans version anglaise, les abonnés anglophones reçoivent le français." error={errors.bodyEn}>
            <textarea className={inputCls} rows={9} value={form.bodyEn} onChange={set('bodyEn')} />
          </Field>
          <Field label="Texte du bouton (facultatif)" error={errors.buttonLabel}><input className={inputCls} value={form.buttonLabel} onChange={set('buttonLabel')} maxLength={60} /></Field>
          <Field label="Texte du bouton (anglais)" error={errors.buttonLabelEn}><input className={inputCls} value={form.buttonLabelEn} onChange={set('buttonLabelEn')} maxLength={60} /></Field>
          <Field label="Adresse du bouton" error={errors.buttonUrl} className="sm:col-span-2"><input className={inputCls} placeholder="https://dab.gregory-lacroix-pf.com/produits" value={form.buttonUrl} onChange={set('buttonUrl')} maxLength={500} /></Field>
          {errors.form && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{errors.form}</p>}
          {info && <p className="text-sm text-green-800 sm:col-span-2" role="status">{info}</p>}
          <div className="flex flex-wrap gap-2 sm:col-span-2">
            <Btn variant="secondary" loading={busy === 'test'} disabled={!!busy} onClick={() => post('test')}>M’envoyer un essai</Btn>
            <Btn loading={busy === 'send'} disabled={!!busy || !!running || confirmed === 0} onClick={() => setConfirmSend(true)}>Envoyer à {confirmed} abonné(s)</Btn>
          </div>
          {running && <p className="text-sm text-black/70 sm:col-span-2">Un envoi est déjà en cours : attendez qu’il se termine (ou annulez-le ci-dessous).</p>}
        </form>
      </Card>

      <h2 className="mb-2 text-lg font-semibold">Derniers envois</h2>
      <Card className="mb-6">
        <table className="w-full text-left text-sm">
          <thead><tr className="text-black/70"><th className="px-4 py-3 font-medium">Date</th><th className="px-4 py-3 font-medium">Objet</th><th className="px-4 py-3 font-medium">Envoyés</th><th className="px-4 py-3 font-medium">Statut</th><th className="px-4 py-3" /></tr></thead>
          <tbody>
            {(summary.data?.campaigns ?? []).map((c) => (
              <tr key={c.id} className="border-t border-sand-200">
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(c.createdAt)}</td>
                <td className="px-4 py-3">{c.subject}</td>
                <td className="px-4 py-3">{c.sent}/{c.total}{c.failed > 0 ? ` (${c.failed} échec${c.failed > 1 ? 's' : ''})` : ''}</td>
                <td className="px-4 py-3"><span className={`inline-block rounded-full px-3 py-1 text-xs font-semibold ${STATUS[c.status]}`}>{c.status}</span></td>
                <td className="px-4 py-3 text-right">{c.status === 'en cours' && <Btn variant="ghost" className="text-red-700" onClick={() => cancel(c)}>Annuler</Btn>}</td>
              </tr>
            ))}
            {summary.data && summary.data.campaigns.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center">Aucun envoi pour l’instant.</td></tr>}
          </tbody>
        </table>
        {summary.loading && !summary.data && <Loading />}
      </Card>

      <h2 className="mb-2 text-lg font-semibold">Abonnés</h2>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        {[['', 'Tous'], ['confirmé', 'Confirmés'], ['en attente', 'En attente']].map(([key, label]) => (
          <button key={key} type="button" aria-pressed={filter === key} onClick={() => { setFilter(key); paged.resetPage(); }}
            className={`rounded-full border px-3 py-1 text-sm ${filter === key ? 'border-black bg-black text-white' : 'border-sand-200 bg-white'}`}>{label}</button>
        ))}
        <input className={`${inputCls} max-w-xs`} type="search" placeholder="Rechercher une adresse" aria-label="Rechercher une adresse" value={q} onChange={(e) => { setQ(e.target.value); paged.resetPage(); }} />
      </div>
      {paged.error && <div className="mb-4"><ErrorBox error={paged.error} onRetry={paged.reload} /></div>}
      <Card aria-busy={paged.loading}>
        <table className="w-full text-left text-sm">
          <thead><tr className="text-black/70"><th className="px-4 py-3 font-medium">Adresse</th><th className="px-4 py-3 font-medium">Langue</th><th className="px-4 py-3 font-medium">Inscrit le</th><th className="px-4 py-3 font-medium">Statut</th><th className="px-4 py-3" /></tr></thead>
          <tbody>
            {paged.items.map((s) => (
              <tr key={s.id} className="border-t border-sand-200">
                <td className="px-4 py-3 break-all">{s.email}</td>
                <td className="px-4 py-3 uppercase">{s.lang}</td>
                <td className="px-4 py-3 whitespace-nowrap">{formatDate(s.createdAt)}</td>
                <td className="px-4 py-3">{s.status}</td>
                <td className="px-4 py-3 text-right"><Btn variant="ghost" className="text-red-700" onClick={() => setTarget(s)}>Supprimer</Btn></td>
              </tr>
            ))}
            {!paged.loading && paged.items.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center">Aucun abonné.</td></tr>}
          </tbody>
        </table>
        {paged.loading && paged.items.length === 0 && <Loading />}
        <Pagination {...paged.pager} />
      </Card>

      {confirmSend && (
        <ConfirmDialog title="Envoyer la newsletter ?" confirmLabel="Envoyer" onCancel={() => setConfirmSend(false)} onConfirm={() => post('send')}
          message={`Ce message va partir à ${confirmed} abonné(s) confirmé(s). Avez-vous envoyé un essai et relu le résultat ? L’envoi ne peut pas être repris une fois parti (seulement annulé pour les messages restants).`} />
      )}
      {target && <ConfirmDialog title="Supprimer cet abonné ?" message={`${target.email} ne recevra plus rien et son adresse sera effacée.`} onCancel={() => setTarget(null)} onConfirm={removeSubscriber} />}
    </>
  );
}
