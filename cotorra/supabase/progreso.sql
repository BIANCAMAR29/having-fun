-- ============================================================================
-- ¡Vuela, Guayaba! · TODO el SQL del servidor (Supabase), al día: 23 de diciembre de 2026
-- Pégalo completo en el chat de Supabase o en el SQL Editor y dale Run.
-- Se puede correr más de una vez. No borra nada: ni partidas, ni récords, ni progreso, ni funciones.
-- Si Supabase avisa de algo «destructive», es solo porque las funciones de notificaciones traen la palabra
-- «delete» adentro (pa' cuando alguien apaga las notificaciones), o porque, si la lista de mapas está en una
-- regla de una tabla, la cambia por la misma regla con más mapas. Correr este SQL no borra nada.
-- Aquí no hay llaves ni contraseñas: no hacen falta.
--
-- Qué hace:
--   1. Progreso (álbum, medallas, mapas, racha, reto): pone al día la lista de cosas del juego,
--      con Luquillo, Cayey, Lares y los dos mapas que vienen: Cabo Rojo ('caborojo') y Bajo el mar ('mar').
--   2. contar_partida: le añade a su lista los mapas que le faltan (los 15 de hoy + caborojo + mar).
--      Si no, las partidas de esos mapas no se cuentan.
--   3. Notificaciones (push): la tabla push_subs y las funciones que el juego llama.
--   Al final sale una tablita que dice qué se hizo.
--   (Pueblo vs pueblo va aparte: es opcional y el juego todavía no lo usa.)
-- ============================================================================

-- apunta lo que se va haciendo pa' la tablita del final (solo en esta corrida; no crea nada que se quede)
select set_config('guayaba.resultado', '', false);
create or replace function pg_temp.guayaba_anota(paso text, resultado text) returns void
language sql as $$
  select set_config('guayaba.resultado',
    coalesce(current_setting('guayaba.resultado', true), '') || paso || chr(9) || resultado || chr(10), false);
$$;

-- ============================================================================
-- PARTE 1 · PROGRESO: guarda el reto, la racha, el álbum y las medallas con el NOMBRE del jugador
-- y un CÓDIGO secreto, pa' que se vea en cualquier teléfono o browser.
-- * La base guarda solo el sha256 del código, nunca el código.
-- * Para leer o guardar el progreso de un nombre hay que mandar ese código.
-- * Nadie lee ni escribe la tabla directo: solo por save_prog/get_prog, que validan y limpian todo.
-- * prog_keys es la lista de cosas que existen en el juego: lo que no esté aquí no se guarda.
--   Cuando el juego añade algo al álbum, se añade aquí y se corre otra vez.
-- "Bianca" y "bianca" son el mismo nombre a propósito.
-- ============================================================================

create table if not exists public.progreso (
  name_key   text primary key,
  prog       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.progreso add column if not exists clave_hash text;
-- Las filas viejas sin código (de antes del código secreto) se QUEDAN como están: no se toca nada.
-- get_prog no las enseña y save_prog no las cambia (nadie puede probar que son suyas), pero ahí siguen.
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

-- claves que existen en el juego (185 del álbum, 25 medallas, 17 mapas), sacadas del juego en vivo y de Cabo Rojo y Bajo el mar.
create or replace function public.prog_keys(grp text) returns text[]
language sql immutable as $$
  select case grp
    when 'alb'  then array[
      'aguja','alas','alasae','alcaldia','alcapurria','almojabana','anflow','anibal','apagonyq','artwalk',
      'asuncion','aviario','avioneta','ballena','ballenato','bandera','boa','bocina','bomba','bruja',
      'caballos','cangrejo','canon','carey','carrusel','cdor_arecibo','cdor_biobay','cdor_caborojo',
      'cdor_caguas','cdor_camuy','cdor_cayey','cdor_culebra','cdor_distrito','cdor_lares','cdor_luquillo',
      'cdor_mar','cdor_mayaguez','cdor_ponce','cdor_rincon','cdor_sabanera','cdor_sanjuan','cdor_yunque',
      'ceti','chillo','chimenea','chupa','cofresi','colon','coqui','cotorra','crabducida','crarco',
      'crbandera','crestrellas','crfaro','crfaronoche','crgallareta','crmariquita','crmono','crmontana',
      'crnavidad','crovni','crpuente','crsalinas','crsuerte','cueva','delfin','diablo','dinocy','dorado',
      'eco','escluz','estadio','faro','flamboyan','flamenco','frade','fragata','fuegos','gallo','gallosb',
      'garabato','gingy','gota','guaraguao','guau','helado','heladoarroz','iguana','jibaro','lamesa',
      'lechon','leones','letras','limbers','lq773','lqalcaldia','lqcangrejo','lqguagua','lqkioskos',
      'lqnavidad','lqpared','lqtinglar','lqtorre','lqyunque','lrbetances','lrcafe','lrcarrito',
      'lrfeliciano','lrgrito','lrguaraguao','lrheladeria','lrletras','lrobelisco','lrtetita','luca',
      'luma','manati','mango','mangosta','marboda','marbotella','marcarey','marchapin','marchispas',
      'marchucho','marcofresi','marcolirrubias','margusano','mariposas','marjardin','marleon','marmanati',
      'marmedialuna','marmorena','marpared','marparguerita','marparranda','marselfie','martiburon',
      'martigre','martinglar','mucaro','murcielagos','mushu','neblina','nochesj','ostiones','palomas',
      'pantalla','pasofino','pastelhoja','perlas','pinky','piragua','piscinatiti','portico','raya',
      'sanpedrito','sanse','sapo','sato','sbladra','sereno','sorullos','stormy','taino','tanque','tarzan',
      'teatro','terribles','tetas','tibes','titi','toro','tortuga','totems','tren','trencito','trex',
      'troll','vejigantes','verde','zip','zumbador']
    when 'med'  then array[
      'antojera','apelo','buffet','centenaria6','chupacabrera','cien','col20','dorado','estreno','full',
      'grito1868','guayabera','hard','huracan','mipueblo','modelito','navlarga','noche','ojo','patras',
      'retadora','semana','trasnocha','trota','vuelta']
    when 'maps' then array[
      'arecibo','biobay','caborojo','caguas','camuy','cayey','culebra','distrito','lares','luquillo',
      'mar','mayaguez','ponce','rincon','sabanera','sanjuan','yunque']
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

-- las versiones viejas sin código, save_prog(text, jsonb) y get_prog(text), NO se quitan:
-- solo se les apaga el permiso, pa' que nadie pueda leer o cambiar un progreso sin el código.
do $$
begin
  if to_regprocedure('public.save_prog(text, jsonb)') is not null then
    revoke all on function public.save_prog(text, jsonb) from public, anon, authenticated;
  end if;
  if to_regprocedure('public.get_prog(text)') is not null then
    revoke all on function public.get_prog(text) from public, anon, authenticated;
  end if;
end $$;

-- el código: 4 grupos de 4 letras/números sin 0/O/1/I. Devuelve el sha256 o null si no es válido.
create or replace function public.prog_hash(p_clave text) returns text
language sql immutable as $$
  select case when p_clave ~ '^[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$'
              then encode(sha256(convert_to(p_clave,'UTF8')),'hex') end;
$$;

-- guarda de un golpe (sin carreras). Nombre nuevo: se queda con este código.
-- Nombre con dueño: solo se une si el código es el mismo; si no, contesta {"error":"otro"} y no toca nada.
create or replace function public.save_prog(p_name text, p_clave text, p_prog jsonb) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare k text := lower(btrim(p_name)); h text := prog_hash(p_clave); clean jsonb; nxt jsonb;
begin
  if k is null or k = '' or length(k) > 16 or h is null
     or p_prog is null or length(p_prog::text) > 20000 then return null; end if;
  clean := prog_clean(p_prog);
  insert into progreso as t (name_key, clave_hash, prog, updated_at) values (k, h, clean, now())
    on conflict (name_key) do update set prog = prog_merge(prog_clean(t.prog), excluded.prog), updated_at = now()
    where t.clave_hash = h
    returning prog into nxt;
  if nxt is null then return '{"error":"otro"}'::jsonb; end if;
  return nxt;
end $$;

-- lee solo con el código correcto; si no, null (no dice nada del progreso de nadie)
create or replace function public.get_prog(p_name text, p_clave text) returns jsonb
language sql stable security definer set search_path = public, pg_temp as $$
  select prog from progreso where name_key = lower(btrim(p_name)) and clave_hash = prog_hash(p_clave);
$$;

-- Postgres le da EXECUTE a PUBLIC por defecto: se lo quito y solo lo tienen anon/authenticated
revoke all on function public.prog_merge(jsonb, jsonb) from public;
revoke all on function public.prog_clean(jsonb) from public;
revoke all on function public.prog_keys(text) from public;
revoke all on function public.prog_int(jsonb, int) from public;
revoke all on function public.prog_day(jsonb) from public;
revoke all on function public.prog_hash(text) from public;
revoke all on function public.save_prog(text, text, jsonb) from public;
revoke all on function public.get_prog(text, text) from public;
grant execute on function public.save_prog(text, text, jsonb) to anon, authenticated;
grant execute on function public.get_prog(text, text) to anon, authenticated;

select pg_temp.guayaba_anota('Progreso', 'listo: ' || cardinality(public.prog_keys('alb')) || ' cosas del álbum, '
       || cardinality(public.prog_keys('med')) || ' medallas, ' || cardinality(public.prog_keys('maps')) || ' mapas. '
       || (select count(*) from public.progreso) || ' jugadores guardados, sin tocar.');

-- ============================================================================
-- PARTE 2 · CONTAR PARTIDAS: contar_partida tiene una lista fija de mapas. Un mapa que no esté
-- en la lista pierde sus partidas sin avisar (eso le pasó a Arecibo, Distrito, Mayagüez y Sabanera).
-- Esto lee la función que ya está en Supabase, le añade a SU lista los mapas que falten y la vuelve
-- a guardar igualita, con su misma tabla. No toca las partidas ya contadas.
-- Si la lista está en una regla de la tabla (check) o en un tipo (enum), también la pone al día.
-- Si contar_partida no existe todavía, la crea con una tabla nueva, public.partidas.
-- ============================================================================
do $guayaba$
declare
  mapas text[] := array['arecibo','biobay','caborojo','caguas','camuy','cayey','culebra','distrito','lares','luquillo','mar','mayaguez','ponce','rincon','sabanera','sanjuan','yunque'];
  m text; f record; c record; e record; def text; nuevo text; faltan text[]; hay_lista boolean := false;
begin
  -- a) la función
  for f in select p.oid from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where n.nspname = 'public' and p.proname = 'contar_partida' loop
    def := pg_get_functiondef(f.oid);
    nuevo := def; faltan := '{}';
    if def ~ '''yunque''' or def ~ '[{,|(]yunque[,}|)]' then
      hay_lista := true;
      foreach m in array mapas loop
        if m <> 'yunque' and position('''' || m || '''' in def) = 0 and def !~ ('[{,|(]' || m || '[,}|)]') then
          -- 'yunque' en una lista: ('yunque',...) / ['yunque',...] / ,'yunque'  ->  se pone el mapa nuevo antes
          nuevo := regexp_replace(nuevo, '([\[(,]\s*)''yunque''(::text)?', '\1''' || m || '''\2, ''yunque''\2', 'g');
          -- lista dentro de un texto: '{yunque,sanjuan}'  o  '^(yunque|sanjuan)$'
          nuevo := regexp_replace(nuevo, '([{,])yunque([,}])', '\1' || m || ',yunque\2', 'g');
          nuevo := regexp_replace(nuevo, '([(|])yunque([|)])', '\1' || m || '|yunque\2', 'g');
          faltan := faltan || m;
        end if;
      end loop;
      if cardinality(faltan) = 0 then
        perform pg_temp.guayaba_anota('contar_partida', 'ya tenía todos los mapas');
      else
        begin
          if nuevo = def then raise exception 'la lista no tiene la forma que conozco'; end if;
          execute nuevo;
          -- se comprueba otra vez, leyendo la función ya guardada
          def := pg_get_functiondef(f.oid);
          foreach m in array faltan loop
            if position('''' || m || '''' in def) = 0 and def !~ ('[{,|(]' || m || '[,}|)]') then
              raise exception 'no quedó %', m;
            end if;
          end loop;
          perform pg_temp.guayaba_anota('contar_partida', 'añadí: ' || array_to_string(faltan, ', '));
        exception when others then
          perform pg_temp.guayaba_anota('contar_partida', 'NO PUDE cambiarla (' || sqlerrm || '). Faltan: ' || array_to_string(faltan, ', ')
                  || '. Pídele al chat de Supabase que los añada a la lista de mapas de contar_partida.');
        end;
      end if;
    end if;
  end loop;

  -- b) reglas (check) de tablas que tengan la lista de mapas
  for c in select con.conrelid::regclass as tabla, con.conname, pg_get_constraintdef(con.oid) as def
           from pg_constraint con join pg_namespace n on n.oid = con.connamespace
           where n.nspname = 'public' and con.contype = 'c' and pg_get_constraintdef(con.oid) ~ '''yunque''' loop
    hay_lista := true;
    nuevo := c.def; faltan := '{}';
    foreach m in array mapas loop
      if m <> 'yunque' and position('''' || m || '''' in c.def) = 0 then
        nuevo := regexp_replace(nuevo, '([\[(,]\s*)''yunque''(::text)?', '\1''' || m || '''\2, ''yunque''\2', 'g');
        faltan := faltan || m;
      end if;
    end loop;
    if cardinality(faltan) > 0 then
      begin
        execute format('alter table %s drop constraint %I, add constraint %I %s', c.tabla, c.conname, c.conname, nuevo);
        perform pg_temp.guayaba_anota('regla ' || c.conname || ' de ' || c.tabla, 'añadí: ' || array_to_string(faltan, ', '));
      exception when others then
        perform pg_temp.guayaba_anota('regla ' || c.conname || ' de ' || c.tabla, 'NO PUDE cambiarla (' || sqlerrm || ')');
      end;
    else
      perform pg_temp.guayaba_anota('regla ' || c.conname || ' de ' || c.tabla, 'ya tenía todos los mapas');
    end if;
  end loop;

  -- c) tipos enum que tengan 'yunque'
  for e in select distinct en.enumtypid::regtype as tipo from pg_enum en where en.enumlabel = 'yunque' loop
    hay_lista := true;
    faltan := '{}';
    foreach m in array mapas loop
      if not exists (select 1 from pg_enum x where x.enumtypid = e.tipo::oid and x.enumlabel = m) then
        execute format('alter type %s add value if not exists %L', e.tipo, m);
        faltan := faltan || m;
      end if;
    end loop;
    if cardinality(faltan) > 0 then
      perform pg_temp.guayaba_anota('tipo ' || e.tipo, 'añadí: ' || array_to_string(faltan, ', '));
    else
      perform pg_temp.guayaba_anota('tipo ' || e.tipo, 'ya tenía todos los mapas');
    end if;
  end loop;

  -- d) si contar_partida no existe, se crea (tabla nueva public.partidas)
  if not exists (select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
                 where n.nspname = 'public' and p.proname = 'contar_partida') then
    create table if not exists public.partidas (
      id         bigint generated always as identity primary key,
      mapa       text not null,
      nivel      text not null,
      pts        int  not null default 0,
      created_at timestamptz not null default now()
    );
    alter table public.partidas enable row level security;
    revoke all on public.partidas from anon, authenticated;
    execute format($f$
      create function public.contar_partida(p_mapa text, p_nivel text, p_pts int) returns void
      language sql security definer set search_path = public, pg_temp as $b$
        insert into public.partidas (mapa, nivel, pts)
        select p_mapa, p_nivel, least(greatest(coalesce(p_pts, 0), 0), 100000)
        where p_mapa = any (%L::text[]) and p_nivel in ('easy', 'medium', 'hard', 'hurricane');
      $b$$f$, mapas);
    revoke all on function public.contar_partida(text, text, int) from public;
    grant execute on function public.contar_partida(text, text, int) to anon, authenticated;
    perform pg_temp.guayaba_anota('contar_partida', 'no existía: la creé con la tabla public.partidas y los ' || cardinality(mapas) || ' mapas');
  elsif not hay_lista then
    perform pg_temp.guayaba_anota('contar_partida', 'existe pero no encontré su lista de mapas (no dice ''yunque''). Puede que acepte cualquier mapa. '
            || 'Pregúntale al chat de Supabase si caborojo y mar se van a contar.');
  end if;
end
$guayaba$;

-- ============================================================================
-- PARTE 3 · NOTIFICACIONES (push). El juego ya llama push_subscribe, push_unsubscribe y push_opened.
-- * push_subs guarda los teléfonos que dijeron que sí. Nadie la puede leer desde el juego.
-- * El juego solo puede añadir o refrescar un teléfono, y borrarlo si sabe su dirección completa.
-- * Las llaves (VAPID privada, service_role) van en Supabase → Edge Functions → Secrets, NUNCA aquí.
-- ============================================================================
-- teléfonos suscritos
create table if not exists public.push_subs (
  id          bigint generated always as identity primary key,
  endpoint    text not null unique,
  p256dh      text not null,
  auth        text not null,
  player_id   text,
  name        text,
  place       text,
  mode        text,
  locale      text,
  tz          text,
  platform    text,
  standalone  boolean,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  last_sent_at timestamptz,
  fail_count  int not null default 0
);
create index if not exists push_subs_place_idx on public.push_subs (place);
create index if not exists push_subs_platform_idx on public.push_subs (platform);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;
-- (sin políticas a propósito: desde el juego no se puede tocar directo; la Edge Function usa service_role)

-- cuántas veces abrieron el juego desde una notificación
create table if not exists public.push_opens (
  id  bigint generated always as identity primary key,
  tag text,
  at  timestamptz not null default now()
);
alter table public.push_opens enable row level security;
revoke all on public.push_opens from anon, authenticated;

-- añade o refresca un teléfono
create or replace function public.push_subscribe(p jsonb)
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  ep  text := p->>'endpoint';
  k1  text := p->>'p256dh';
  k2  text := p->>'auth';
  old text := p->>'old_endpoint';
begin
  -- solo servicios de push reales (así la Edge Function nunca manda a una dirección cualquiera)
  if ep is null or length(ep) > 1024 or ep !~ '^https://(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[a-z0-9.-]+\.notify\.windows\.com|[a-z0-9.-]+\.push\.apple\.com)/' then
    raise exception 'bad endpoint';
  end if;
  if k1 is null or k2 is null or length(k1) > 200 or length(k2) > 100
     or k1 !~ '^[A-Za-z0-9_-]+=*$' or k2 !~ '^[A-Za-z0-9_-]+=*$' then
    raise exception 'bad keys';
  end if;
  if old is not null and old <> ep then
    delete from push_subs where endpoint = old;
  end if;
  insert into push_subs (endpoint, p256dh, auth, player_id, name, place, mode, locale, tz, platform, standalone)
  values (ep, k1, k2,
          left(p->>'player_id', 64), left(p->>'name', 16), left(p->>'place', 24), left(p->>'mode', 16),
          left(p->>'locale', 35), left(p->>'tz', 64), left(p->>'platform', 10), (p->>'standalone')::boolean)
  on conflict (endpoint) do update set
    p256dh     = excluded.p256dh,
    auth       = excluded.auth,
    player_id  = coalesce(excluded.player_id, push_subs.player_id),
    name       = coalesce(excluded.name, push_subs.name),
    place      = coalesce(excluded.place, push_subs.place),
    mode       = coalesce(excluded.mode, push_subs.mode),
    locale     = coalesce(excluded.locale, push_subs.locale),
    tz         = coalesce(excluded.tz, push_subs.tz),
    platform   = coalesce(excluded.platform, push_subs.platform),
    standalone = coalesce(excluded.standalone, push_subs.standalone),
    updated_at = now(),
    fail_count = 0;
end $$;

-- quita un teléfono (hace falta la dirección exacta)
create or replace function public.push_unsubscribe(p_endpoint text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$ delete from push_subs where endpoint = p_endpoint; $$;

-- cuenta una abierta desde una notificación
create or replace function public.push_opened(p_tag text)
returns void
language sql
security definer
set search_path = public, pg_temp
as $$ insert into push_opens (tag) values (left(coalesce(p_tag, ''), 32)); $$;

revoke all on function public.push_subscribe(jsonb)   from public;
revoke all on function public.push_unsubscribe(text)  from public;
revoke all on function public.push_opened(text)       from public;
grant execute on function public.push_subscribe(jsonb)  to anon, authenticated;
grant execute on function public.push_unsubscribe(text) to anon, authenticated;
grant execute on function public.push_opened(text)      to anon, authenticated;

select pg_temp.guayaba_anota('Notificaciones', 'listo: push_subs, push_opens y sus 3 funciones');

-- ============================================================================
-- RESULTADO: lo que se hizo
-- ============================================================================
select split_part(l, chr(9), 1) as paso, split_part(l, chr(9), 2) as resultado
from regexp_split_to_table(current_setting('guayaba.resultado', true), chr(10)) with ordinality as t(l, n)
where l <> '' order by n;
