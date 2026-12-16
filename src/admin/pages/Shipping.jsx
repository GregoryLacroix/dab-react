import { useEffect, useState } from 'react';
import { api } from '../../services/api.js';
import { Btn, Card, ErrorBox, Field, Loading, PageHeader, inputCls } from '../ui.jsx';

const blankBracket = { upToG: '', price: '' };
const blankZone = { name: '', countries: '', freeFrom: '', brackets: [{ upToG: 500, price: '' }] };
const METHODS = [
  ['colissimo', 'Colissimo à domicile', 'Le colis est livré chez le client (ou dans sa boîte aux lettres). Tarifs : zones ci-dessous.'],
  ['relay', 'Point relais Mondial Relay', 'Le client choisit un point relais sur une carte au moment de commander. Moins cher pour lui, pratique s’il travaille en journée.'],
  ['letter', 'Lettre suivie La Poste', 'Pour les petites pièces fines et légères qui tiennent dans une enveloppe (épaisseur de 3 cm maximum). Fixez un poids maximum bas.'],
];

const zonesFromApi = (zones) => zones.map((z) => ({ name: z.name, countries: z.countries.join(', '), freeFrom: z.freeFrom ?? '', brackets: z.brackets.map((b) => ({ upToG: b.upToG, price: b.price })) }));
const num = (v) => (v === '' ? '' : Number(String(v).replace(',', '.')));
const zonesToApi = (zones) => zones.map((z) => ({ name: z.name, countries: z.countries, freeFrom: num(z.freeFrom), brackets: z.brackets.map((b) => ({ upToG: num(b.upToG), price: num(b.price) })) }));

