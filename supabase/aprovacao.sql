-- GYMTEGA, aprovação de participantes: cole no SQL Editor do Supabase e clique em Run (uma vez só).
-- Rode depois de schema.sql e notificacoes.sql.
--
-- Quem cria conta fica esperando até a admin aprovar. Até lá não vê nem envia nada:
-- só o próprio perfil e a foto de perfil do cadastro. Ninguém consegue se aprovar sozinho.

begin;

-- aprovada = entrou no grupo. Essa data passa a contar como "chegada" na tabela e na votação.
alter table public.profiles add column approved_at timestamptz;
-- quem já está no app continua dentro, com a mesma data de chegada de antes
update public.profiles set approved_at = created_at;

create function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and approved_at is not null)
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and is_admin and approved_at is not null)
$$;

-- a votação conta só quem já foi aprovado
create or replace function public.dislikes_needed(created timestamptz) returns int
language sql stable security definer set search_path = public as $$
  select (greatest(count(*) - 1, 0) / 2 + 1)::int
  from profiles where approved_at <= created + interval '48 hours'
$$;

create or replace function public.is_annulled(checkin bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select
    (select count(*) from profiles p where p.approved_at <= c.created_at + interval '48 hours') > 1
    and (select count(*) from votes v where v.checkin_id = c.id and v.value = -1) >= dislikes_needed(c.created_at)
  from checkins c where c.id = checkin
$$;

create or replace function public.validate_checkin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not is_approved() then
    raise exception 'Sua entrada no grupo ainda não foi aprovada.';
  end if;
  new.user_id := auth.uid();
  new.created_at := now();
  new.day := (now() at time zone 'America/Sao_Paulo')::date;
  perform pg_advisory_xact_lock(hashtext(new.user_id::text));

  if not exists (
    select 1 from seasons s where s.id = new.season_id and s.closed_at is null and s.starts_on <= new.day
  ) then
    raise exception 'A temporada não está aberta.';
  end if;
  if exists (
    select 1 from checkins c
    where c.user_id = new.user_id and c.season_id = new.season_id and c.day = new.day and not is_annulled(c.id)
  ) then
    raise exception 'Você já fez o check-in de hoje.';
  end if;
  if new.photo_path not like new.user_id::text || '/%' then
    raise exception 'Foto inválida.';
  end if;
  return new;
end $$;

create or replace function public.vote(p_checkin bigint, p_value int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from checkins
    where id = p_checkin and user_id <> auth.uid() and now() < created_at + interval '48 hours'
  ) or not is_approved() then
    raise exception 'Você não pode votar nesse check-in.';
  end if;
  if p_value = 0 then
    delete from votes where checkin_id = p_checkin and user_id = auth.uid();
  else
    insert into votes (checkin_id, user_id, value) values (p_checkin, auth.uid(), p_value)
    on conflict (checkin_id, user_id) do update set value = excluded.value;
  end if;
end $$;

create or replace function public.save_push(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_approved() then
    raise exception 'Sua entrada no grupo ainda não foi aprovada.';
  end if;
  insert into push_subscriptions (endpoint, user_id, p256dh, auth)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth)
  on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth;
end $$;

-- a admin aprova ou recusa quem está esperando
create function public.approve_member(p_user uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Só a admin pode aprovar.'; end if;
  update profiles set approved_at = now() where id = p_user and approved_at is null;
end $$;

-- recusar apaga a conta; a pessoa volta para o login e pode pedir de novo
create function public.reject_member(p_user uuid) returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if not is_admin() then raise exception 'Só a admin pode recusar.'; end if;
  if not exists (select 1 from public.profiles where id = p_user and approved_at is null) then
    raise exception 'Essa pessoa não está esperando aprovação.';
  end if;
  delete from auth.users where id = p_user;
end $$;

revoke execute on function public.is_approved(), public.approve_member(uuid), public.reject_member(uuid) from public, anon;
grant execute on function public.is_approved(), public.approve_member(uuid), public.reject_member(uuid) to authenticated;

-- leitura: o próprio perfil sempre; o resto só para quem foi aprovado.
-- A admin também vê quem está esperando.
drop policy "ler perfis" on public.profiles;
create policy "ler perfis" on public.profiles for select to authenticated
  using (id = auth.uid() or (approved_at is not null and (select public.is_approved())) or (select public.is_admin()));

drop policy "ler temporadas" on public.seasons;
create policy "ler temporadas" on public.seasons for select to authenticated using ((select public.is_approved()));

drop policy "ler checkins" on public.checkins;
create policy "ler checkins" on public.checkins for select to authenticated using ((select public.is_approved()));

drop policy "criar o proprio checkin" on public.checkins;
create policy "criar o proprio checkin" on public.checkins for insert to authenticated
  with check (user_id = auth.uid() and (select public.is_approved()));

drop policy "ler votos" on public.votes;
create policy "ler votos" on public.votes for select to authenticated using ((select public.is_approved()));

-- fotos: quem foi aprovado vê todas; quem espera vê só a própria pasta
-- e pode enviar uma única foto, a de perfil do cadastro
drop policy "ver fotos" on storage.objects;
create policy "ver fotos" on storage.objects for select to authenticated
  using (bucket_id = 'photos' and ((select public.is_approved()) or (storage.foldername(name))[1] = auth.uid()::text));

drop policy "enviar a propria foto" on storage.objects;
create policy "enviar a propria foto" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text
    and ((select public.is_approved()) or name = auth.uid()::text || '/cadastro.jpg')
  );

commit;
