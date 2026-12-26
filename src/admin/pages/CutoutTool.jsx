import { useRef, useState } from 'react';
import CutoutEditor from '../CutoutEditor.jsx';
import { Card, PageHeader } from '../ui.jsx';

// Outils → Détourage : n'importe quelle photo, fond retiré puis téléchargée en PNG ou WebP transparent
export default function CutoutTool() {
  const input = useRef(null);
  const [file, setFile] = useState(null);
  const [over, setOver] = useState(false);
  const pick = (f) => { if (f && f.type.startsWith('image/')) setFile(f); };
  return (
    <>
      <PageHeader title="Retouche de photo" />
      <p className="mb-4 max-w-3xl text-sm text-black/80">Rendez une photo plus nette (« ✨ Netteté IA ») et retirez son fond (« Fond uni » pour un galet sur papier ou drap, « ✨ Détourage IA » pour un fond chargé), puis téléchargez-la en PNG ou WebP. La photo reste dans votre navigateur. Pour une photo de produit, utilisez plutôt le bouton « ✂️ Retoucher » de la fiche : elle y est enregistrée directement.</p>
      <Card className="p-4 sm:p-5">
        {!file ? (
          <div role="button" tabIndex={0} onClick={() => input.current?.click()} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && input.current?.click()}
            onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
            onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
            className={`grid min-h-[14rem] cursor-pointer place-items-center rounded-xl border-2 border-dashed p-6 text-center ${over ? 'border-black bg-sand-100' : 'border-sand-400 hover:border-black'}`}>
            <span><span className="block text-4xl" aria-hidden="true">✂️</span><span className="mt-2 block font-semibold">Choisir une photo</span><span className="block text-sm text-black/70">ou la déposer ici</span></span>
          </div>
        ) : (
          <>
            <CutoutEditor source={file} fileName={file.name.replace(/\.[^.]+$/, '') + '-detoure'} />
            <button type="button" className="mt-4 text-sm underline" onClick={() => setFile(null)}>Choisir une autre photo</button>
          </>
        )}
        <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
      </Card>
    </>
  );
}
