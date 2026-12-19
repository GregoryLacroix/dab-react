// Étapes du carnet de suivi, dans l'ordre de fabrication ; « note » = simple petit mot (hors frise)
export const PROGRESS_STEPS = [
  { key: 'sketch', emoji: '✏️', fr: 'Esquisse', en: 'Sketch' },
  { key: 'paint', emoji: '🎨', fr: 'Peinture', en: 'Painting' },
  { key: 'posca', emoji: '✨', fr: 'Détails au Posca', en: 'Posca details' },
  { key: 'varnish', emoji: '🛡️', fr: 'Vernis', en: 'Varnish' },
  { key: 'ready', emoji: '📦', fr: 'Prêt à partir', en: 'Ready to go' },
  { key: 'note', emoji: '💬', fr: 'Un petit mot', en: 'A little note' },
];
export const stepOf = (key) => PROGRESS_STEPS.find((s) => s.key === key) ?? PROGRESS_STEPS[PROGRESS_STEPS.length - 1];
