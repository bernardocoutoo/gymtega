import { useEffect } from 'react';

const pieces = ['bar', 'guard g1', 'meat m1', 'meat m2', 'meat m3', 'guard g2'];
const sparks = Array.from({ length: 10 }, (_, i) => i * 36 + 10);

/** Espeto montando por cima do Feed; no fim sobe como cortina. Um toque pula. */
export function Celebration({ point, onDone }: { point: boolean; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 3300); // espera a cortina terminar de subir
    return () => clearTimeout(timer);
  }, []);

  // elementos HTML (e não SVG), que animam igual em qualquer celular
  return (
    <button className="celebration" onClick={onDone}>
      <span className="stage" aria-hidden="true">
        <span className="ring" />
        {sparks.map((angle) => (
          <span key={angle} className="spark" style={{ ['--angle' as string]: `${angle}deg` }} />
        ))}
        <span className="skewer">
          {pieces.map((piece) => <span key={piece} className={piece} />)}
        </span>
      </span>
      <span className="words" role="status">
        <strong>{point ? '+1 ponto' : 'Semana completa'}</strong>
        {point ? 'Treino no espeto' : 'Esse foi pela honra'}
      </span>
    </button>
  );
}