// Frais de port : modes de livraison (Colissimo, point relais, lettre suivie), chacun avec ses tarifs par zone et par poids
export default function Shipping() {
  const [form, setForm] = useState(null);
  const [error, setError] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);

  const fromApi = (s) => ({
    enabled: s.enabled, defaultItemWeightG: String(s.defaultItemWeightG), packagingG: String(s.packagingG),
    zones: zonesFromApi(s.zones),
    methods: Object.fromEntries(Object.entries(s.methods).map(([id, m]) => [id, { ...m, brand: (m.brand ?? '').trimEnd(), zones: m.zones ? zonesFromApi(m.zones) : undefined }])),
  });
  useEffect(() => { api.shipping.adminGet().then((s) => setForm(fromApi(s)), setError); }, []);
  const setMethod = (id, patch) => setForm((f) => ({ ...f, methods: { ...f.methods, [id]: { ...f.methods[id], ...patch } } }));

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    setSaved(false);
    try {
      const res = await api.shipping.adminSave({
        enabled: form.enabled, defaultItemWeightG: num(form.defaultItemWeightG), packagingG: num(form.packagingG),
        zones: zonesToApi(form.zones),
        methods: Object.fromEntries(Object.entries(form.methods).map(([id, m]) => [id, { ...m, zones: m.zones ? zonesToApi(m.zones) : undefined }])),
      });
      setForm(fromApi(res));
      setSaved(true);
    } catch (err) {
      setErrors(Object.keys(err.violations ?? {}).length ? err.violations : { form: err.message });
    } finally {
      setBusy(false);
    }
  };

  if (error) return <ErrorBox error={error} />;
  if (!form) return <Loading />;
  const hasErrors = Object.keys(errors).length > 0;

  return (
    <>
      <PageHeader title="Frais de port et livraison" />
      <p className="mb-4 text-sm text-black/80">
        Le client choisit son pays puis son mode de livraison dans le panier ; le prix dépend du mode, du pays (zone) et du poids du colis
        (poids des produits renseigné dans chaque fiche + emballage). Il est recalculé par le serveur et envoyé tel quel à Stripe.
      </p>
      <form onSubmit={save} className="grid gap-4" noValidate>
        <Card className="grid gap-4 p-4 sm:grid-cols-3">
          <label className="flex items-center gap-2 text-sm font-medium sm:col-span-3">
            <input type="checkbox" checked={form.enabled} onChange={(e) => setForm({ ...form, enabled: e.target.checked })} />
            Calculer les frais de port sur le site (sinon aucun frais n’est ajouté par le site)
          </label>
          <Field label="Poids retenu si le produit n’a pas de poids (g)" error={errors.defaultItemWeightG}><input className={inputCls} inputMode="numeric" value={form.defaultItemWeightG} onChange={(e) => setForm({ ...form, defaultItemWeightG: e.target.value })} /></Field>
          <Field label="Poids de l’emballage (g)" error={errors.packagingG}><input className={inputCls} inputMode="numeric" value={form.packagingG} onChange={(e) => setForm({ ...form, packagingG: e.target.value })} /></Field>
        </Card>
        {errors.methods && <p className="text-sm text-red-700" role="alert">{errors.methods}</p>}

        {METHODS.map(([id, title, help]) => {
          const m = form.methods[id];
          const p = `methods.${id}`;
          return (
            <Card key={id} className="grid gap-4 p-4">
              <div>
                <label className="flex items-center gap-2 text-base font-semibold">
                  <input type="checkbox" className="h-5 w-5" checked={m.enabled} onChange={(e) => setMethod(id, { enabled: e.target.checked })} />
                  {title}
                </label>
                <p className="mt-1 text-sm text-black/70">{help}</p>
              </div>
              {m.enabled && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Nom affiché au client" error={errors[`${p}.label`]}><input className={inputCls} value={m.label} maxLength={60} onChange={(e) => setMethod(id, { label: e.target.value })} /></Field>
                    <Field label="Nom affiché (anglais)" error={errors[`${p}.labelEn`]}><input className={inputCls} value={m.labelEn} maxLength={60} onChange={(e) => setMethod(id, { labelEn: e.target.value })} /></Field>
                    <Field label="Délai indiqué (facultatif)" error={errors[`${p}.delay`]}><input className={inputCls} value={m.delay} maxLength={80} onChange={(e) => setMethod(id, { delay: e.target.value })} /></Field>
                    <Field label="Délai indiqué (anglais)" error={errors[`${p}.delayEn`]}><input className={inputCls} value={m.delayEn} maxLength={80} onChange={(e) => setMethod(id, { delayEn: e.target.value })} /></Field>
                  </div>
                  {id === 'relay' && (
                    <Field label="Code enseigne Mondial Relay" error={errors[`${p}.brand`]}
                      hint="« BDTEST » = code de test : la carte fonctionne pour essayer. Remplacez-le par le code de votre contrat Mondial Relay (8 caractères) avant d’ouvrir ce mode aux clients.">
                      <input className={`${inputCls} max-w-[12rem] font-mono uppercase`} value={m.brand} maxLength={8} onChange={(e) => setMethod(id, { brand: e.target.value.toUpperCase() })} />
                    </Field>
                  )}
                  {id === 'relay' && (m.brand ?? '').startsWith('BDTEST') && (
                    <p className="rounded-lg bg-amber-100 px-3 py-2 text-sm text-amber-900">Code de test : n’activez ce mode pour les clients qu’après avoir saisi le code de votre contrat.</p>
                  )}
                  {id === 'colissimo'
                    ? <Zones zones={form.zones} onChange={(zones) => setForm((f) => ({ ...f, zones }))} errors={errors} prefix="zones" />
                    : <Zones zones={m.zones} onChange={(zones) => setMethod(id, { zones })} errors={errors} prefix={`${p}.zones`} />}
                </>
              )}
            </Card>
          );
        })}

        {errors.form && <p className="text-sm text-red-700" role="alert">{errors.form}</p>}
        {hasErrors && !errors.form && <p className="text-sm text-red-700" role="alert">Certains champs sont invalides : voir les messages en rouge.</p>}
        <div className="flex items-center gap-3">
          <Btn type="submit" loading={busy}>Enregistrer</Btn>
          {saved && <span className="text-sm text-green-800" role="status">Enregistré.</span>}
        </div>
      </form>
    </>
  );
}

