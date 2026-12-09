import { useEffect, useState } from 'react';
import { backend } from '../backend/index.ts';
import { votingOpen } from '../scoring.ts';
import type { Data } from '../types.ts';
import { Avatar, message, shortDate } from '../ui.tsx';

const PAGE = 20;
const PAGO = 'PAGO 💪🏽';
const VAR = 'VAR 📺';

type Props = {
  data: Data;
  onChange: () => Promise<void>;
  /** post a mostrar, vindo de uma notificação */
  focus?: number | null;
  onFocused?: () => void;
};

export function Feed({ data, onChange, focus = null, onFocused }: Props) {
  const [count, setCount] = useState(PAGE);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [flash, setFlash] = useState<number | null>(null);

  const sorted = [...data.checkins].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const focusIndex = focus === null ? -1 : sorted.findIndex((p) => p.id === focus);
  const posts = sorted.slice(0, Math.max(count, focusIndex + 1));
  const missing = posts.map((p) => p.photoPath).filter((p) => !urls[p]);
  const missingKey = missing.join();

  useEffect(() => {
    if (!missing.length) return;
    backend.photoUrls(missing).then(
      (found) => setUrls((u) => ({ ...u, ...found })),
      (e) => setError(message(e)),
    );
  }, [missingKey]);

  // o post pode ainda não ter chegado: espera os dados recarregarem e então rola até ele
  useEffect(() => {
    if (focusIndex < 0) return;
    if (focusIndex >= count) setCount(focusIndex + 1);
    document.getElementById(`checkin-${focus}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setFlash(focus);
    onFocused?.();
  }, [focus, focusIndex]);

  const member = (id: string) => data.members.find((m) => m.id === id);
  const names = (ids: string[]) => ids.map((id) => member(id)?.name).join(', ');

  async function vote(id: number, value: 1 | -1 | 0) {
    setError('');
    try {
      await backend.vote(id, value);
    } catch (e) {
      setError(message(e));
    }
    await onChange();
  }

  return (
    <>
      <h1>Feed</h1>
      {error && <p className="error">{error}</p>}
      {!posts.length && (
        <div className="done">
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <path d="M62 14a38 38 0 1 0 24 54 32 32 0 0 1-24-54z" />
            <path className="line" strokeWidth="5" strokeLinejoin="round" d="M68 22h14L68 38h14" />
          </svg>
          <strong>Tá todo mundo dormindo?</strong>
          <span className="muted">Poste o primeiro treino e acorde a galera.</span>
        </div>
      )}
      {posts.map((post) => {
        const author = member(post.userId);
        if (!author) return null;
        const open = votingOpen(post) && post.userId !== data.meId;
        const mine = post.likes.includes(data.meId) ? 1 : post.dislikes.includes(data.meId) ? -1 : 0;
        return (
          <article
            key={post.id}
            id={`checkin-${post.id}`}
            className={[post.annulled && 'annulled', post.id === flash && 'focused'].filter(Boolean).join(' ')}
            onAnimationEnd={(e) => e.target === e.currentTarget && setFlash(null)}
          >
            <header>
              <Avatar member={author} />
              <strong>{author.name}</strong>
              <span className="muted">{shortDate(post.day)}</span>
            </header>
            {urls[post.photoPath] ? (
              <img className="photo skeleton" src={urls[post.photoPath]} alt={`Treino de ${author.name}`} loading="lazy" />
            ) : (
              <div className="photo skeleton" />
            )}
            <p><strong>{post.activity}</strong> {post.caption}</p>
            {post.annulled && <p className="error">Anulado pelo {VAR}</p>}
            <div className="row">
              <button disabled={!open} className={mine === 1 ? 'on' : ''} aria-pressed={mine === 1} onClick={() => vote(post.id, mine === 1 ? 0 : 1)}>
                {PAGO} {post.likes.length}
              </button>
              <button disabled={!open} className={mine === -1 ? 'on' : ''} aria-pressed={mine === -1} onClick={() => vote(post.id, mine === -1 ? 0 : -1)}>
                {VAR} {post.dislikes.length}
              </button>
            </div>
            {post.likes.length > 0 && <p className="muted">{PAGO}: {names(post.likes)}</p>}
            {post.dislikes.length > 0 && <p className="muted">{VAR}: {names(post.dislikes)}</p>}
            <p className="muted">
              {votingOpen(post) ? `${post.dislikes.length} de ${post.needed} no VAR para anular` : 'Votação encerrada'}
            </p>
          </article>
        );
      })}
      {data.checkins.length > count && <button onClick={() => setCount(count + PAGE)}>Ver mais</button>}
    </>
  );
}
