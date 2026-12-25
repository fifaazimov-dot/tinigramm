-- Tinigramm: Telegram-style Realtime Chat Schema for Supabase
-- Applied to project vgdlbfukvqjlcrmchjij

create table if not exists public.rooms (
  id text primary key,
  name text not null check (char_length(trim(name)) between 1 and 60),
  description text not null default '',
  avatar_color text not null default '#3390ec',
  created_by text not null default 'System',
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id text not null references public.rooms(id) on delete cascade,
  sender_id text not null check (char_length(trim(sender_id)) between 1 and 80),
  sender_name text not null check (char_length(trim(sender_name)) between 1 and 50),
  sender_color text not null default '#5ca0f2',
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

create index if not exists messages_room_created_idx
  on public.messages (room_id, created_at asc);

create index if not exists messages_reply_to_id_idx
  on public.messages (reply_to_id)
  where reply_to_id is not null;

grant usage on schema public to anon, authenticated;
grant select, insert on table public.rooms to anon, authenticated;
grant select, insert, delete on table public.messages to anon, authenticated;

alter table public.rooms enable row level security;
alter table public.messages enable row level security;

drop policy if exists "Public can read rooms" on public.rooms;
create policy "Public can read rooms"
  on public.rooms for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can create rooms" on public.rooms;
create policy "Public can create rooms"
  on public.rooms for insert
  to anon, authenticated
  with check (char_length(trim(name)) between 1 and 60);

drop policy if exists "Public can read messages" on public.messages;
create policy "Public can read messages"
  on public.messages for select
  to anon, authenticated
  using (true);

drop policy if exists "Public can send messages" on public.messages;
create policy "Public can send messages"
  on public.messages for insert
  to anon, authenticated
  with check (
    char_length(trim(sender_id)) between 1 and 80
    and char_length(trim(sender_name)) between 1 and 50
    and char_length(trim(content)) between 1 and 4000
    and (
      message_type = 'text'
      or (message_type = 'voice' and audio_url is not null and char_length(trim(audio_url)) > 0)
    )
  );

drop policy if exists "Public can delete messages" on public.messages;
create policy "Public can delete messages"
  on public.messages for delete
  to anon, authenticated
  using (true);

do $$
begin
  alter publication supabase_realtime add table public.rooms;
exception
  when duplicate_object then null;
end $$;

do $$
begin
  alter publication supabase_realtime add table public.messages;
exception
  when duplicate_object then null;
end $$;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'voice-messages',
  'voice-messages',
  true,
  10485760,
  array['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/aac', 'audio/x-m4a']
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

insert into public.rooms (id, name, description, avatar_color, created_by)
values
  ('umumiy', 'Umumiy Chat', 'Barcha foydalanuvchilar uchun umumiy suhbat xonasi', '#3390ec', 'Tinigramm'),
  ('it-suhbat', 'Dasturlash & IT', 'Kod, loyihalar va texnologiyalar haqida', '#8774e1', 'Tinigramm'),
  ('erkin-mavzu', 'Erkin Suhbat', 'Tanishuv va erkin muloqot', '#48b868', 'Tinigramm')
on conflict (id) do nothing;

insert into public.messages (room_id, sender_id, sender_name, sender_color, content)
select 'umumiy', 'system-tinigramm', 'Tinigramm', '#3390ec',
  'Tinigramm''ga xush kelibsiz! Ismingizni kiritdingiz, endi real vaqtda bemalol yozishishingiz mumkin.'
where not exists (
  select 1 from public.messages where room_id = 'umumiy'
);
