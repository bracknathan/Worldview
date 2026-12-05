-- Worldview: Supabase schema for the friends test.
-- Paste into Supabase dashboard > SQL Editor > New query > Run. Safe to run once.

-- Every change of an answer is one row (append-only log).
-- answer: yes | no | undecided | not_interested | cleared (answer taken back or "Start over")
create table if not exists public.answers (
  id          bigint generated always as identity primary key,
  user_id     uuid not null default auth.uid() references auth.users(id) on delete cascade,
  card_id     text not null,
  answer      text not null check (answer in ('yes','no','undecided','not_interested','cleared')),
  answered_at timestamptz not null,           -- time in the browser
  created_at  timestamptz not null default now(),
  build       text                            -- game version (commit), cards can change between versions
);
create index if not exists answers_user_card on public.answers (user_id, card_id, answered_at desc);

alter table public.answers enable row level security;

-- Anonymous players have the role "authenticated". They can only add and read their own rows.
create policy "insert own answers" on public.answers
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "read own answers" on public.answers
  for select to authenticated using (user_id = (select auth.uid()));

-- Current answer per player and card (for analysis in the dashboard).
create or replace view public.latest_answers with (security_invoker = true) as
  select distinct on (user_id, card_id) user_id, card_id, answer, answered_at
  from public.answers
  order by user_id, card_id, answered_at desc, id desc;

-- Comments: per card (verdict cards and reason cards) a list of threads.
-- A thread is a comment with parent_id null; a reply has parent_id = the thread's id.
create table if not exists public.comments (
  id         bigint generated always as identity primary key,
  card_id    text not null,
  parent_id  bigint references public.comments(id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists comments_card on public.comments (card_id, created_at);

alter table public.comments enable row level security;

-- Everyone can read all comments; players can only post and delete their own.
create policy "read comments" on public.comments
  for select to anon, authenticated using (true);
create policy "post own comments" on public.comments
  for insert to authenticated with check (user_id = (select auth.uid()));
create policy "delete own comments" on public.comments
  for delete to authenticated using (user_id = (select auth.uid()));

-- Table access for the API roles (newer Supabase projects do not grant this automatically).
grant usage on schema public to anon, authenticated;
grant select, insert on public.answers to authenticated;
grant select on public.latest_answers to authenticated;
grant select on public.comments to anon, authenticated;
grant insert, delete on public.comments to authenticated;
