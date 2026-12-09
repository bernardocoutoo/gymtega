import { useState } from 'react';
import { backend } from '../backend/index.ts';
import { message } from '../ui.tsx';

/** Conta criada, mas a admin ainda não aprovou a entrada no grupo. */
export function Waiting({ onCheck }: { onCheck: () => Promise<void> }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    try {
      await action();
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  }

  return (
    <main className="auth">
      <header>
        <img src="./icon.svg" alt="" />
        <h1>Quase lá!</h1>
        <p className="muted">
          Sua conta foi criada. Agora a admin do grupo precisa aprovar sua entrada.
          <br />
          Assim que aprovar, é só abrir o app de novo.
        </p>
      </header>
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy} onClick={() => run(onCheck)}>
        {busy ? 'Verificando…' : 'Verificar de novo'}
      </button>
      <button
        className="link"
        disabled={busy}
        onClick={() => run(async () => {
          await backend.signOut();
          await onCheck();
        })}
      >
        Sair da conta
      </button>
    </main>
  );
}
