const phrases = [
  ['Tá pago!', 'Seu espeto de hoje está garantido.'],
  ['Missão cumprida', 'Pode descansar, a galera que lute.'],
  ['Chega por hoje, monstro', 'Volte amanhã.'],
  ['Treino feito', 'O churrasco ficou mais barato pra você.'],
  ['Brabo demais', 'Agora é só cobrar quem não treinou.'],
];

const kettlebell = (
  <>
    <path className="line" strokeWidth="9" d="M36 40C28 14 72 14 64 40" />
    <path d="M50 32C31 32 22 49 22 62c0 10 5 18 11 22h34c6-4 11-12 11-22 0-13-9-30-28-30z" />
  </>
);
const dumbbell = (
  <g transform="rotate(-30 50 50)">
    <rect x="32" y="45" width="36" height="10" />
    <rect x="20" y="28" width="14" height="44" rx="5" />
    <rect x="66" y="28" width="14" height="44" rx="5" />
    <rect x="10" y="37" width="8" height="26" rx="4" />
    <rect x="82" y="37" width="8" height="26" rx="4" />
  </g>
);
const plate = (
  <>
    <circle cx="50" cy="50" r="38" />
    <circle className="cut" cx="50" cy="50" r="27" strokeWidth="3" fill="none" />
    <circle className="hole" cx="50" cy="50" r="10" />
  </>
);
const shaker = (
  <>
    <rect x="38" y="10" width="14" height="12" rx="3" />
    <rect x="28" y="20" width="44" height="14" rx="4" />
    <path d="M31 37h38l-5 49a6 6 0 0 1-6 5H42a6 6 0 0 1-6-5z" />
    <path className="cut" strokeWidth="3" d="M40 52h20M42 63h12M43 74h14" />
  </>
);
const trophy = (
  <>
    <path d="M32 18h36v20c0 13-8 21-18 21S32 51 32 38z" />
    <path className="line" strokeWidth="5" d="M32 24H20c0 14 6 18 15 19M68 24h12c0 14-6 18-15 19" />
    <rect x="46" y="57" width="8" height="17" />
    <rect x="32" y="73" width="36" height="10" rx="3" />
  </>
);

const icons = [kettlebell, dumbbell, plate, shaker];

/** Frase e ícone mudam a cada dia. No 6º e 7º dia da semana, é sempre o troféu. */
export function DoneToday({ day, honor }: { day: string; honor: boolean }) {
  const n = Date.parse(`${day}T00:00:00Z`) / 86400000;
  const [title, text] = honor ? ['Semana fechada', 'Esse foi pela honra.'] : phrases[n % phrases.length];
  return (
    <div className="done">
      <svg viewBox="0 0 100 100" aria-hidden="true">{honor ? trophy : icons[n % icons.length]}</svg>
      <strong>{title}</strong>
      <span className="muted">{text}</span>
    </div>
  );
}
