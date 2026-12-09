import { useEffect, useRef, useState } from 'react';
import { backend } from '../backend/index.ts';
import { toJpeg } from '../image.ts';
import { earnsPoint, today } from '../scoring.ts';
import type { Data, Season } from '../types.ts';
import { message, shortDate } from '../ui.tsx';
import { Celebration } from './Celebration.tsx';
import { DoneToday } from './DoneToday.tsx';

const activities = ['Musculação', 'Corrida', 'Trilha', 'Escalada', 'Outro'];

/** Câmera ao vivo. A galeria é oferecida logo abaixo, no Checkin. */
function Camera({ attempt, onRetry, onPhoto }: { attempt: number; onRetry: () => void; onPhoto: (photo: Blob) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    const stop = (s: MediaStream) => s.getTracks().forEach((t) => t.stop());
    setReady(false);
    setError('');
    (async () => {
      try {
        const s = await navigator.mediaDevices.getUserMedia({
          // sem pedir resolução, o celular costuma entregar uma imagem pequena
          video: { facingMode: facing, width: { ideal: 1920 }, height: { ideal: 1440 } },
          audio: false,
        });
        if (cancelled) return stop(s);
        stream = s;
        video.current!.srcObject = s;
      } catch (e) {
        if (cancelled) return;
        const denied = e instanceof DOMException && e.name === 'NotAllowedError';
        setError(denied ? 'A câmera está sem permissão.' : 'Não consegui abrir a câmera.');
      }
    })();
    return () => {
      cancelled = true;
      if (stream) stop(stream);
    };
  }, [facing, attempt]);

  // o vídeo fica sempre montado (só escondido), para a nova tentativa ter onde ligar a câmera
  return (
    <>
      {error && (
      <section>
        <p className="error">{error}</p>
        <button className="primary" onClick={onRetry}>Permitir câmera</button>
        <p className="muted">Não apareceu o pedido? Libere na mão:</p>
        <p className="muted"><strong>iPhone:</strong> Ajustes → Apps → Safari → Câmera → Permitir. Depois feche o app e abra de novo.</p>
        <p className="muted"><strong>Samsung:</strong> Chrome → ⋮ → Configurações → Configurações do site → Câmera.</p>
        <p className="muted">Abriu o link pelo WhatsApp ou Instagram? Abra no Safari ou no Chrome.</p>
      </section>
      )}
      <video ref={video} hidden={error !== ''} className="photo" autoPlay muted playsInline onLoadedMetadata={() => setReady(true)} />
      <div className="row" hidden={error !== ''}>
        <button onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>Virar câmera</button>
        <button className="primary" disabled={!ready} onClick={async () => onPhoto(await toJpeg(video.current!))}>
          Tirar foto
        </button>
      </div>
    </>
  );
}

export function Checkin({ data, season, onDone }: { data: Data; season: Season; onDone: () => void }) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [activity, setActivity] = useState(activities[0]);
  const [other, setOther] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [celebration, setCelebration] = useState<{ point: boolean } | null>(null);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const done = data.checkins.some(
    (c) => c.userId === data.meId && c.seasonId === season.id && c.day === today() && !c.annulled,
  );
  const blocked = season.closedAt
    ? 'A temporada está encerrada. Aguarde a próxima.'
    : today() < season.startsOn
      ? `A temporada começa em ${shortDate(season.startsOn)}.`
      : '';

  // vem antes do bloqueio: se os dados recarregarem, a animação continua
  if (celebration) return <Celebration point={celebration.point} onDone={onDone} />;

  if (done && !season.closedAt) {
    return (
      <>
        <h1>Check-in de hoje</h1>
        <DoneToday day={today()} honor={!earnsPoint(data.checkins, data.meId, season.id, today())} />
      </>
    );
  }

  if (blocked) {
    return (
      <>
        <h1>Check-in de hoje</h1>
        <p>{blocked}</p>
      </>
    );
  }

  const name = activity === 'Outro' ? other.trim() : activity;

  const usePhoto = (blob: Blob) => {
    setPhoto({ blob, url: URL.createObjectURL(blob) });
    setError('');
  };

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    try {
      usePhoto(await toJpeg(await createImageBitmap(file)));
    } catch {
      setError('Não consegui abrir essa foto. Tente outra.');
    }
  }

  async function publish() {
    if (!photo) {
      // sem foto: volta para a câmera e pede a permissão de novo
      setAttempt((n) => n + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return setError('Falta a foto: tire na hora ou escolha da galeria.');
    }
    if (!name) return setError('Escreva qual foi a atividade.');
    setBusy(true);
    setError('');
    const point = earnsPoint(data.checkins, data.meId, season.id, today());
    try {
      await backend.createCheckin({ seasonId: season.id, activity: name, caption: caption.trim(), photo: photo.blob });
      setCelebration({ point });
    } catch (e) {
      setError(message(e));
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Check-in de hoje</h1>
      {photo ? (
        <>
          <img className="photo" src={photo.url} alt="Foto do seu treino" />
          <button onClick={() => setPhoto(null)}>Trocar foto</button>
        </>
      ) : (
        <>
          <Camera attempt={attempt} onRetry={() => setAttempt((n) => n + 1)} onPhoto={usePhoto} />
          <label className="file gallery">
            Escolher da galeria
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                void pickPhoto(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>
        </>
      )}
      <div className="chips">
        {activities.map((a) => (
          <button key={a} className={a === activity ? 'on' : ''} aria-pressed={a === activity} onClick={() => setActivity(a)}>
            {a}
          </button>
        ))}
      </div>
      {activity === 'Outro' && (
        <input value={other} onChange={(e) => setOther(e.target.value)} placeholder="Qual atividade?" aria-label="Qual atividade?" maxLength={40} />
      )}
      <input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Legenda (opcional)" aria-label="Legenda" maxLength={200} />
      {error && <p className="error">{error}</p>}
      <button className="primary" disabled={busy} onClick={publish}>{busy ? 'Publicando…' : 'Publicar'}</button>
    </>
  );
}