// Zones d'un mode : pays, livraison offerte dès, tarifs par tranche de poids
function Zones({ zones, onChange, errors, prefix }) {
  const setZone = (i, patch) => onChange(zones.map((z, k) => (k === i ? { ...z, ...patch } : z)));
  const setBracket = (i, j, patch) => setZone(i, { brackets: zones[i].brackets.map((b, m) => (m === j ? { ...b, ...patch } : b)) });
  return (
    <div className="grid gap-3">
      {errors[prefix] && <p className="text-sm text-red-700" role="alert">{errors[prefix]}</p>}
      {zones.map((z, i) => (
        <div key={i} className="grid gap-3 rounded-lg border border-sand-200 p-3">
          <div className="grid gap-4 sm:grid-cols-3">
            <Field label="Nom de la zone" error={errors[`${prefix}.${i}.name`]}><input className={inputCls} value={z.name} onChange={(e) => setZone(i, { name: e.target.value })} maxLength={40} /></Field>
            <Field label="Pays (codes à 2 lettres)" error={errors[`${prefix}.${i}.countries`]}><input className={inputCls} value={z.countries} placeholder="FR, BE, DE" onChange={(e) => setZone(i, { countries: e.target.value })} /></Field>
            <Field label="Livraison offerte dès (€, facultatif)" error={errors[`${prefix}.${i}.freeFrom`]}><input className={inputCls} inputMode="decimal" value={z.freeFrom} onChange={(e) => setZone(i, { freeFrom: e.target.value })} /></Field>
          </div>
          <div>
            <span className="mb-1 block text-sm font-medium">Tarifs par tranche de poids du colis (au-delà de la dernière tranche, ce mode n’est pas proposé)</span>
            {errors[`${prefix}.${i}.brackets`] && <p className="text-xs text-red-700" role="alert">{errors[`${prefix}.${i}.brackets`]}</p>}
            <div className="grid gap-2">
              {z.brackets.map((b, j) => (
                <div key={j} className="flex flex-wrap items-start gap-2 text-sm">
                  <span className="pt-2">Jusqu’à</span>
                  <div><input className={`${inputCls} w-28`} inputMode="numeric" aria-label="Poids maximum en grammes" value={b.upToG} onChange={(e) => setBracket(i, j, { upToG: e.target.value })} />{errors[`${prefix}.${i}.brackets.${j}.upToG`] && <span role="alert" className="block text-xs text-red-700">{errors[`${prefix}.${i}.brackets.${j}.upToG`]}</span>}</div>
                  <span className="pt-2">g :</span>
                  <div><input className={`${inputCls} w-28`} inputMode="decimal" aria-label="Tarif en euros" value={b.price} onChange={(e) => setBracket(i, j, { price: e.target.value })} />{errors[`${prefix}.${i}.brackets.${j}.price`] && <span role="alert" className="block text-xs text-red-700">{errors[`${prefix}.${i}.brackets.${j}.price`]}</span>}</div>
                  <span className="pt-2">€</span>
                  <Btn variant="ghost" className="text-red-700" onClick={() => setZone(i, { brackets: z.brackets.filter((_, m) => m !== j) })}>Retirer</Btn>
                </div>
              ))}
            </div>
            <div className="mt-2 flex gap-2">
              <Btn variant="ghost" onClick={() => setZone(i, { brackets: [...z.brackets, { ...blankBracket }] })}>Ajouter une tranche</Btn>
              <Btn variant="ghost" className="text-red-700" onClick={() => onChange(zones.filter((_, k) => k !== i))}>Supprimer la zone</Btn>
            </div>
          </div>
        </div>
      ))}
      <div><Btn variant="ghost" onClick={() => onChange([...zones, { ...blankZone, brackets: [{ ...blankBracket }] }])}>Ajouter une zone</Btn></div>
    </div>
  );
}
