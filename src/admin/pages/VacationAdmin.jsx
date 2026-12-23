import { useEffect, useState } from 'react';
import { api } from '../../services/api.js';
import { setContentCache, useContent } from '../../store/store.js';
import { shift, vacationDate, vacationState } from '../../services/vacation.js';
import useUnsavedChanges from '../useUnsavedChanges.js';
import { Btn, Card, ErrorBox, PageHeader, inputCls } from '../ui.jsx';
import { useI18n } from '../../i18n/I18nProvider.jsx';

const DEFAULT = { from: '', to: '', mode: 'delay', announceDays: 7, message: '', messageEn: '' };

// Mode vacances : dates de fermeture, délai d'expédition ou panier en pause, bandeau sur le site. Retour automatique.
export default function VacationAdmin() {
  const content = useContent();
  const { t } = useI18n();
  const [on, setOn] = useState(!!content.features?.vacation);
  const [v, setV] = useState({ ...DEFAULT, ...(content.vacation ?? {}) });
  const [baseline, setBaseline] = useState(() => JSON.stringify([!!content.features?.vacation, { ...DEFAULT, ...(content.vacation ?? {}) }]));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);
  const [done, setDone] = useState('');
  const dirty = JSON.stringify([on, v]) !== baseline;
  // Le contenu du site arrive parfois après l'ouverture de la page : on reprend les valeurs enregistrées tant que rien n'a été modifié
  const savedKey = JSON.stringify([!!content.features?.vacation, { ...DEFAULT, ...(content.vacation ?? {}) }]);
  useEffect(() => {
    if (!dirty && savedKey !== baseline) {
      const [savedOn, savedV] = JSON.parse(savedKey);
      setOn(savedOn); setV(savedV); setBaseline(savedKey);
    }
  }, [savedKey]); // eslint-disable-line react-hooks/exhaustive-deps
  const patch = (k, value) => setV((x) => ({ ...x, [k]: value }));

  const datesError = on && (!v.from || !v.to) ? 'Indiquez les deux dates.' : v.from && v.to && v.to < v.from ? 'La date de retour est avant le départ.' : null;
  const save = async () => {
    if (datesError) { setError(new Error(datesError)); return; }
    setSaving(true); setError(null); setDone('');
    try {
      const saved = await api.content.save({ features: { ...content.features, vacation: on }, vacation: { ...v, announceDays: Number(v.announceDays) || 0 } }); // PUT /api/content
      setContentCache(saved);
      setBaseline(JSON.stringify([on, { ...v, announceDays: Number(v.announceDays) || 0 }]));
      setDone(on ? 'Mode vacances enregistré : le site s’adapte tout seul aux dates.' : 'Mode vacances désactivé.');
    } catch (e) { setError(e); }
    setSaving(false);
  };
  useUnsavedChanges(dirty, () => { if (!saving) save(); });

  // Aperçu : état aux dates saisies (même calcul que le site), y compris avant enregistrement
  const preview = vacationState({ features: { vacation: on }, vacation: v });
  const atStart = v.from ? vacationState({ features: { vacation: true }, vacation: v }, v.from) : null;
  const d = (ymd) => vacationDate(ymd, 'fr');
  const banner = (s) => t(s.state === 'upcoming' ? (s.mode === 'pause' ? 'vacation.upcomingPause' : 'vacation.upcomingDelay') : (s.mode === 'pause' ? 'vacation.closedPause' : 'vacation.closedDelay'),
    { from: d(s.from), to: d(s.to), reopens: d(s.reopens), last: d(s.lastOrderDay) });

  return (
    <>
      <PageHeader title="Mode vacances">
        <Btn loading={saving} disabled={!dirty} onClick={save}>Enregistrer</Btn>
      </PageHeader>
      <p className="mb-2 max-w-3xl text-sm text-black/80">Indiquez vos dates d’absence : le site affiche un bandeau quelques jours avant et pendant la fermeture, puis tout revient à la normale le lendemain de votre retour, sans rien faire.</p>
      <p className="mb-4 min-h-[1.25rem] text-sm font-medium" role="status">
        {dirty ? <span className="text-amber-800">● Modifications non enregistrées (Ctrl + S)</span> : <span className="text-emerald-800">{done}</span>}
      </p>
      {error && <div className="mb-4"><ErrorBox error={error} /></div>}

      <div className="grid max-w-3xl gap-5">
        <Card className="grid gap-4 p-4 sm:p-5">
          <label className="flex cursor-pointer items-center gap-3 font-semibold">
            <input type="checkbox" className="h-5 w-5" checked={on} onChange={(e) => setOn(e.target.checked)} /> Activer le mode vacances
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-medium">Premier jour de fermeture
              <input type="date" className={inputCls} value={v.from} onChange={(e) => patch('from', e.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-medium">Dernier jour de fermeture
              <input type="date" className={inputCls} value={v.to} min={v.from || undefined} onChange={(e) => patch('to', e.target.value)} />
            </label>
          </div>
          {datesError && <p className="-mt-2 text-sm text-red-700">{datesError}</p>}
          <fieldset className="grid gap-2 text-sm">
            <legend className="mb-1 font-medium">Pendant la fermeture</legend>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-sand-200 bg-white p-3">
              <input type="radio" name="mode" className="mt-0.5 h-5 w-5" checked={v.mode === 'delay'} onChange={() => patch('mode', 'delay')} />
              <span><strong>Les clients peuvent commander</strong><span className="block text-black/70">Les commandes sont acceptées ; le bandeau et le panier annoncent l’expédition à votre retour.</span></span>
            </label>
            <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-sand-200 bg-white p-3">
              <input type="radio" name="mode" className="mt-0.5 h-5 w-5" checked={v.mode === 'pause'} onChange={() => patch('mode', 'pause')} />
              <span><strong>Le panier est en pause</strong><span className="block text-black/70">Le site reste visible et le panier est gardé, mais le bouton « Commander » est désactivé jusqu’à votre retour. Ateliers, devis et cartes cadeaux restent possibles.</span></span>
            </label>
          </fieldset>
          <label className="flex flex-wrap items-center gap-2 text-sm font-medium">Annoncer la fermeture
            <input type="number" min={0} max={30} className={`${inputCls} w-20`} value={v.announceDays} onChange={(e) => patch('announceDays', e.target.value)} />
            jours avant
          </label>
          <label className="grid gap-1 text-sm font-medium">Petit mot en plus (facultatif)
            <input className={inputCls} maxLength={300} placeholder="Ex. : Je pars ramasser de nouveaux galets en Bretagne !" value={v.message} onChange={(e) => patch('message', e.target.value)} />
          </label>
          <label className="grid gap-1 text-sm font-medium">Petit mot en anglais (facultatif)
            <input className={inputCls} maxLength={300} value={v.messageEn} onChange={(e) => patch('messageEn', e.target.value)} />
          </label>
        </Card>

        {v.from && v.to && !datesError && atStart && (
          <Card className="grid gap-3 p-4 sm:p-5 text-sm">
            <h2 className="text-lg font-semibold">Aperçu du bandeau</h2>
            <p className="text-black/70">Aujourd’hui : <strong>{!on ? 'mode vacances désactivé' : preview.state === 'off' ? 'rien n’est affiché pour l’instant' : preview.state === 'upcoming' ? 'la fermeture est annoncée' : preview.pause ? 'atelier fermé, panier en pause' : 'atelier fermé, commandes acceptées'}</strong>.</p>
            {Number(v.announceDays) > 0 && <div className="rounded-lg bg-[#e8f1f6] px-4 py-3 text-[#12384a]">🏖️ {banner({ ...atStart, state: 'upcoming' })}{v.message && ` ${v.message}`}<span className="mt-1 block text-xs opacity-70">Du {d(shift(v.from, -Number(v.announceDays)))} au {d(atStart.lastOrderDay)}</span></div>}
            <div className="rounded-lg bg-[#e8f1f6] px-4 py-3 text-[#12384a]">🏖️ {banner(atStart)}{v.message && ` ${v.message}`}<span className="mt-1 block text-xs opacity-70">Du {d(v.from)} au {d(v.to)} ; plus rien à partir du {d(atStart.reopens)}</span></div>
          </Card>
        )}
      </div>
    </>
  );
}
