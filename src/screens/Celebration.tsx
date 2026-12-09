import { useEffect } from 'react';

// [x, y, largura, altura, animação, atraso] na mesma grade do ícone
const pieces = [
  [10, 48, 80, 4, 'skewer', 0],
  [18, 34, 8, 32, 'from-left', 0.3],
  [32, 41, 10, 18, 'from-right', 0.55],
  [45, 41, 10, 18, 'from-right', 0.75],
  [58, 41, 10, 18, 'from-right', 0.95],
  [74, 34, 8, 32, 'from-right', 1.15],
] as const;

/** Espeto montando depois do check-in. Some sozinho ou com um toque. */
export function Celebration({ point, onDone }: { point: boolean; onDone: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onDone, 2800);
    return () => clearTimeout(timer);
  }, []);

  return (
    <button className="celebration" onClick={onDone}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <g transform="rotate(-35 50 50)">
          {pieces.map(([x, y, width, height, name, delay]) => (
            <rect key={x} className={name} style={{ animationDelay: `${delay}s` }} x={x} y={y} width={width} height={height} rx="3" />
          ))}
        </g>
      </svg>
      <span role="status">
        <strong>{point ? '+1 ponto' : 'Semana completa'}</strong>
        {point ? 'Treino no espeto' : 'Esse foi pela honra'}
      </span>
    </button>
  );
}
