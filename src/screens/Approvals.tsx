import { useState } from 'react';
import { backend } from '../backend/index.ts';
import type { Data } from '../types.ts';
import { Avatar, message, shortDate } from '../ui.tsx';

/** Só a admin: aprova ou recusa quem pediu para entrar no grupo. */
export function Approvals({ data, onChange }: { data: Data; onChange: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [rejecting, setRejecting] = useState<string | null>(null);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
      await onChange();
      setRejecting(null);
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  }

  return (
    <>
      <h1>Novos participantes</h1>
      <p className="muted">Quem cria conta só entra no grupo depois que você aprova.</p>
      {error && <p className="error">{error}</p>}
      {!data.pending.length && <p className="muted">Ninguém esperando aprovação.</p>}
      {data.pending.map((person) => (
        <section key={person.id}>
          <header className="person">
            <Avatar member={person} />
            <span className="name">
              {person.name}
              <small className="muted">pediu em {shortDate(person.createdAt)}</small>
            </span>
          </header>
          {rejecting === person.id ? (
            <>
              <p>Recusar apaga a conta de {person.name}. A pessoa pode criar outra depois.</p>
              <div className="row">
                <button disabled={busy} onClick={() => setRejecting(null)}>Cancelar</button>
                <button className="danger" disabled={busy} onClick={() => run(() => backend.rejectMember(person.id))}>
                  Recusar
                </button>
              </div>
            </>
          ) : (
            <div className="row">
              <button disabled={busy} onClick={() => setRejecting(person.id)}>Recusar</button>
              <button className="primary" disabled={busy} onClick={() => run(() => backend.approveMember(person.id))}>
                Aprovar
              </button>
            </div>
          )}
        </section>
      ))}
    </>
  );
}
