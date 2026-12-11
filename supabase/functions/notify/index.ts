// Avisa o grupo quando alguém publica um check-in.
import { createClient } from 'npm:@supabase/supabase-js@2';
import webpush from 'npm:web-push@3.6.7';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

const serviceKey = () =>
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, serviceKey());
  const token = request.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: auth } = await db.auth.getUser(token);
  if (!auth.user) return reply(401, { error: 'sem login' });

  const { checkinId } = await request.json().catch(() => ({}));

  // só o próprio check-in, recém-criado e ainda não avisado
  const { data: checkin, error } = await db
    .from('checkins')
    .update({ notified_at: new Date().toISOString() })
    .eq('id', Number(checkinId))
    .eq('user_id', auth.user.id)
    .is('notified_at', null)
    .gte('created_at', new Date(Date.now() - 5 * 60 * 1000).toISOString())
    .select('id')
    .maybeSingle();
  if (error) return reply(500, { error: error.message });
  if (!checkin) return reply(200, { sent: 0 });

  const { data: author } = await db.from('profiles').select('name').eq('id', auth.user.id).single();
  const { data: subscriptions } = await db.from('push_subscriptions').select('*').neq('user_id', auth.user.id); // todos menos quem treinou

  webpush.setVapidDetails(
    'https://mcarolmartins.github.io/gymtega/',
    Deno.env.get('VAPID_PUBLIC_KEY')!,
    Deno.env.get('VAPID_PRIVATE_KEY')!,
  );
  const message = JSON.stringify({
    title: `${author?.name ?? 'Alguém'} treinou! 💪🏽`,
    body: 'Vem ver e votar.',
    checkinId: checkin.id, // o app abre o feed já nesse post
  });

  const results = await Promise.allSettled(
    (subscriptions ?? []).map((s) =>
      webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, message, { TTL: 86400 }),
    ),
  );

  // aparelhos que desinstalaram o app saem da lista
  const gone = (subscriptions ?? []).filter((_, i) => {
    const r = results[i];
    return r.status === 'rejected' && [404, 410].includes(r.reason?.statusCode);
  });
  if (gone.length) await db.from('push_subscriptions').delete().in('endpoint', gone.map((s) => s.endpoint));

  const failed = results.filter((r) => r.status === 'rejected');
  failed.forEach((r) => console.error('falha no envio', (r as PromiseRejectedResult).reason?.statusCode));
  return reply(200, { sent: results.length - failed.length, failed: failed.length });
});
