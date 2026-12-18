// Carte « certificat d'authenticité » à imprimer et glisser dans le colis : QR code vers la page du certificat.
// Ouvre une fenêtre d'impression (back-office) ; plusieurs certificats = plusieurs cartes sur la même feuille.
import signFont from '@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff2?url'; // police de la signature, aussi dans la fenêtre d'impression

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const certificateUrl = (code) => `${window.location.origin}/certificat/${code}`;

export async function printCertificateCards(certs, signature = '') {
  const win = window.open('', '_blank');
  if (!win) throw new Error('Autorisez les fenêtres pop-up pour imprimer les cartes.');
  const QRCode = (await import('qrcode')).default;
  const cards = await Promise.all(certs.map(async (c) => `
    <div class="card">
      <p class="t">Certificat d’authenticité</p>
      <p class="n">${esc(c.piece)}</p>
      ${c.custom ? `<p class="s">${esc(c.custom)}</p>` : ''}
      <img src="${await QRCode.toDataURL(certificateUrl(c.code), { width: 300, margin: 1 })}" alt="">
      <p class="s">N° ${esc(c.number)} · code ${esc(c.code)}</p>
      <p class="s">Pièce unique peinte à la main par Les galets d’Ambre</p>
      ${signature ? `<p class="sig">${esc(signature)}</p>` : ''}
      <p class="u">Scannez pour voir le certificat en ligne</p>
    </div>`));
  win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Certificats d’authenticité</title><style>
    @font-face{font-family:'Great Vibes';src:url('${new URL(signFont, window.location.origin).href}') format('woff2');font-display:block}
    .sig{margin:.5mm 0 0;font-family:'Great Vibes',cursive;font-size:17pt;line-height:1;color:#5a3e1b;transform:rotate(-3deg)}
    body{font-family:Georgia,serif;margin:10mm;color:#2b2118} .g{display:flex;flex-wrap:wrap;gap:6mm}
    .card{width:85mm;min-height:55mm;box-sizing:border-box;border:1.5px solid #c9a96e;border-radius:4mm;padding:4mm;text-align:center;break-inside:avoid}
    .t{margin:0;font-size:8pt;letter-spacing:2pt;text-transform:uppercase;color:#8a6d3b} .n{margin:1mm 0;font-size:12pt;font-weight:bold}
    img{width:26mm;height:26mm;margin:1mm 0} .s{margin:.5mm 0;font-size:7.5pt} .u{margin:1mm 0 0;font-size:7pt;font-style:italic;color:#6b5f50}
    @media print{.hint{display:none}}</style></head><body><p class="hint" style="font-family:system-ui">Format carte de visite (85 × 55 mm) : imprimez sur du papier épais et découpez.</p>
    <div class="g">${cards.join('')}</div><script>window.onload=()=>(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>setTimeout(()=>window.print(),300))<\/script></body></html>`);
  win.document.close();
}
