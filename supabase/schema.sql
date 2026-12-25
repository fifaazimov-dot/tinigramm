-- Tinigramm v2: Telegram-style Phone + Password Auth, Contacts, Groups, Channels, Avatars & Voice
-- Run this script once in Supabase Dashboard -> SQL Editor

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private_auth;
revoke all on schema private_auth from public, anon, authenticated;

-- 1. Clean old test rooms & messages so Tinigramm starts fresh with only Umumiy Chat
delete from public.messages;
delete from public.rooms where id <> 'umumiy';

-- 2. Private Auth Accounts & Sessions (never directly exposed to anon/authenticated)
create table if not exists private_auth.accounts (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  phone text not null unique,
  password_hash text not null,
  created_at timestamptz not null default now()
);

create table if not exists private_auth.sessions (
  token text primary key,
  user_id uuid not null references private_auth.accounts(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '90 days')
);

create index if not exists private_auth_sessions_user_idx
  on private_auth.sessions (user_id);

revoke all on table private_auth.accounts, private_auth.sessions from public, anon, authenticated;

-- 3. Public Profiles (accessed only via session-authenticated RPCs)
create table if not exists public.profiles (
  id uuid primary key references private_auth.accounts(id) on delete cascade,
  phone text not null unique,
  name text not null check (char_length(trim(name)) between 1 and 50),
  username text unique,
  color text not null default '#3390ec',
  avatar_url text,
  created_at timestamptz not null default now()
);

create table if not exists public.contacts (
  owner_id uuid not null references public.profiles(id) on delete cascade,
  contact_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, contact_id),
  check (owner_id <> contact_id)
);

-- 4. Rooms (Umumiy Chat, Contacts/DMs, Groups, Channels) & Memberships
create table if not exists public.rooms (
  id text primary key,
  name text not null check (char_length(trim(name)) between 1 and 60),
  description text not null default '',
  avatar_color text not null default '#3390ec',
  created_by text not null default 'System',
  created_at timestamptz not null default now()
);

alter table public.rooms
  add column if not exists kind text not null default 'group',
  add column if not exists owner_id uuid references public.profiles(id) on delete set null,
  add column if not exists avatar_url text;

alter table public.rooms
  drop constraint if exists rooms_kind_check,
  add constraint rooms_kind_check check (kind in ('general', 'dm', 'group', 'channel'));

create table if not exists public.room_members (
  room_id text not null references public.rooms(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'admin', 'member')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

create index if not exists room_members_user_idx
  on public.room_members (user_id);

-- 5. Messages
create table if not exists public.messages (
  id uuid primary key default pg_catalog.gen_random_uuid(),
  room_id text not null references public.rooms(id) on delete cascade,
  sender_id text not null check (char_length(trim(sender_id)) between 1 and 80),
  sender_name text not null check (char_length(trim(sender_name)) between 1 and 50),
  sender_color text not null default '#5ca0f2',
  sender_avatar text,
  content text not null check (char_length(trim(content)) between 1 and 4000),
  message_type text not null default 'text' check (message_type in ('text', 'voice')),
  audio_url text,
  audio_duration integer check (audio_duration is null or (audio_duration >= 0 and audio_duration <= 600)),
  reply_to_id uuid references public.messages(id) on delete set null,
  reply_to_sender text,
  reply_to_content text,
  created_at timestamptz not null default now(),
  constraint messages_voice_payload_check check (
    message_type = 'text'
    or (message_type = 'voice' and audio_url is not null and char_length(trim(audio_url)) > 0)
  )
);

alter table public.messages
  add column if not exists sender_avatar text;

create index if not exists messages_room_created_idx
  on public.messages (room_id, created_at asc);

create index if not exists messages_reply_to_id_idx
  on public.messages (reply_to_id)
  where reply_to_id is not null;

-- Lock down direct REST access so private DMs, phones, and passwords are never readable directly
alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.rooms enable row level security;
alter table public.room_members enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Public can read rooms" on public.rooms;
drop policy if exists "Public can create rooms" on public.rooms;
drop policy if exists "Public can read messages" on public.messages;
drop policy if exists "Public can send messages" on public.messages;
drop policy if exists "Public can delete messages" on public.messages;

revoke all on table public.profiles, public.contacts, public.rooms, public.room_members, public.messages
  from public, anon, authenticated;

-- 6. Seed default Umumiy Chat room (users start here and can leave anytime)
insert into public.rooms (id, name, description, avatar_color, created_by, kind)
values (
  'umumiy',
  'Umumiy Chat',
  'Barcha Tinigramm foydalanuvchilari uchun umumiy chat',
  '#3390ec',
  'Tinigramm',
  'general'
)
on conflict (id) do update set
  name = excluded.name,
  description = excluded.description,
  kind = 'general';

-- 7. Storage buckets for voice messages and profile avatars
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'voice-messages',
    'voice-messages',
    true,
    10485760,
    array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/aac', 'audio/x-m4a']
  ),
  (
    'avatars',
    'avatars',
    true,
    5242880,
    array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  )
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can upload voice messages" on storage.objects;
create policy "Public can upload voice messages"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'voice-messages');

