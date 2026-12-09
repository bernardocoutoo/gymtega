import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import { backend } from './backend/index.ts';
import { Auth } from './screens/Auth.tsx';
import { Checkin } from './screens/Checkin.tsx';
import { Feed } from './screens/Feed.tsx';
import { Rules } from './screens/Rules.tsx';
import { Season } from './screens/Season.tsx';
import { Skeleton } from './screens/Skeleton.tsx';
import { Table } from './screens/Table.tsx';
import type { Data } from './types.ts';
import { message } from './ui.tsx';

const tabs = { table: 'Tabela', feed: 'Feed', checkin: 'Check-in', rules: 'Regras', season: 'Temporada' } as const;
type Tab = keyof typeof tabs;

export function App() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>('table');
  const [error, setError] = useState('');

  const reload = useCallback(async () => {
    try {
      const ok = await backend.isSignedIn();
      setSignedIn(ok);
      setData(ok ? await backend.load() : null);
      setError('');
    } catch (e) {
      setError(message(e));
    }
  }, []);

  useEffect(() => {
    void reload();
    // atualiza quando a pessoa volta para o app
    const onVisible = () => {
      if (document.visibilityState === 'visible') void reload();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [reload]);

  const go = (next: Tab) => {
    const show = () => {
      setTab(next);
      window.scrollTo(0, 0);
    };
    const order = Object.keys(tabs);
    const root = document.documentElement;
    root.dataset.direction = order.indexOf(next) < order.indexOf(tab) ? 'back' : 'forward';

    // aparelhos antigos não têm essa API e ficam com a animação simples do CSS
    if (next === tab || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      show();
      void reload();
      return;
    }
    root.dataset.moving = '';
    const transition = document.startViewTransition(() => flushSync(show));
    // a animação é cancelada se o app for para o fundo; a troca de aba acontece mesmo assim
    transition.ready.catch(() => {});
    void transition.finished.finally(() => {
      delete root.dataset.moving;
      void reload();
    });
  };

  if (signedIn === false) return <Auth onDone={() => { setTab('table'); void reload(); }} />;

  if (!data) {
    if (!error) return <Skeleton />;
    return (
      <main>
        <p className="error">{error}</p>
        <button className="primary" onClick={reload}>Tentar de novo</button>
      </main>
    );
  }

  // temporada aberta ou, se não houver, a última encerrada
  const season = data.seasons.find((s) => !s.closedAt) ?? data.seasons.at(-1);

  return (
    <>
      <main>
        {backend.demo && <p className="banner">Modo demonstração: os dados ficam só neste aparelho.</p>}
        {error && <p className="error">{error}</p>}
        {/* a key refaz o elemento a cada aba, o que dispara a animação */}
        <div key={tab} className="page">
          {tab === 'table' && season && <Table data={data} season={season} onCheckin={() => go('checkin')} />}
          {tab === 'feed' && <Feed data={data} onChange={reload} />}
          {tab === 'checkin' && season && <Checkin data={data} season={season} onDone={() => go('feed')} />}
          {tab === 'rules' && <Rules />}
          {tab === 'season' && <Season data={data} onChange={reload} />}
        </div>
      </main>
      <nav>
        {(Object.keys(tabs) as Tab[]).map((key) => (
          <button key={key} className={key === tab ? 'on' : ''} aria-current={key === tab} onClick={() => go(key)}>
            {tabs[key]}
          </button>
        ))}
      </nav>
    </>
  );
}
