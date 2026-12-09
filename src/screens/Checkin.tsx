import { useEffect, useRef, useState } from 'react';
import { backend } from '../backend/index.ts';
import { toJpeg } from '../image.ts';
import { earnsPoint, today } from '../scoring.ts';
import type { Data, Season } from '../types.ts';
import { message, shortDate } from '../ui.tsx';
import { VERSION } from '../version.ts';
import { DoneToday } from './DoneToday.tsx';

const activities = ['Musculação', 'Corrida', 'Trilha', 'Escalada', 'Outro'];

/** Câmera ao vivo. A galeria é oferecida logo abaixo, no Checkin. */
function Camera({ attempt, onRetry, onPhoto }: { attempt: number; onRetry: () => void; onPhoto: (photo: Blob) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    let frame = 0;
    let dimensions = '';
    let since = 0;
    // O iPhone mostra o vídeo inteiro por um instante antes de recortar.
    // Por isso a prévia é desenhada aqui, já com o quadrado do centro.
    const draw = () => {
      frame = requestAnimationFrame(draw);
      const v = video.current;
      const c = preview.current;
      if (!v || !c || v.readyState < 2 || !v.videoWidth) return;
      const side = Math.min(v.videoWidth, v.videoHeight);
      const size = Math.min(side, 1080);
      if (c.width !== size) c.width = c.height = size;
      c.getContext('2d')!.drawImage(v, (v.videoWidth - side) / 2, (v.videoHeight - side) / 2, side, side, 0, 0, size, size);
      // ao ligar, o iPhone entrega a imagem com faixas dos lados: só mostra depois que estabiliza
      const now = `${v.videoWidth}x${v.videoHeight}`;
      if (now !== dimensions) [dimensions, since] = [now, performance.now()];
      if (performance.now() - since > 900) setReady(true);
    };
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
        draw();
      } catch (e) {
        if (cancelled) return;
        const denied = e instanceof DOMException && e.name === 'NotAllowedError';
        setError(denied ? 'A câmera está sem permissão.' : 'Não consegui abrir a câmera.');
      }
    })();
    return () => {
      cancelled = true;
      cancelAnimationFrame(frame);
      if (stream) stop(stream);
      if (video.current) video.current.srcObject = null;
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
      {/* o vídeo fica invisível: quem aparece é o canvas */}
      <div className="viewfinder skeleton" hidden={error !== ''}>
        <video ref={video} autoPlay muted playsInline />
        <span className="muted">Abrindo câmera… {VERSION}</span>
        <canvas ref={preview} className={ready ? 'ready' : ''} />
      </div>
      <div className="row" hidden={error !== ''}>
        <button onClick={() => setFacing(facing === 'user' ? 'environment' : 'user')}>Virar câmera</button>
        <button className="primary" disabled={!ready} onClick={async () => onPhoto(await toJpeg(video.current!))}>
          Tirar foto
        </button>
      </div>
    </>
  );
}

export function Checkin({ data, season, onDone }: { data: Data; season: Season; onDone: (point: boolean) => void }) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  const [activity, setActivity] = useState(activities[0]);
  const [other, setOther] = useState('');
  const [caption, setCaption] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => () => { if (photo) URL.revokeObjectURL(photo.url); }, [photo]);

  const done = data.checkins.some(
    (c) => c.userId === data.meId && c.seasonId === season.id && c.day === today() && !c.annulled,
  );
  const blocked = season.closedAt
    ? 'A temporada está encerrada. Aguarde a próxima.'
    : today() < season.startsOn
      ? `A temporada começa em ${shortDate(season.startsOn)}.`
      : '';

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
      onDone(point);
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
