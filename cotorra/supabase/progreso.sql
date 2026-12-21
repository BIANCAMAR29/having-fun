-- ¡Vuela, Guayaba!: guarda el reto, la racha, el álbum y las medallas con el NOMBRE del jugador,
-- igual que el leaderboard, pa' que se vea en cualquier teléfono o browser.
-- Pégalo completo en Supabase → SQL Editor → Run. Se puede correr más de una vez sin problema.
-- Ojo: igual que el leaderboard, esto va por NOMBRE (sin login). Alguien que use tu mismo nombre
-- podría AÑADIRTE cosas al álbum, pero nunca borrarte nada: la unión solo suma, y prog_clean
-- deja pasar solo las claves que existen en el juego, fechas reales y números con tope.
-- Lo que ya está guardado se vuelve a limpiar al guardar, así que claves viejas inventadas se caen.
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

-- claves que existen en el juego. Si el juego añade algo nuevo al álbum, se añade aquí y se corre otra vez.
create or replace function public.prog_keys(grp text) returns text[]
language sql immutable as $$
  select case grp
    when 'alb'  then array['aguja','alas','alasae','alcaldia','anibal','apagonyq','artwalk','aviario','avioneta','ballena','ballenato','bandera','boa','bocina','bomba','bruja','caballos','cangrejo','canon','carey','cdor_arecibo','cdor_biobay','cdor_caguas','cdor_camuy','cdor_culebra','cdor_distrito','cdor_mayaguez','cdor_ponce','cdor_rincon','cdor_sabanera','cdor_sanjuan','cdor_yunque','ceti','chimenea','chupa','cofresi','colon','coqui','cotorra','cueva','delfin','diablo','dinocy','dorado','eco','estadio','faro','flamboyan','flamenco','fragata','fuegos','gallo','gallosb','garabato','gingy','gota','guaraguao','guau','helado','iguana','lamesa','leones','letras','limbers','luca','luma','manati','mango','mangosta','mariposas','mucaro','murcielagos','mushu','palomas','pantalla','pasofino','perlas','pinky','piscinatiti','portico','raya','sanse','sato','sereno','stormy','taino','tanque','tarzan','teatro','terribles','tibes','titi','toro','tortuga','tren','trencito','trex','troll','vejigantes','verde','zip','zumbador']
    when 'med'  then array['cien','col20','dorado','full','hard','huracan','noche','retadora','semana','trota']
    when 'maps' then array['arecibo','biobay','caguas','camuy','culebra','distrito','mayaguez','ponce','rincon','sabanera','sanjuan','yunque']
  end;
$$;

-- número seguro: si no es un entero, 0 (no se pierde el resto del guardado)
create or replace function public.prog_int(v jsonb, hi int) returns int
language sql immutable as $$
  select case when jsonb_typeof(v) = 'number' and (v::text) ~ '^\d{1,9}(\.0+)?$'
              then least((v::text)::numeric::int, hi) else 0 end;
$$;

-- fecha segura: tiene que ser una fecha real del calendario y no del futuro
create or replace function public.prog_day(v jsonb) returns text
language plpgsql immutable as $$
declare t text := v #>> '{}'; d date;
begin
  if jsonb_typeof(v) <> 'string' or t !~ '^\d{4}-\d{2}-\d{2}$' then return ''; end if;
  begin d := to_date(t,'YYYY-MM-DD'); exception when others then return ''; end;
  if to_char(d,'YYYY-MM-DD') <> t or d > current_date + 1 or d < date '2024-01-01' then return ''; end if;
  return t;
end $$;

-- limpia lo que manda el browser: solo claves del juego, cada campo se valida por separado
create or replace function public.prog_clean(p jsonb) returns jsonb
language plpgsql stable as $$
declare r jsonb := '{}'::jsonb; grp text; o jsonb; st jsonb; re jsonb;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return r; end if;
  foreach grp in array array['alb','med','maps'] loop
    o := '{}'::jsonb;
    if jsonb_typeof(p->grp) = 'object' then
      select coalesce(jsonb_object_agg(key, 1), '{}'::jsonb) into o
        from jsonb_each(p->grp) where key = any(prog_keys(grp));
    end if;
    r := r || jsonb_build_object(grp, o);
  end loop;
  st := case when jsonb_typeof(p->'streak') = 'object' then p->'streak' else '{}'::jsonb end;
  re := case when jsonb_typeof(p->'reto')   = 'object' then p->'reto'   else '{}'::jsonb end;
  r := r || jsonb_build_object('streak', jsonb_build_object('last', prog_day(st->'last'),
         'n', prog_int(st->'n', 1500), 'total', prog_int(st->'total', 100000)));
  r := r || jsonb_build_object('reto', jsonb_build_object('day', prog_day(re->'day'),
         'done', coalesce(re->'done' = 'true'::jsonb, false), 'best', prog_int(re->'best', 100000)));
  return r;
end $$;

-- guarda de un golpe (sin carreras): si dos teléfonos guardan a la vez, se unen los dos
create or replace function public.save_prog(p_name text, p_prog jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare k text := lower(btrim(p_name)); clean jsonb; nxt jsonb;
begin
  if k is null or k = '' or length(k) > 16 or p_prog is null or length(p_prog::text) > 20000 then return null; end if;
  clean := prog_clean(p_prog);
  insert into progreso as t (name_key, prog, updated_at) values (k, clean, now())
    on conflict (name_key) do update set prog = prog_merge(prog_clean(t.prog), excluded.prog), updated_at = now()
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
revoke all on function public.prog_keys(text) from public;
revoke all on function public.prog_int(jsonb, int) from public;
revoke all on function public.prog_day(jsonb) from public;
revoke all on function public.save_prog(text, jsonb) from public;
revoke all on function public.get_prog(text) from public;
grant execute on function public.save_prog(text, jsonb) to anon, authenticated;
grant execute on function public.get_prog(text) to anon, authenticated;
