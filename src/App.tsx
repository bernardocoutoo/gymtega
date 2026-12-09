import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { backend } from './backend/index.ts';
import { Auth } from './screens/Auth.tsx';
import { Checkin } from './screens/Checkin.tsx';
import { Celebration } from './screens/Celebration.tsx';
import { Feed } from './screens/Feed.tsx';
import { Profile, type Section } from './screens/Profile.tsx';
import { Rules } from './screens/Rules.tsx';
import { Season } from './screens/Season.tsx';
import { Skeleton } from './screens/Skeleton.tsx';
import { Table } from './screens/Table.tsx';
import { Icon } from './icons.tsx';
import { disablePush, refreshPush } from './push.ts';
import type { Data } from './types.ts';
import { message } from './ui.tsx';

const tabs = { table: 'Tabela', feed: 'Feed', checkin: 'Check-in', profile: 'Perfil' } as const;
type Tab = keyof typeof tabs;

export function App() {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const [data, setData] = useState<Data | null>(null);
  const [tab, setTab] = useState<Tab>('table');
  const [error, setError] = useState('');
  const [back, setBack] = useState(false);
  const [section, setSection] = useState<Section | null>(null);
  const [celebration, setCelebration] = useState<{ point: boolean } | null>(null);
  // feed de uma pessoa, aberto por cima da aba atual (que continua montada, no mesmo ponto da rolagem)
  const [person, setPerson] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      let ok = await backend.isSignedIn();
      const loaded = ok ? await backend.load() : null;
      // conta apagada com o celular ainda logado: sai e volta para o login
      if (loaded && !loaded.members.some((m) => m.id === loaded.meId)) {
        await disablePush().catch(() => {});
        await backend.signOut().catch(() => {});
        ok = false;
      }
      setSignedIn(ok);
      setData(ok ? loaded : null);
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

  useEffect(() => {
    if (signedIn) refreshPush().catch(() => {});
  }, [signedIn]);

  // o voltar do celular também fecha o feed da pessoa
  useEffect(() => {
    const onPop = () => setPerson(null);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // ao fechar, volta para onde estava na aba de baixo
  const returnTo = useRef<number | null>(null);
  useLayoutEffect(() => {
    if (person || returnTo.current === null) return;
    window.scrollTo(0, returnTo.current);
    returnTo.current = null;
  }, [person]);

  const showPerson = (id: string) => {
    history.pushState({ person: id }, '');
    returnTo.current = window.scrollY;
    setBack(false);
    setPerson(id);
    window.scrollTo(0, 0);
  };
  const closePerson = () => {
    if (history.state?.person) history.back();
    else setPerson(null);
  };

  const go = (next: Tab) => {
    const order = Object.keys(tabs);
    if (next !== tab) setBack(order.indexOf(next) < order.indexOf(tab));
    else if (section) setBack(true);
    setTab(next);
    setSection(null);
    returnTo.current = null;
    setPerson(null);
    window.scrollTo(0, 0);
    void reload();
  };

  const open = (next: Section | null) => {
    setBack(next === null);
    setSection(next);
    window.scrollTo(0, 0);
  };

  if (signedIn === false) return <Auth onDone={() => { setTab('table'); setSection(null); void reload(); }} />;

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
        {person && (
          <div key={`pessoa-${person}`} className="page person">
            <Feed data={data} onChange={reload} person={person} onBack={closePerson} />
          </div>
        )}
        <div key={`${tab}-${section}`} className={back ? 'page back' : 'page'} hidden={!!person}>
          {tab === 'table' && season && <Table data={data} season={season} onCheckin={() => go('checkin')} onPerson={showPerson} />}
          {tab === 'feed' && <Feed data={data} onChange={reload} onPerson={showPerson} />}
          {tab === 'checkin' && season && <Checkin data={data} season={season} onDone={(point) => { setCelebration({ point }); go('feed'); }} />}
          {tab === 'profile' && !section && <Profile data={data} season={season} onOpen={open} onChange={reload} />}
          {tab === 'profile' && section && (
            <>
              <button className="link back-link" onClick={() => open(null)}>‹ Perfil</button>
              {section === 'rules' ? <Rules /> : <Season data={data} onChange={reload} />}
            </>
          )}
        </div>
      </main>
      {celebration && <Celebration point={celebration.point} onDone={() => setCelebration(null)} />}
      <nav>
        {(Object.keys(tabs) as Tab[]).map((key) => (
          <button key={key} className={key === tab ? 'on' : ''} aria-current={key === tab} onClick={() => go(key)}>
            <Icon name={key} />
            {tabs[key]}
          </button>
        ))}
      </nav>
    </>
  );
}
