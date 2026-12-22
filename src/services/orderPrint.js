// Impression groupée des commandes (back-office) : un bon de préparation par commande, puis une planche avec toutes les cartes
// à glisser dans les colis (certificats d'authenticité, galets messages).
// La fenêtre s'ouvre tout de suite (sinon le navigateur la bloque après un chargement), puis se remplit.
import { certificateCardCss, certificateCardsHtml } from './certificateCard.js';
import { giftMessageCardCss, giftMessageCardsHtml } from './giftMessageCard.js';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const date = (iso) => (iso ? new Date(iso).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' }) : '');
const METHOD = { colissimo: 'Colissimo à domicile', relay: 'Point relais Mondial Relay', letter: 'Lettre suivie La Poste' };

function slip(o, certs) {
  const a = o.shipping;
  const address = o.relayPoint
    ? [o.customer.name, `Point relais : ${o.relayPoint.name}`, o.relayPoint.address, `${o.relayPoint.postalCode ?? ''} ${o.relayPoint.city ?? ''}`.trim(), o.relayPoint.country]
    : a ? [a.name, a.line1, a.line2, `${a.postalCode ?? ''} ${a.city ?? ''}`.trim(), a.state, a.country] : [o.customer.name, '(adresse non renseignée)'];
  const checks = [
    o.giftWrap && `Emballage cadeau${o.giftWrap.message ? ` — petit mot à écrire : « ${esc(o.giftWrap.message)} »` : ''}`,
    o.giftMessage && `Carte galet message${o.giftMessage.toName ? ` pour ${esc(o.giftMessage.toName)}` : ''} (planche de cartes)`,
    certs.length > 0 && `Certificat${certs.length > 1 ? 's' : ''} n° ${certs.map((c) => esc(c.number)).join(', ')} (planche de cartes)`,
    'Colis fermé et étiquette collée',
  ].filter(Boolean);
  return `
  <section class="slip">
    <header><div><p class="k">Bon de préparation</p><h1>${esc(o.id)}</h1></div>
      <p class="r">Payée le ${esc(date(o.payment?.paidAt ?? o.date))}<br>${esc(METHOD[o.shippingCost?.method] ?? 'Livraison')}</p></header>
    <div class="cols">
      <div><p class="k">Destinataire</p><p>${address.filter(Boolean).map(esc).join('<br>')}</p>${o.phone ? `<p>Tél. ${esc(o.phone)}</p>` : ''}</div>
      <div><p class="k">Client</p><p>${esc(o.customer.name)}<br>${esc(o.customer.email)}</p></div>
    </div>
    <table><thead><tr><th class="q">Qté</th><th>Article</th><th>Personnalisation</th><th class="c">Prêt</th></tr></thead><tbody>
      ${o.items.map((i) => `<tr><td class="q">${esc(i.qty ?? 1)}</td><td>${esc(i.name)}</td><td>${esc(i.custom?.summary ?? '')}${i.custom?.note ? `<br><em>${esc(i.custom.note)}</em>` : ''}</td><td class="c">☐</td></tr>`).join('')}
    </tbody></table>
    <p class="k">À ne pas oublier</p>
    <ul class="checks">${checks.map((c) => `<li>☐ ${c}</li>`).join('')}</ul>
  </section>`;
}

/**
 * orders : commandes telles que les renvoie GET /api/orders (avec giftMessage) ;
 * loadCertificates(order) -> Promise<certificat[]> (option certificats désactivée : renvoyer []) ;
 * signature : signature des certificats (texte, ou fonction lue une fois les certificats chargés).
 */
export async function printOrderBatch(orders, { loadCertificates, signature = '' } = {}) {
  const win = window.open('', '_blank');
  if (!win) throw new Error('Autorisez les fenêtres pop-up pour imprimer.');
  win.document.write('<p style="font-family:system-ui;margin:2rem">Préparation de l’impression…</p>');
  try {
    const QRCode = (await import('qrcode')).default;
    const certsByOrder = await Promise.all(orders.map((o) => (loadCertificates ? loadCertificates(o).catch(() => []) : Promise.resolve([]))));
    const allCerts = certsByOrder.flat();
    const gifts = orders.filter((o) => o.giftMessage?.token).map((o) => o.giftMessage);
    const sig = typeof signature === 'function' ? signature() : signature; // connue après le chargement des certificats
    const cards = (allCerts.length ? await certificateCardsHtml(allCerts, sig, QRCode) : '') + (gifts.length ? await giftMessageCardsHtml(gifts, QRCode) : '');

    win.document.open();
    win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Préparation de ${orders.length} commande${orders.length > 1 ? 's' : ''}</title><style>
      ${certificateCardCss()}${giftMessageCardCss()}
      body{font-family:system-ui,-apple-system,'Segoe UI',sans-serif;margin:12mm;color:#1d1a16;font-size:10.5pt}
      .slip{break-after:page;page-break-after:always} .slip:last-of-type{break-after:auto}
      header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:2px solid #1d1a16;padding-bottom:3mm;margin-bottom:5mm}
      h1{margin:0;font-size:22pt} .k{margin:0 0 1mm;font-size:8pt;font-weight:700;letter-spacing:1pt;text-transform:uppercase;color:#6b5f50} .r{margin:0;text-align:right}
      .cols{display:grid;grid-template-columns:1fr 1fr;gap:8mm;margin-bottom:5mm} .cols p{margin:0 0 1mm}
      table{width:100%;border-collapse:collapse;margin-bottom:5mm} th,td{border-bottom:1px solid #d9cdb8;padding:2mm;text-align:left;vertical-align:top}
      th{font-size:8pt;text-transform:uppercase;letter-spacing:.5pt;color:#6b5f50} .q{width:12mm;text-align:center} td.c{width:12mm;text-align:center;font-size:14pt} th.c{width:12mm;text-align:center}
      .checks{list-style:none;margin:0;padding:0} .checks li{margin:0 0 2mm;font-size:11pt}
      .cards h2{font-size:13pt;margin:0 0 2mm} .cards p.i{margin:0 0 4mm;color:#6b5f50} .g{display:flex;flex-wrap:wrap;gap:6mm;font-family:Georgia,serif;color:#2b2118}
      @media print{.hint{display:none}}
    </style></head><body>
      <p class="hint">${orders.length} bon${orders.length > 1 ? 's' : ''} de préparation${cards ? ', puis la planche de cartes (papier épais conseillé, à découper)' : ''}.</p>
      ${orders.map((o, i) => slip(o, certsByOrder[i])).join('')}
      ${cards ? `<section class="cards"><h2>Cartes à glisser dans les colis</h2><p class="i">Format carte de visite (85 × 55 mm) : imprimez sur du papier épais et découpez. Le contenu des galets messages n’apparaît jamais.</p><div class="g">${cards}</div></section>` : ''}
      <script>window.onload=()=>(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>setTimeout(()=>window.print(),300))<\/script>
    </body></html>`);
    win.document.close();
  } catch (err) {
    win.close();
    throw err;
  }
}
