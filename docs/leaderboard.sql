-- Shared boards for Turbo Dash: Sunbird (optional).
--
-- The game works without this. Run it once in the Supabase SQL editor of the project the first game already uses, and the
-- time trial and Endless Dash boards switch themselves on. It adds one table and one function and does not touch the
-- first game's leaderboard.
--
-- Boards: 'dash' (points, high is good) and 'trial:<world>' (seconds, low is good).
-- One row per nickname per board: a new result only replaces a worse one.

create table if not exists public.sunbird_scores (
  id         bigint generated always as identity primary key,
  board      text        not null check (board ~ '^(dash|trial:(pwani|nyika|jiji|ziwa|moto|kilele|nyota))$'),
  nickname   text        not null check (char_length(nickname) between 1 and 12),
  value      numeric(12, 3) not null check (value > 0),
  car        text        not null default 'farasi' check (car in ('farasi','swala','kifaru','tembo','duma','nganya','heroe','kivuli','yai')),
  created_at timestamptz not null default now()
);
create unique index if not exists sunbird_scores_one_each on public.sunbird_scores (board, lower(nickname));
create index        if not exists sunbird_scores_order    on public.sunbird_scores (board, value);

-- Anyone may read the boards. Nobody may write to the table directly: results go through the function below.
alter table public.sunbird_scores enable row level security;
drop policy if exists "boards are public" on public.sunbird_scores;
create policy "boards are public" on public.sunbird_scores for select to anon, authenticated using (true);
revoke all on public.sunbird_scores from anon, authenticated;
grant select on public.sunbird_scores to anon, authenticated;

create or replace function public.sunbird_submit(p_board text, p_nickname text, p_value numeric, p_car text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  nick text := btrim(regexp_replace(coalesce(p_nickname, ''), '[^[:alnum:] ._-]', '', 'g'));
begin
  nick := left(nick, 12);
  if nick = '' then return; end if;
  if p_board !~ '^(dash|trial:(pwani|nyika|jiji|ziwa|moto|kilele|nyota))$' then return; end if;
  -- results nobody could really drive are ignored
  if p_board = 'dash' and (p_value < 10 or p_value > 5000000) then return; end if;
  if p_board <> 'dash' and (p_value < 25 or p_value > 600) then return; end if;
  if p_car not in ('farasi','swala','kifaru','tembo','duma','nganya','heroe','kivuli','yai') then p_car := 'farasi'; end if;

  insert into public.sunbird_scores as s (board, nickname, value, car)
  values (p_board, nick, p_value, p_car)
  on conflict (board, lower(nickname)) do update
    set value = excluded.value, car = excluded.car, nickname = excluded.nickname, created_at = now()
    where (s.board = 'dash' and excluded.value > s.value) or (s.board <> 'dash' and excluded.value < s.value);

  -- keep each board to its best 5000
  delete from public.sunbird_scores d
  where d.board = p_board and d.id not in (
    select t.id from public.sunbird_scores t where t.board = p_board
    order by case when p_board = 'dash' then -t.value else t.value end limit 5000);
end;
$$;
revoke all on function public.sunbird_submit(text, text, numeric, text) from public;
grant execute on function public.sunbird_submit(text, text, numeric, text) to anon, authenticated;

-- To remove everything again:
--   drop function public.sunbird_submit(text, text, numeric, text);
--   drop table public.sunbird_scores;
