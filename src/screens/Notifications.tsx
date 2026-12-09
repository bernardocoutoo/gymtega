import { useEffect, useState } from 'react';
import { disablePush, enablePush, isPushOn, pushSupported } from '../push.ts';
import { message } from '../ui.tsx';

/** Com `onlyWhenOff`, some depois de ativado: é o convite que aparece na tabela. */
export function Notifications({ onlyWhenOff = false }: { onlyWhenOff?: boolean }) {
  const [on, setOn] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    isPushOn().then(setOn, () => setOn(false));
  }, []);

  if (on === null || (onlyWhenOff && (on || !pushSupported))) return null;

  if (!pushSupported) {
    return (
      <p className="muted">
        Para receber notificações no iPhone, adicione o app à tela de início e abra pelo ícone.
      </p>
    );
  }

  async function toggle() {
    setBusy(true);
    setError('');
    try {
      await (on ? disablePush() : enablePush());
      setOn(!on);
    } catch (e) {
      setError(message(e));
    }
    setBusy(false);
  }

  return (
    <>
      <button disabled={busy} onClick={toggle}>{on ? 'Desativar notificações' : 'Ativar notificações'}</button>
      {error && <p className="error">{error}</p>}
    </>
  );
}
