
-- Profiles
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "own profile select" on public.profiles for select to authenticated using (auth.uid() = id);
create policy "own profile insert" on public.profiles for insert to authenticated with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid() = id);

-- Games
create table public.games (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  player_color text not null check (player_color in ('white','black')),
  opponent_mode text not null check (opponent_mode in ('llm','engine')),
  strength text not null check (strength in ('beginner','club','strong')),
  personality text not null,
  language text not null default 'de',
  status text not null default 'active' check (status in ('active','checkmate_win','checkmate_loss','draw','resigned','stalemate')),
  pgn text not null default '',
  current_fen text not null default 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.games to authenticated;
grant all on public.games to service_role;
alter table public.games enable row level security;
create policy "own games select" on public.games for select to authenticated using (auth.uid() = user_id);
create policy "own games insert" on public.games for insert to authenticated with check (auth.uid() = user_id);
create policy "own games update" on public.games for update to authenticated using (auth.uid() = user_id);
create policy "own games delete" on public.games for delete to authenticated using (auth.uid() = user_id);
create index games_user_id_updated_at_idx on public.games (user_id, updated_at desc);

-- Messages (chat + commentary)
create table public.messages (
  id uuid primary key default gen_random_uuid(),
  game_id uuid not null references public.games(id) on delete cascade,
  role text not null check (role in ('user','assistant','system')),
  content text not null,
  ply int,
  created_at timestamptz not null default now()
);
grant select, insert, update, delete on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "own messages select" on public.messages for select to authenticated
  using (exists (select 1 from public.games g where g.id = messages.game_id and g.user_id = auth.uid()));
create policy "own messages insert" on public.messages for insert to authenticated
  with check (exists (select 1 from public.games g where g.id = messages.game_id and g.user_id = auth.uid()));
create policy "own messages delete" on public.messages for delete to authenticated
  using (exists (select 1 from public.games g where g.id = messages.game_id and g.user_id = auth.uid()));
create index messages_game_id_created_at_idx on public.messages (game_id, created_at);

-- Profile auto-create trigger
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- updated_at trigger for games
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
create trigger games_touch_updated_at
  before update on public.games
  for each row execute function public.touch_updated_at();