drop policy if exists "Public can upload avatars" on storage.objects;
create policy "Public can upload avatars"
  on storage.objects for insert
  to anon, authenticated
  with check (bucket_id = 'avatars');

-- 8. Internal helpers
create or replace function private_auth.normalize_phone(p_phone text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  digits text;
begin
  digits := regexp_replace(coalesce(p_phone, ''), '[^0-9]', '', 'g');
  if char_length(digits) = 9 then
    digits := '998' || digits;
  end if;
  if char_length(digits) < 9 or char_length(digits) > 15 then
    return '';
  end if;
  return '+' || digits;
end;
$$;

create or replace function private_auth.require_session(p_session_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  if coalesce(trim(p_session_token), '') = '' then
    raise exception 'UNAUTHORIZED';
  end if;

  select s.user_id into v_user_id
  from private_auth.sessions s
  where s.token = p_session_token
    and s.expires_at > now();

  if v_user_id is null then
    raise exception 'UNAUTHORIZED';
  end if;

  return v_user_id;
end;
$$;

-- 9. Auth RPCs
create or replace function public.tinigramm_register(
  p_phone text,
  p_password text,
  p_name text,
  p_username text default null,
  p_color text default '#3390ec',
  p_avatar_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone text;
  v_name text;
  v_username text;
  v_base_user text;
  v_color text;
  v_hash text;
  v_user_id uuid;
  v_token text;
  v_profile jsonb;
begin
  v_phone := private_auth.normalize_phone(p_phone);
  if v_phone = '' then
    raise exception 'Telefon raqamini to''g''ri kiriting (masalan: +998901234567).';
  end if;

  if char_length(coalesce(p_password, '')) < 4 then
    raise exception 'Parol kamida 4 ta belgidan iborat bo''lishi kerak.';
  end if;

  v_name := trim(coalesce(p_name, ''));
  if char_length(v_name) < 2 or char_length(v_name) > 50 then
    raise exception 'Ism 2 dan 50 tagacha belgidan iborat bo''lishi kerak.';
  end if;

  v_username := nullif(lower(regexp_replace(trim(coalesce(p_username, '')), '^@+', '')), '');
  if v_username is not null and v_username !~ '^[a-z0-9_]{3,30}$' then
    raise exception 'Username faqat lotin harflari, raqam va _ dan (3-30 belgi) iborat bo''lishi kerak.';
  end if;

  if exists (select 1 from private_auth.accounts where phone = v_phone) then
    raise exception 'Bu telefon raqam allaqachon ro''yxatdan o''tgan. Kirish bo''limidan kiring.';
  end if;

  if v_username is not null and exists (select 1 from public.profiles where username = v_username) then
    raise exception 'Bu @username allaqachon band.';
  end if;

  -- If username was left blank, Tinigramm automatically assigns a guaranteed unique @username
  if v_username is null then
    v_base_user := trim(both '_' from left(regexp_replace(lower(v_name), '[^a-z0-9]+', '_', 'g'), 16));
    if v_base_user = '' or char_length(v_base_user) < 2 then
      v_base_user := 'user';
    end if;
    loop
      v_username := left(v_base_user, 20) || '_' || left(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 5);
      exit when not exists (select 1 from public.profiles where username = v_username);
    end loop;
  end if;

  v_color := coalesce(nullif(trim(p_color), ''), '#3390ec');
  v_hash := extensions.crypt(p_password, extensions.gen_salt('bf', 10));

  insert into private_auth.accounts (phone, password_hash)
  values (v_phone, v_hash)
  returning id into v_user_id;

  insert into public.profiles (id, phone, name, username, color, avatar_url)
  values (v_user_id, v_phone, v_name, v_username, v_color, nullif(trim(coalesce(p_avatar_url, '')), ''));

  -- Everyone starts in Umumiy Chat (can leave anytime)
  insert into public.room_members (room_id, user_id, role)
  values ('umumiy', v_user_id, 'member')
  on conflict do nothing;

  v_token := replace(pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text, '-', '');
  insert into private_auth.sessions (token, user_id)
  values (v_token, v_user_id);

  select jsonb_build_object(
    'id', p.id,
    'phone', p.phone,
    'name', p.name,
    'username', p.username,
    'color', p.color,
    'avatar_url', p.avatar_url
  ) into v_profile
  from public.profiles p
  where p.id = v_user_id;

  return jsonb_build_object('session_token', v_token, 'user', v_profile);
end;
$$;

create or replace function public.tinigramm_login(
  p_phone text,
  p_password text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_phone text;
  v_acc record;
  v_token text;
  v_profile jsonb;
begin
  v_phone := private_auth.normalize_phone(p_phone);
  if v_phone = '' or coalesce(p_password, '') = '' then
    raise exception 'Telefon raqam va parolni kiriting.';
  end if;

  select a.id, a.password_hash into v_acc
  from private_auth.accounts a
  where a.phone = v_phone;

  if v_acc.id is null or extensions.crypt(p_password, v_acc.password_hash) <> v_acc.password_hash then
    raise exception 'Telefon raqam yoki parol noto''g''ri.';
  end if;

  v_token := replace(pg_catalog.gen_random_uuid()::text || pg_catalog.gen_random_uuid()::text, '-', '');
  insert into private_auth.sessions (token, user_id)
  values (v_token, v_acc.id);

  select jsonb_build_object(
    'id', p.id,
    'phone', p.phone,
    'name', p.name,
    'username', p.username,
    'color', p.color,
    'avatar_url', p.avatar_url
  ) into v_profile
  from public.profiles p
  where p.id = v_acc.id;

  return jsonb_build_object('session_token', v_token, 'user', v_profile);
end;
$$;

create or replace function public.tinigramm_get_session(p_session_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_profile jsonb;
begin
  v_user_id := private_auth.require_session(p_session_token);

  select jsonb_build_object(
    'id', p.id,
    'phone', p.phone,
    'name', p.name,
    'username', p.username,
    'color', p.color,
    'avatar_url', p.avatar_url
  ) into v_profile
  from public.profiles p
  where p.id = v_user_id;

  return jsonb_build_object('user', v_profile);
end;
$$;

create or replace function public.tinigramm_logout(p_session_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from private_auth.sessions where token = p_session_token;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.tinigramm_update_profile(
  p_session_token text,
  p_name text,
  p_username text default null,
  p_color text default '#3390ec',
  p_avatar_url text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_name text;
  v_username text;
  v_base_user text;
  v_color text;
  v_avatar text;
  v_profile jsonb;
begin
  v_user_id := private_auth.require_session(p_session_token);
  v_name := trim(coalesce(p_name, ''));
  if char_length(v_name) < 2 or char_length(v_name) > 50 then
    raise exception 'Ism 2 dan 50 tagacha belgidan iborat bo''lishi kerak.';
  end if;

  v_username := nullif(lower(regexp_replace(trim(coalesce(p_username, '')), '^@+', '')), '');
  if v_username is not null and v_username !~ '^[a-z0-9_]{3,30}$' then
    raise exception 'Username faqat lotin harflari, raqam va _ dan (3-30 belgi) iborat bo''lishi kerak.';
  end if;

  if v_username is not null and exists (
    select 1 from public.profiles where username = v_username and id <> v_user_id
  ) then
    raise exception 'Bu @username allaqachon band.';
  end if;

  -- Preserve or auto-generate unique username if left blank
  if v_username is null then
    select p.username into v_username from public.profiles p where p.id = v_user_id;
    if v_username is null then
      v_base_user := trim(both '_' from left(regexp_replace(lower(v_name), '[^a-z0-9]+', '_', 'g'), 16));
      if v_base_user = '' or char_length(v_base_user) < 2 then
        v_base_user := 'user';
      end if;
      loop
        v_username := left(v_base_user, 20) || '_' || left(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 5);
        exit when not exists (select 1 from public.profiles where username = v_username);
      end loop;
    end if;
  end if;

  v_color := coalesce(nullif(trim(p_color), ''), '#3390ec');
  v_avatar := nullif(trim(coalesce(p_avatar_url, '')), '');

  update public.profiles
  set name = v_name,
      username = v_username,
      color = v_color,
      avatar_url = v_avatar
  where id = v_user_id;

  select jsonb_build_object(
    'id', p.id,
    'phone', p.phone,
    'name', p.name,
    'username', p.username,
    'color', p.color,
    'avatar_url', p.avatar_url
  ) into v_profile
  from public.profiles p
  where p.id = v_user_id;

  return jsonb_build_object('user', v_profile);
end;
$$;

create or replace function public.tinigramm_delete_account(p_session_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  v_user_id := private_auth.require_session(p_session_token);

  -- Delete all DMs the user participated in
  delete from public.rooms r
  where r.kind = 'dm'
    and exists (
      select 1 from public.room_members rm
      where rm.room_id = r.id and rm.user_id = v_user_id
    );

  -- Delete groups/channels created by this user
  delete from public.rooms
  where owner_id = v_user_id and kind <> 'general';

  -- Delete all messages sent by this user across any remaining rooms
  delete from public.messages where sender_id = v_user_id::text;

  -- Cascades to profiles, contacts, room_members, sessions
  delete from private_auth.accounts where id = v_user_id;

  return jsonb_build_object('ok', true);
end;
$$;

-- 10. Contacts, DMs, Groups, Channels & Chat Management RPCs
create or replace function public.tinigramm_list_chats(p_session_token text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_rooms jsonb;
  v_contacts jsonb;
begin
  v_user_id := private_auth.require_session(p_session_token);

  select coalesce(jsonb_agg(item order by sort_ts desc), '[]'::jsonb)
  into v_rooms
  from (
    select
      coalesce(lm.created_at, r.created_at) as sort_ts,
      jsonb_build_object(
        'id', r.id,
        'name', case when r.kind = 'dm' and peer.id is not null then peer.name else r.name end,
        'description', case
          when r.kind = 'dm' and peer.id is not null then coalesce('@' || peer.username, peer.phone)
          else r.description
        end,
        'kind', r.kind,
        'avatar_color', case when r.kind = 'dm' and peer.id is not null then peer.color else r.avatar_color end,
        'avatar_url', case when r.kind = 'dm' and peer.id is not null then peer.avatar_url else r.avatar_url end,
        'owner_id', r.owner_id,
        'my_role', rm.role,
        'member_count', (select count(*) from public.room_members rm2 where rm2.room_id = r.id),
        'created_by', r.created_by,
        'created_at', r.created_at,
        'peer', case
          when r.kind = 'dm' and peer.id is not null then jsonb_build_object(
            'id', peer.id,
            'name', peer.name,
            'username', peer.username,
            'phone', peer.phone,
            'color', peer.color,
            'avatar_url', peer.avatar_url
          )
          else null
        end,
        'last_message', case
          when lm.id is not null then jsonb_build_object(
            'id', lm.id,
            'room_id', lm.room_id,
            'sender_id', lm.sender_id,
            'sender_name', lm.sender_name,
            'sender_color', lm.sender_color,
            'sender_avatar', lm.sender_avatar,
            'content', lm.content,
            'message_type', lm.message_type,
            'audio_url', lm.audio_url,
            'audio_duration', lm.audio_duration,
            'reply_to_id', lm.reply_to_id,
            'reply_to_sender', lm.reply_to_sender,
            'reply_to_content', lm.reply_to_content,
            'created_at', lm.created_at
          )
          else null
        end
      ) as item
    from public.room_members rm
    join public.rooms r on r.id = rm.room_id
    left join lateral (
      select p.*
      from public.room_members rm_other
      join public.profiles p on p.id = rm_other.user_id
      where rm_other.room_id = r.id and rm_other.user_id <> v_user_id
      limit 1
    ) peer on r.kind = 'dm'
    left join lateral (
      select m.*
      from public.messages m
      where m.room_id = r.id
      order by m.created_at desc
      limit 1
    ) lm on true
    where rm.user_id = v_user_id
  ) sub;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'name', p.name,
      'username', p.username,
      'phone', p.phone,
      'color', p.color,
      'avatar_url', p.avatar_url
    ) order by p.name asc
  ), '[]'::jsonb)
  into v_contacts
  from public.contacts c
  join public.profiles p on p.id = c.contact_id
  where c.owner_id = v_user_id;

  return jsonb_build_object('rooms', v_rooms, 'contacts', v_contacts);
end;
$$;

create or replace function public.tinigramm_find_user(
  p_session_token text,
  p_query text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_raw text;
  v_phone text;
  v_username text;
  v_found jsonb;
begin
  v_user_id := private_auth.require_session(p_session_token);
  v_raw := trim(coalesce(p_query, ''));
  if v_raw = '' then
    return jsonb_build_object('user', null);
  end if;

  v_phone := private_auth.normalize_phone(v_raw);
  v_username := lower(regexp_replace(v_raw, '^@+', ''));

  select jsonb_build_object(
    'id', p.id,
    'name', p.name,
    'username', p.username,
    'phone', p.phone,
    'color', p.color,
    'avatar_url', p.avatar_url
  ) into v_found
  from public.profiles p
  where p.id <> v_user_id
    and (
      (v_phone <> '' and p.phone = v_phone)
      or (v_username <> '' and p.username = v_username)
    )
  limit 1;

  return jsonb_build_object('user', v_found);
end;
$$;

create or replace function public.tinigramm_start_dm(
  p_session_token text,
  p_target_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_room_id text;
  v_peer record;
begin
  v_user_id := private_auth.require_session(p_session_token);
  if p_target_user_id is null or p_target_user_id = v_user_id then
    raise exception 'Foydalanuvchi topilmadi.';
  end if;

  select * into v_peer from public.profiles where id = p_target_user_id;
  if v_peer.id is null then
    raise exception 'Foydalanuvchi topilmadi.';
  end if;

  insert into public.contacts (owner_id, contact_id)
  values (v_user_id, p_target_user_id), (p_target_user_id, v_user_id)
  on conflict do nothing;

  if v_user_id::text < p_target_user_id::text then
    v_room_id := 'dm-' || v_user_id::text || '-' || p_target_user_id::text;
  else
    v_room_id := 'dm-' || p_target_user_id::text || '-' || v_user_id::text;
  end if;

  insert into public.rooms (id, name, description, avatar_color, created_by, kind)
  values (v_room_id, v_peer.name, '', v_peer.color, 'DM', 'dm')
  on conflict (id) do nothing;

  insert into public.room_members (room_id, user_id, role)
  values (v_room_id, v_user_id, 'member'), (v_room_id, p_target_user_id, 'member')
  on conflict do nothing;

  return jsonb_build_object(
    'room', jsonb_build_object(
      'id', v_room_id,
      'name', v_peer.name,
      'description', coalesce('@' || v_peer.username, v_peer.phone),
      'kind', 'dm',
      'avatar_color', v_peer.color,
      'avatar_url', v_peer.avatar_url,
      'owner_id', null,
      'my_role', 'member',
      'member_count', 2,
      'created_by', 'DM',
      'created_at', now(),
      'peer', jsonb_build_object(
        'id', v_peer.id,
        'name', v_peer.name,
        'username', v_peer.username,
        'phone', v_peer.phone,
        'color', v_peer.color,
        'avatar_url', v_peer.avatar_url
      ),
      'last_message', null
    )
  );
end;
$$;

create or replace function public.tinigramm_create_room(
  p_session_token text,
  p_kind text,
  p_name text,
  p_description text default '',
  p_color text default '#3390ec'
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_me record;
  v_kind text;
  v_name text;
  v_slug text;
  v_room_id text;
  v_desc text;
  v_color text;
begin
  v_user_id := private_auth.require_session(p_session_token);
  select * into v_me from public.profiles where id = v_user_id;

  v_kind := case when p_kind = 'channel' then 'channel' else 'group' end;
  v_name := trim(coalesce(p_name, ''));
  if char_length(v_name) < 1 or char_length(v_name) > 60 then
    raise exception 'Nom 1 dan 60 tagacha belgidan iborat bo''lishi kerak.';
  end if;

  v_desc := trim(coalesce(p_description, ''));
  v_color := coalesce(nullif(trim(p_color), ''), '#3390ec');
  v_slug := regexp_replace(lower(v_name), '[^a-z0-9]+', '-', 'g');
  v_slug := trim(both '-' from left(v_slug, 32));
  if v_slug = '' then v_slug := v_kind; end if;
  v_room_id := v_slug || '-' || left(replace(pg_catalog.gen_random_uuid()::text, '-', ''), 6);

  insert into public.rooms (id, name, description, avatar_color, created_by, kind, owner_id)
  values (v_room_id, v_name, left(v_desc, 160), v_color, v_me.name, v_kind, v_user_id);

  insert into public.room_members (room_id, user_id, role)
  values (v_room_id, v_user_id, 'owner');

  return jsonb_build_object(
    'room', jsonb_build_object(
      'id', v_room_id,
      'name', v_name,
      'description', left(v_desc, 160),
      'kind', v_kind,
      'avatar_color', v_color,
      'avatar_url', null,
      'owner_id', v_user_id,
      'my_role', 'owner',
      'member_count', 1,
      'created_by', v_me.name,
      'created_at', now(),
      'peer', null,
      'last_message', null
    )
  );
end;
$$;

create or replace function public.tinigramm_join_room(
  p_session_token text,
  p_room_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_room record;
begin
  v_user_id := private_auth.require_session(p_session_token);
  select * into v_room from public.rooms where id = trim(coalesce(p_room_id, ''));
  if v_room.id is null or v_room.kind = 'dm' then
    raise exception 'Guruh yoki kanal topilmadi.';
  end if;

  insert into public.room_members (room_id, user_id, role)
  values (v_room.id, v_user_id, 'member')
  on conflict do nothing;

  return jsonb_build_object('ok', true, 'room_id', v_room.id);
end;
$$;

create or replace function public.tinigramm_leave_room(
  p_session_token text,
  p_room_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
begin
  v_user_id := private_auth.require_session(p_session_token);
  delete from public.room_members
  where room_id = p_room_id and user_id = v_user_id;
  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.tinigramm_add_room_member(
  p_session_token text,
  p_room_id text,
  p_query text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_room record;
  v_raw text;
  v_phone text;
  v_username text;
  v_target record;
begin
  v_user_id := private_auth.require_session(p_session_token);

  select * into v_room from public.rooms where id = p_room_id;
  if v_room.id is null or v_room.kind not in ('group', 'channel') then
    raise exception 'Bu chatga a''zo qo''shib bo''lmaydi.';
  end if;

  if not exists (
    select 1 from public.room_members where room_id = p_room_id and user_id = v_user_id
  ) then
    raise exception 'Siz bu chat a''zosi emassiz.';
  end if;

  v_raw := trim(coalesce(p_query, ''));
  v_phone := private_auth.normalize_phone(v_raw);
  v_username := lower(regexp_replace(v_raw, '^@+', ''));

  select * into v_target
  from public.profiles p
  where (v_phone <> '' and p.phone = v_phone)
     or (v_username <> '' and p.username = v_username)
  limit 1;

  if v_target.id is null then
    raise exception 'Bunday raqam yoki @username bilan foydalanuvchi topilmadi.';
  end if;

  insert into public.room_members (room_id, user_id, role)
  values (p_room_id, v_target.id, 'member')
  on conflict do nothing;

  return jsonb_build_object(
    'added_user', jsonb_build_object(
      'id', v_target.id,
      'name', v_target.name,
      'username', v_target.username
    )
  );
end;
$$;

-- 11. Messages RPCs
create or replace function public.tinigramm_get_messages(
  p_session_token text,
  p_room_id text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_messages jsonb;
begin
  v_user_id := private_auth.require_session(p_session_token);

  if not exists (
    select 1 from public.room_members where room_id = p_room_id and user_id = v_user_id
  ) then
    raise exception 'Bu chatga kirish ruxsatingiz yo''q.';
  end if;

  select coalesce(jsonb_agg(msg order by msg_ts asc), '[]'::jsonb)
  into v_messages
  from (
    select
      m.created_at as msg_ts,
      jsonb_build_object(
        'id', m.id,
        'room_id', m.room_id,
        'sender_id', m.sender_id,
        'sender_name', m.sender_name,
        'sender_color', m.sender_color,
        'sender_avatar', m.sender_avatar,
        'content', m.content,
        'message_type', m.message_type,
        'audio_url', m.audio_url,
        'audio_duration', m.audio_duration,
        'reply_to_id', m.reply_to_id,
        'reply_to_sender', m.reply_to_sender,
        'reply_to_content', m.reply_to_content,
        'created_at', m.created_at
      ) as msg
    from public.messages m
    where m.room_id = p_room_id
    order by m.created_at desc
    limit 200
  ) sub;

  return jsonb_build_object('messages', v_messages);
end;
$$;

create or replace function public.tinigramm_send_message(
  p_session_token text,
  p_room_id text,
  p_content text,
  p_message_type text default 'text',
  p_audio_url text default null,
  p_audio_duration integer default null,
  p_reply_to_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_me record;
  v_room record;
  v_member record;
  v_reply record;
  v_inserted record;
  v_type text;
  v_content text;
  v_reply_sender text;
  v_reply_content text;
begin
  v_user_id := private_auth.require_session(p_session_token);
  select * into v_me from public.profiles where id = v_user_id;
  select * into v_room from public.rooms where id = p_room_id;
  select * into v_member from public.room_members where room_id = p_room_id and user_id = v_user_id;

  if v_room.id is null or v_member.user_id is null then
    raise exception 'Siz bu chat a''zosi emassiz.';
  end if;

  if v_room.kind = 'channel' and v_member.role not in ('owner', 'admin') then
    raise exception 'Kanalga faqat kanal egasi xabar yozishi mumkin.';
  end if;

  v_type := case when p_message_type = 'voice' then 'voice' else 'text' end;
  v_content := trim(coalesce(p_content, ''));
  if v_type = 'voice' and v_content = '' then
    v_content := 'Ovozli xabar';
  end if;

  if char_length(v_content) < 1 or char_length(v_content) > 4000 then
    raise exception 'Xabar matni bo''sh yoki juda uzun.';
  end if;

  if p_reply_to_id is not null then
    select * into v_reply from public.messages where id = p_reply_to_id and room_id = p_room_id;
    if v_reply.id is not null then
      v_reply_sender := v_reply.sender_name;
      v_reply_content := case
        when v_reply.message_type = 'voice' then '🎤 Ovozli xabar'
        else left(v_reply.content, 140)
      end;
    end if;
  end if;

  insert into public.messages (
    room_id, sender_id, sender_name, sender_color, sender_avatar,
    content, message_type, audio_url, audio_duration,
    reply_to_id, reply_to_sender, reply_to_content
  )
  values (
    p_room_id, v_user_id::text, v_me.name, v_me.color, v_me.avatar_url,
    v_content, v_type, p_audio_url, p_audio_duration,
    case when v_reply.id is not null then v_reply.id else null end,
    v_reply_sender, v_reply_content
  )
  returning * into v_inserted;

  return jsonb_build_object(
    'message', jsonb_build_object(
      'id', v_inserted.id,
      'room_id', v_inserted.room_id,
      'sender_id', v_inserted.sender_id,
      'sender_name', v_inserted.sender_name,
      'sender_color', v_inserted.sender_color,
      'sender_avatar', v_inserted.sender_avatar,
      'content', v_inserted.content,
      'message_type', v_inserted.message_type,
      'audio_url', v_inserted.audio_url,
      'audio_duration', v_inserted.audio_duration,
      'reply_to_id', v_inserted.reply_to_id,
      'reply_to_sender', v_inserted.reply_to_sender,
      'reply_to_content', v_inserted.reply_to_content,
      'created_at', v_inserted.created_at
    )
  );
end;
$$;

create or replace function public.tinigramm_delete_message(
  p_session_token text,
  p_message_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid;
  v_msg record;
  v_is_owner boolean;
begin
  v_user_id := private_auth.require_session(p_session_token);
  select * into v_msg from public.messages where id = p_message_id;
  if v_msg.id is null then
    raise exception 'Xabar topilmadi.';
  end if;

  select exists(
    select 1 from public.room_members
    where room_id = v_msg.room_id and user_id = v_user_id and role = 'owner'
  ) into v_is_owner;

  if v_msg.sender_id <> v_user_id::text and not v_is_owner then
    raise exception 'Faqat o''z xabaringizni o''chirishingiz mumkin.';
  end if;

  delete from public.messages where id = p_message_id;

  return jsonb_build_object('deleted_id', p_message_id, 'room_id', v_msg.room_id);
end;
$$;

-- Allow anon/authenticated to call public RPCs (all session-protected internally)
grant execute on function
  public.tinigramm_register(text, text, text, text, text, text),
  public.tinigramm_login(text, text),
  public.tinigramm_get_session(text),
  public.tinigramm_logout(text),
  public.tinigramm_update_profile(text, text, text, text, text),
  public.tinigramm_delete_account(text),
  public.tinigramm_list_chats(text),
  public.tinigramm_find_user(text, text),
  public.tinigramm_start_dm(text, uuid),
  public.tinigramm_create_room(text, text, text, text, text),
  public.tinigramm_join_room(text, text),
  public.tinigramm_leave_room(text, text),
  public.tinigramm_add_room_member(text, text, text),
  public.tinigramm_get_messages(text, text),
  public.tinigramm_send_message(text, text, text, text, text, integer, uuid),
  public.tinigramm_delete_message(text, uuid)
to anon, authenticated;

insert into public.messages (room_id, sender_id, sender_name, sender_color, content)
select 'umumiy', 'system-tinigramm', 'Tinigramm', '#3390ec',
  'Tinigramm''ga xush kelibsiz! Bu umumiy chat — xohlasangiz chatdan chiqib, faqat kontaktlar yoki o''z guruh va kanallaringizda yozishishingiz mumkin.'
where not exists (
  select 1 from public.messages where room_id = 'umumiy'
);
