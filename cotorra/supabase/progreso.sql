-- ¡Vuela, Guayaba!: guarda el reto, la racha, el álbum y las medallas con el NOMBRE del jugador,
-- igual que el leaderboard, pa' que se vea en cualquier teléfono o browser.
-- Pégalo completo en Supabase → SQL Editor → Run. Se puede correr más de una vez sin problema.

create table if not exists public.progreso (
  name_key   text primary key,
  prog       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.progreso enable row level security;
-- nadie lee ni escribe la tabla directo: solo por las dos funciones de abajo
revoke all on public.progreso from anon, authenticated;

-- une dos progresos sin borrar nada: lo encontrado se queda encontrado, el reto cumplido se queda cumplido
create or replace function public.prog_merge(a jsonb, b jsonb) returns jsonb
language plpgsql immutable as $$
declare r jsonb; ra jsonb; rb jsonb; sa jsonb; sb jsonb; st jsonb; re jsonb;
begin
  a := coalesce(a,'{}'::jsonb); b := coalesce(b,'{}'::jsonb);
  r := a || b;
  r := jsonb_set(r,'{alb}', coalesce(a->'alb','{}'::jsonb) || coalesce(b->'alb','{}'::jsonb));
  r := jsonb_set(r,'{med}', coalesce(a->'med','{}'::jsonb) || coalesce(b->'med','{}'::jsonb));
  r := jsonb_set(r,'{maps}',coalesce(a->'maps','{}'::jsonb) || coalesce(b->'maps','{}'::jsonb));
  ra := coalesce(a->'reto','{}'::jsonb); rb := coalesce(b->'reto','{}'::jsonb);
  if coalesce(rb->>'day','') > coalesce(ra->>'day','') then re := rb;
  elsif coalesce(ra->>'day','') > coalesce(rb->>'day','') then re := ra;
  else re := jsonb_build_object('day',ra->>'day',
         'done',coalesce((ra->>'done')::boolean,false) or coalesce((rb->>'done')::boolean,false),
         'best',greatest(coalesce((ra->>'best')::numeric,0),coalesce((rb->>'best')::numeric,0)));
  end if;
  r := jsonb_set(r,'{reto}',re);
  sa := coalesce(a->'streak','{}'::jsonb); sb := coalesce(b->'streak','{}'::jsonb);
  if coalesce(sb->>'last','') > coalesce(sa->>'last','') then st := sb;
  elsif coalesce(sa->>'last','') > coalesce(sb->>'last','') then st := sa;
  else st := sa || jsonb_build_object('n',greatest(coalesce((sa->>'n')::numeric,0),coalesce((sb->>'n')::numeric,0)));
  end if;
  st := st || jsonb_build_object('total',greatest(coalesce((sa->>'total')::numeric,0),coalesce((sb->>'total')::numeric,0)));
  r := jsonb_set(r,'{streak}',st);
  return r;
end $$;

create or replace function public.save_prog(p_name text, p_prog jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text := lower(btrim(p_name)); cur jsonb; nxt jsonb;
begin
  if k is null or k = '' or length(k) > 16 or p_prog is null or length(p_prog::text) > 20000 then return null; end if;
  select prog into cur from progreso where name_key = k for update;
  nxt := prog_merge(cur, p_prog);
  insert into progreso(name_key, prog, updated_at) values (k, nxt, now())
    on conflict (name_key) do update set prog = excluded.prog, updated_at = now();
  return nxt;
end $$;

create or replace function public.get_prog(p_name text) returns jsonb
language sql security definer set search_path = public as $$
  select prog from progreso where name_key = lower(btrim(p_name));
$$;

grant execute on function public.save_prog(text, jsonb) to anon;
grant execute on function public.get_prog(text) to anon;
