import { createClient } from '@supabase/supabase-js';
import type { Checkin, Data } from '../types.ts';
import type { Backend } from './types.ts';

const PAGE = 1000;

const messages: Record<string, string> = {
  'Invalid login credentials': 'E-mail ou senha incorretos.',
  'User already registered': 'Esse e-mail já tem conta. Toque em "Já tenho conta".',
};

type Result = { data?: unknown; error: { message: string } | null };

function check<R extends Result>(result: R): R['data'] {
  if (result.error) throw new Error(messages[result.error.message] ?? result.error.message);
  return result.data;
}

export function supabaseBackend(url: string, key: string): Backend {
  const db = createClient(url, key);

  const myId = async () => {
    const session = (await db.auth.getSession()).data.session;
    if (!session) throw new Error('Sua sessão expirou. Entre de novo.');
    return session.user.id;
  };

  // quem ainda espera aprovação só pode enviar a foto do cadastro, com esse nome
  const upload = async (blob: Blob, name: string = crypto.randomUUID()) => {
    const path = `${await myId()}/${name}.jpg`;
    check(await db.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' }));
    return path;
  };

  const photoUrls = async (paths: string[]) => {
    if (!paths.length) return {};
    const signed = check(await db.storage.from('photos').createSignedUrls(paths, 60 * 60)) ?? [];
    return Object.fromEntries(signed.map((s) => [s.path ?? '', s.signedUrl ?? '']));
  };

  const allCheckins = async () => {
    const rows: any[] = [];
    for (let from = 0; ; from += PAGE) {
      const page = check(await db.from('checkins_view').select('*').order('id').range(from, from + PAGE - 1)) ?? [];
      rows.push(...page);
      if (page.length < PAGE) return rows;
    }
  };

  return {
    demo: false,
    async isSignedIn() {
      const { data, error } = await db.auth.getSession();
      check({ error });
      return data.session !== null;
    },
    async signUp(email, password, name, avatar) {
      const { data, error } = await db.auth.signUp({ email, password, options: { data: { name } } });
      check({ error });
      if (!data.session) throw new Error('Conta criada, mas a confirmação por e-mail está ligada no Supabase.');
      if (avatar) {
        const avatar_path = await upload(avatar, 'cadastro');
        check(await db.from('profiles').update({ avatar_path }).eq('id', await myId()));
      }
    },
    async signIn(email, password) {
      check(await db.auth.signInWithPassword({ email, password }));
    },
    async signOut() {
      check(await db.auth.signOut());
    },
    async load(): Promise<Data> {
      const meId = await myId();
      const [profiles, seasons, checkins] = await Promise.all([
        db.from('profiles').select('*').then(check),
        db.from('seasons').select('*').order('number').then(check),
        allCheckins(),
      ]);
      const avatars = await photoUrls((profiles ?? []).flatMap((p) => (p.avatar_path ? [p.avatar_path] : [])));
      const member = (p: any, since: string) => ({
        id: p.id,
        name: p.name,
        avatarUrl: avatars[p.avatar_path] ?? null,
        isAdmin: p.is_admin,
        createdAt: since,
      });
      const me = (profiles ?? []).find((p) => p.id === meId);
      return {
        meId,
        waiting: !!me && !me.approved_at,
        // conta no grupo a partir da aprovação
        members: (profiles ?? []).filter((p) => p.approved_at).map((p) => member(p, p.approved_at)),
        pending: (profiles ?? []).filter((p) => !p.approved_at && p.id !== meId).map((p) => member(p, p.created_at)),
        seasons: (seasons ?? []).map((s) => ({ id: s.id, number: s.number, startsOn: s.starts_on, closedAt: s.closed_at })),
        checkins: checkins.map(
          (c): Checkin => ({
            id: c.id,
            seasonId: c.season_id,
            userId: c.user_id,
            day: c.day,
            createdAt: c.created_at,
            activity: c.activity,
            caption: c.caption,
            photoPath: c.photo_path,
            annulled: c.annulled,
            needed: c.needed,
            likes: c.likes,
            dislikes: c.dislikes,
          }),
        ),
      };
    },
    photoUrls,
    async createCheckin({ seasonId, activity, caption, photo }) {
      const photo_path = await upload(photo);
      const created = check(
        await db.from('checkins').insert({ season_id: seasonId, activity, caption, photo_path }).select('id').single(),
      ) as { id: number };
      // avisa o grupo sem segurar a tela; se o aviso falhar, o check-in continua valendo
      void db.functions.invoke('notify', { body: { checkinId: created.id } });
    },
    async vote(checkinId, value) {
      check(await db.rpc('vote', { p_checkin: checkinId, p_value: value }));
    },
    async updateProfile({ name, avatar }) {
      const changes = { ...(name && { name }), ...(avatar && { avatar_path: await upload(avatar) }) };
      check(await db.from('profiles').update(changes).eq('id', await myId()));
    },
    async savePush({ endpoint, keys }) {
      check(await db.rpc('save_push', { p_endpoint: endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth }));
    },
    async removePush(endpoint) {
      check(await db.rpc('remove_push', { p_endpoint: endpoint }));
    },
    async closeSeason() {
      check(await db.rpc('close_season'));
    },
    async openSeason() {
      check(await db.rpc('open_season'));
    },
    async approveMember(userId) {
      check(await db.rpc('approve_member', { p_user: userId }));
    },
    async rejectMember(userId) {
      check(await db.rpc('reject_member', { p_user: userId }));
    },
  };
}
