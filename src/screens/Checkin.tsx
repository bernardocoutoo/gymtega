import { useEffect, useRef, useState } from 'react';
import { backend } from '../backend/index.ts';
import { toJpeg } from '../image.ts';
import { earnsPoint, today } from '../scoring.ts';
import type { Data, Season } from '../types.ts';
import { message, shortDate } from '../ui.tsx';
import { Celebration } from './Celebration.tsx';
import { DoneToday } from './DoneToday.tsx';

const activities = ['Musculação', 'Corrida', 'Trilha', 'Escalada', 'Outro'];

/** Câmera ao vivo: não há opção de escolher da galeria. */
function Camera({ onPhoto }: { onPhoto: (photo: Blob) => void }) {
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
      } catch {
        if (!cancelled) setError('Não consegui abrir a câmera. Libere o acesso à câmera para este site e volte aqui.');
      }
    })();
    return () => {
      cancelled = true;
      if (stream) stop(stream);
    };
  }, [facing]);

  if (error) return <p className="error">{error}</p>;

  return (
    <>
      <video ref={video} className="photo" autoPlay muted playsInline onLoadedMetadata={() => setReady(true)} />
      <div className="row">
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

  async function publish() {
    if (!photo) return setError('Tire a foto primeiro.');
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
          <button onClick={() => setPhoto(null)}>Tirar outra</button>
        </>
      ) : (
        <Camera onPhoto={(blob) => { setPhoto({ blob, url: URL.createObjectURL(blob) }); setError(''); }} />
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
