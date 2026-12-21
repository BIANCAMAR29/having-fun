-- ¡Vuela, Guayaba!: guarda el reto, la racha, el álbum y las medallas con el NOMBRE del jugador,
-- igual que el leaderboard, pa' que se vea en cualquier teléfono o browser.
-- Pégalo completo en Supabase → SQL Editor → Run. Se puede correr más de una vez sin problema.
-- Ojo: igual que el leaderboard, esto va por NOMBRE (sin login). Alguien que use tu mismo nombre
-- podría AÑADIRTE cosas al álbum, pero nunca borrarte nada: la unión solo suma, y prog_clean
-- deja pasar solo las llaves del juego, con fechas válidas y números con tope.
-- "Bianca" y "bianca" son el mismo jugador a propósito.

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

-- limpia lo que manda el browser: solo las llaves que el juego usa, valores chiquitos y con límites
create or replace function public.prog_clean(p jsonb) returns jsonb
language plpgsql immutable as $$
declare r jsonb := '{}'::jsonb; grp text; o jsonb; k text; st jsonb; re jsonb; d text;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return r; end if;
  foreach grp in array array['alb','med','maps'] loop
    o := '{}'::jsonb;
    if jsonb_typeof(p->grp) = 'object' then
      for k in select key from jsonb_each(p->grp) limit 300 loop
        if length(k) <= 40 then o := o || jsonb_build_object(k, 1); end if;
      end loop;
    end if;
    r := r || jsonb_build_object(grp, o);
  end loop;
  st := coalesce(p->'streak','{}'::jsonb); re := coalesce(p->'reto','{}'::jsonb);
  d := st->>'last'; if d !~ '^\d{4}-\d{2}-\d{2}$' or d > to_char(now() + interval '1 day','YYYY-MM-DD') then d := ''; end if;
  r := r || jsonb_build_object('streak', jsonb_build_object('last', d,
         'n', least(greatest(coalesce((st->>'n')::int,0),0),400),
         'total', least(greatest(coalesce((st->>'total')::int,0),0),100000)));
  d := re->>'day'; if d !~ '^\d{4}-\d{2}-\d{2}$' or d > to_char(now() + interval '1 day','YYYY-MM-DD') then d := ''; end if;
  r := r || jsonb_build_object('reto', jsonb_build_object('day', d,
         'done', coalesce((re->>'done')::boolean,false),
         'best', least(greatest(coalesce((re->>'best')::int,0),0),100000)));
  return r;
exception when others then return '{}'::jsonb;
end $$;

-- guarda de un golpe (sin carreras): si dos teléfonos guardan a la vez, se unen los dos
create or replace function public.save_prog(p_name text, p_prog jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text := lower(btrim(p_name)); clean jsonb; nxt jsonb;
begin
  if k is null or k = '' or length(k) > 16 or p_prog is null or length(p_prog::text) > 20000 then return null; end if;
  clean := prog_clean(p_prog);
  insert into progreso as t (name_key, prog, updated_at) values (k, clean, now())
    on conflict (name_key) do update set prog = prog_merge(t.prog, excluded.prog), updated_at = now()
    returning prog into nxt;
  return nxt;
end $$;

create or replace function public.get_prog(p_name text) returns jsonb
language sql security definer set search_path = public as $$
  select prog from progreso where name_key = lower(btrim(p_name));
$$;

-- Postgres le da EXECUTE a PUBLIC por defecto: se lo quito y solo lo tienen anon/authenticated
revoke all on function public.prog_merge(jsonb, jsonb) from public;
revoke all on function public.prog_clean(jsonb) from public;
revoke all on function public.save_prog(text, jsonb) from public;
revoke all on function public.get_prog(text) from public;
grant execute on function public.save_prog(text, jsonb) to anon, authenticated;
grant execute on function public.get_prog(text) to anon, authenticated;
