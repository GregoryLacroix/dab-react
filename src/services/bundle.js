// Remise « lot » : même calcul que l'API (SiteContent::bundleDiscount), pour l'affichage au panier.
// Le serveur recalcule toujours le montant réel à la commande.
export function bundleFor(cfg, qty, totalEuros) {
  const tiers = cfg?.enabled ? [...(cfg.tiers ?? [])].sort((a, b) => a.minQty - b.minQty) : [];
  let percent = 0;
  for (const t of tiers) if (qty >= t.minQty) percent = Math.max(percent, t.percent);
  const amount = Math.round(Math.round(totalEuros * 100) * percent / 100) / 100;
  const next = tiers.find((t) => t.minQty > qty && t.percent > percent) ?? null; // prochain palier à atteindre
  return { percent, amount, next, missing: next ? next.minQty - qty : 0 };
}
