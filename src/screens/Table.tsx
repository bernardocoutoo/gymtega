import { isFinal, ranking, today, WEEKLY_CAP, weekOf } from '../scoring.ts';
import type { Data, Season } from '../types.ts';
import { Avatar, shortDate } from '../ui.tsx';
import { Notifications } from './Notifications.tsx';
import { PreSeason } from './PreSeason.tsx';

export function Table({ data, season, onCheckin }: { data: Data; season: Season; onCheckin: () => void }) {
  const rows = ranking(data.members, data.checkins, season);
  const started = rows.some((r) => r.points > 0) && rows.length > 1;
  const week = weekOf(today());
  const myDays = new Set(
    data.checkins
      .filter((c) => c.userId === data.meId && c.seasonId === season.id && !c.annulled && weekOf(c.day) === week)
      .map((c) => c.day),
  ).size;

  const waiting = !season.closedAt && today() < season.startsOn;
  const playing = !season.closedAt && !waiting;

  const status = !season.closedAt
    ? `${today() < season.startsOn ? 'começa em' : 'aberta desde'} ${shortDate(season.startsOn)}`
    : isFinal(season) ? 'encerrada' : 'encerrada, votação em andamento';

  return (
    <>
      <h1>Tabela</h1>
      <p className="muted">Temporada {season.number} · {status}</p>
      {waiting && <PreSeason startsOn={season.startsOn} />}
      {playing && <p className="muted">Sua semana: {Math.min(myDays, WEEKLY_CAP)} de {WEEKLY_CAP} pontos</p>}
      <ol className="ranking">
        {rows.map((row, i) => {
          const first = started && i === 0;
          const last = started && i === rows.length - 1;
          return (
            <li key={row.member.id} className={first ? 'first' : last ? 'last' : ''}>
              <span className="position">{i + 1}</span>
              <Avatar member={row.member} />
              <span className="name">
                {row.member.name}
                {first && <small>Churrasco de graça</small>}
                {last && <small>Já pode separar o da carne</small>}
              </span>
              <span>{row.points} {row.points === 1 ? 'ponto' : 'pontos'}</span>
            </li>
          );
        })}
      </ol>
      {playing && <button className="primary" onClick={onCheckin}>Fazer check-in</button>}
      <Notifications onlyWhenOff />
    </>
  );
}
