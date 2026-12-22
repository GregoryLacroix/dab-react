// Carte « galet message » à imprimer et glisser dans le colis : QR code vers la page du message (/message/{token}).
// Ouvre une fenêtre d'impression (back-office) ; plusieurs messages = plusieurs cartes sur la même feuille.
// Le contenu du message n'est jamais imprimé : il reste privé, seule la personne qui scanne la carte le découvre.
import handFont from '@fontsource/great-vibes/files/great-vibes-latin-400-normal.woff2?url';

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const giftMessageUrl = (token) => `${window.location.origin}/message/${token}`;

// Styles des cartes galet message (partagés avec l'impression groupée des commandes)
export const giftMessageCardCss = () => `
    @font-face{font-family:'Great Vibes';src:url('${new URL(handFont, window.location.origin).href}') format('woff2');font-display:block}
    .card.gm{width:85mm;min-height:55mm;box-sizing:border-box;border:1.5px dashed #c9a96e;border-radius:4mm;padding:3.5mm 4mm;text-align:center;break-inside:avoid;
      background:#fffdf8;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .gm .t{margin:0;font-family:'Great Vibes',cursive;font-size:19pt;line-height:1.05;color:#5a3e1b}
    .gm .h{margin:.5mm 0 1mm;font-size:9pt;letter-spacing:.6pt;text-transform:uppercase;color:#8a6d3b}
    .gm img{width:25mm;height:25mm;margin:0} .gm .s{margin:1mm 0 0;font-size:7.5pt} .gm .u{margin:.3mm 0 0;font-size:6.5pt;font-style:italic;color:#6b5f50}
    .gm .b{margin:1mm 0 0;font-size:7pt;letter-spacing:.4pt;color:#8a6d3b}`;

/** HTML des cartes galet message (le contenu du message n'y figure jamais) */
export async function giftMessageCardsHtml(messages, QRCode) {
  return (await Promise.all(messages.map(async (m) => `
    <div class="card gm">
      <p class="t">${m.toName ? `Pour ${esc(m.toName)}` : 'Pour vous'}</p>
      <p class="h">Un message vous attend…</p>
      <img src="${await QRCode.toDataURL(giftMessageUrl(m.token), { width: 300, margin: 1 })}" alt="">
      <p class="s">Scannez-moi avec l’appareil photo de votre téléphone</p>
      <p class="u">A message for you · scan me</p>
      <p class="b">Les galets d’Ambre</p>
    </div>`))).join('');
}

/** @param {{ token: string, toName?: string|null }[]} messages */
export async function printGiftMessageCards(messages) {
  const win = window.open('', '_blank');
  if (!win) throw new Error('Autorisez les fenêtres pop-up pour imprimer les cartes.');
  const QRCode = (await import('qrcode')).default;
  const cards = await giftMessageCardsHtml(messages, QRCode);
  win.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Cartes galet message</title><style>
    ${giftMessageCardCss()}
    body{font-family:Georgia,serif;margin:10mm;color:#2b2118} .g{display:flex;flex-wrap:wrap;gap:6mm}
    @media print{.hint{display:none}}</style></head><body><p class="hint" style="font-family:system-ui">Format carte de visite (85 × 55 mm) : imprimez sur du papier épais et découpez. Le message lui-même n’apparaît pas sur la carte : il reste privé.</p>
    <div class="g">${cards}</div><script>window.onload=()=>(document.fonts?document.fonts.ready:Promise.resolve()).then(()=>setTimeout(()=>window.print(),300))<\/script></body></html>`);
  win.document.close();
}
