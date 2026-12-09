import { useState } from 'react';
import { backend } from '../backend/index.ts';
import { isFinal, ranking } from '../scoring.ts';
import type { Data } from '../types.ts';
import { disablePush } from '../push.ts';
import { message, shortDate } from '../ui.tsx';
import { Notifications } from './Notifications.tsx';

export function Season({ data, onChange }: { data: Data; onChange: () => Promise<void> }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const me = data.members.find((m) => m.id === data.meId);
  const open = data.seasons.find((s) => !s.closedAt);
  const closed = data.seasons.filter((s) => s.closedAt).reverse();

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
      await onChange();
      setConfirming(false);
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  }

  return (
    <>
      <h1>Temporada</h1>
      <p className="muted">
        {open ? `Temporada ${open.number} · início em ${shortDate(open.startsOn)}` : 'Nenhuma temporada aberta'}
      </p>
      {error && <p className="error">{error}</p>}

      {me?.isAdmin && open && !confirming && <button onClick={() => setConfirming(true)}>Encerrar temporada</button>}
      {me?.isAdmin && open && confirming && (
        <section>
          <h2>Encerrar a temporada {open.number}?</h2>
          <p>Não entram novos check-ins e não dá para reabrir. Votações em andamento têm até 48 horas.</p>
          <div className="row">
            <button onClick={() => setConfirming(false)}>Cancelar</button>
            <button className="primary" disabled={busy} onClick={() => run(() => backend.closeSeason())}>Encerrar</button>
          </div>
        </section>
      )}
      {me?.isAdmin && !open && (
        <button className="primary" disabled={busy} onClick={() => run(() => backend.openSeason())}>Abrir nova temporada</button>
      )}

      <h2>Mural de campeões</h2>
      {!closed.length && <p className="muted">O primeiro campeão aparece aqui.</p>}
      {closed.map((season) => {
        const rows = ranking(data.members, data.checkins, season);
        return (
          <section key={season.id}>
            <h2>Temporada {season.number}</h2>
            {isFinal(season) ? (
              <>
                <p>Campeão: <strong>{rows[0]?.member.name}</strong></p>
                <p>Paga o churrasco: <strong>{rows.at(-1)?.member.name}</strong></p>
              </>
            ) : (
              <p className="muted">Resultado sai 48 horas após o encerramento.</p>
            )}
          </section>
        );
      })}

      <h2>Notificações</h2>
      <Notifications />

      <button
        className="link"
        onClick={() => run(async () => {
          // quem sai da conta para de receber avisos neste aparelho
          await disablePush().catch(() => {});
          await backend.signOut();
        })}
      >
        Sair da conta
      </button>
    </>
  );
}
