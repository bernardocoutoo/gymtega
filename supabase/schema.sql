-- GYMTEGA: cole este arquivo inteiro no SQL Editor do Supabase e clique em Run (uma vez só).

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 30),
  avatar_path text,
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.seasons (
  id bigint generated always as identity primary key,
  number int not null unique,
  starts_on date not null,
  closed_at timestamptz
);
-- só uma temporada aberta por vez
create unique index one_open_season on public.seasons ((true)) where closed_at is null;

create table public.checkins (
  id bigint generated always as identity primary key,
  season_id bigint not null references public.seasons (id),
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  day date not null default (now() at time zone 'America/Sao_Paulo')::date,
  created_at timestamptz not null default now(),
  activity text not null check (char_length(activity) between 1 and 40),
  caption text not null default '' check (char_length(caption) <= 200),
  photo_path text not null
);

create table public.votes (
  checkin_id bigint not null references public.checkins (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  value smallint not null check (value in (1, -1)),
  primary key (checkin_id, user_id)
);

-- cria o perfil junto com a conta
create function public.create_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, name)
  values (new.id, left(coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), 'Sem nome'), 30));
  return new;
end $$;

create trigger on_user_created after insert on auth.users
for each row execute function public.create_profile();

-- quantos dislikes anulam: mais da metade dos outros que já existiam até o fim da votação
create function public.dislikes_needed(created timestamptz) returns int
language sql stable security definer set search_path = public as $$
  select (greatest(count(*) - 1, 0) / 2 + 1)::int
  from profiles where created_at <= created + interval '48 hours'
$$;

create function public.is_annulled(checkin bigint) returns boolean
language sql stable security definer set search_path = public as $$
  select
    (select count(*) from profiles p where p.created_at <= c.created_at + interval '48 hours') > 1
    and (select count(*) from votes v where v.checkin_id = c.id and v.value = -1) >= dislikes_needed(c.created_at)
  from checkins c where c.id = checkin
$$;

-- regras do check-in, conferidas no servidor
create function public.validate_checkin() returns trigger
language plpgsql security definer set search_path = public as $$
begin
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

create trigger before_checkin before insert on public.checkins
for each row execute function public.validate_checkin();

create view public.checkins_view with (security_invoker = true) as
select
  c.*,
  public.is_annulled(c.id) as annulled,
  public.dislikes_needed(c.created_at) as needed,
  array(select v.user_id from public.votes v where v.checkin_id = c.id and v.value = 1) as likes,
  array(select v.user_id from public.votes v where v.checkin_id = c.id and v.value = -1) as dislikes
from public.checkins c;

-- p_value: 1 like, -1 dislike, 0 retira o voto
create function public.vote(p_checkin bigint, p_value int) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from checkins
    where id = p_checkin and user_id <> auth.uid() and now() < created_at + interval '48 hours'
  ) or not exists (select 1 from profiles where id = auth.uid()) then
    raise exception 'Você não pode votar nesse check-in.';
  end if;
  if p_value = 0 then
    delete from votes where checkin_id = p_checkin and user_id = auth.uid();
  else
    insert into votes (checkin_id, user_id, value) values (p_checkin, auth.uid(), p_value)
    on conflict (checkin_id, user_id) do update set value = excluded.value;
  end if;
end $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from profiles where id = auth.uid()), false)
$$;

create function public.close_season() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Só a admin pode encerrar.'; end if;
  update seasons set closed_at = now() where closed_at is null;
end $$;

create function public.open_season() returns void
language plpgsql security definer set search_path = public as $$
begin
  if not is_admin() then raise exception 'Só a admin pode abrir.'; end if;
  insert into seasons (number, starts_on)
  select coalesce(max(number), 0) + 1, (now() at time zone 'America/Sao_Paulo')::date from seasons;
end $$;

-- permissões: só quem está logado lê; escrita apenas pelos caminhos acima
alter table public.profiles enable row level security;
alter table public.seasons enable row level security;
alter table public.checkins enable row level security;
alter table public.votes enable row level security;

revoke all on public.profiles, public.seasons, public.checkins, public.votes, public.checkins_view from anon, authenticated;
grant select on public.profiles, public.seasons, public.checkins, public.votes, public.checkins_view to authenticated;
grant update (name, avatar_path) on public.profiles to authenticated;
grant insert (season_id, activity, caption, photo_path) on public.checkins to authenticated;

create policy "ler perfis" on public.profiles for select to authenticated using (true);
create policy "editar o proprio perfil" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "ler temporadas" on public.seasons for select to authenticated using (true);
create policy "ler checkins" on public.checkins for select to authenticated using (true);
create policy "criar o proprio checkin" on public.checkins for insert to authenticated with check (user_id = auth.uid());
create policy "ler votos" on public.votes for select to authenticated using (true);

revoke execute on all functions in schema public from public, anon;
grant execute on function
  public.dislikes_needed(timestamptz), public.is_annulled(bigint), public.is_admin(),
  public.vote(bigint, int), public.close_season(), public.open_season()
to authenticated;

-- fotos: pasta privada; cada pessoa envia só para a própria e ninguém troca nem apaga
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('photos', 'photos', false, 2000000, array['image/jpeg']);

create policy "ver fotos" on storage.objects for select to authenticated using (bucket_id = 'photos');
create policy "enviar a propria foto" on storage.objects for insert to authenticated
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = auth.uid()::text);

insert into public.seasons (number, starts_on) values (1, '2026-12-11');
