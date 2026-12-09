import { today } from '../scoring.ts';
import { shortDate } from '../ui.tsx';

/** Aparece até o dia em que a temporada começa. */
export function PreSeason({ startsOn }: { startsOn: string }) {
  const days = (Date.parse(startsOn) - Date.parse(today())) / 86400000;
  return (
    <div className="done">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <path d="M54 8c4 18 26 26 26 50 0 20-13 34-30 34S20 78 20 60c0-13 8-22 14-28 0 9 4 14 9 15C40 32 45 18 54 8z" />
        <path className="hole" d="M51 52c2 9 13 13 13 24 0 8-6 14-14 14s-14-6-14-14c0-10 11-13 15-24z" />
      </svg>
      <strong>Bora aquecer!</strong>
      <span className="muted">
        A temporada começa dia {shortDate(startsOn)}.
        <br />
        Quem chegar parado, chega pagando a carne.
      </span>
      <span className="countdown">{days === 1 ? 'É amanhã!' : `Faltam ${days} dias`}</span>
    </div>
  );
}
