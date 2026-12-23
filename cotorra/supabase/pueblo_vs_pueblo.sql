-- ============================================================================
-- OPCIONAL · PUEBLO VS PUEBLO (puntos de la semana por municipio)
-- El juego todavía NO lo usa (RET_PVP=false). Pégalo solo cuando quieras prenderlo.
-- Se puede correr más de una vez. No guarda nombres ni teléfonos: solo pueblo, semana, puntos y partidas.
-- Prueba: select public.pueblo_sumar('Gurabo', 10); select * from public.pueblo_semana();
-- Después, en el juego: const RET_PVP=true;
-- ============================================================================
create table if not exists public.pueblo_semana_pts (
  semana   date   not null,           -- el lunes de esa semana (hora de PR)
  pueblo   text   not null,
  pts      bigint not null default 0,
  partidas int    not null default 0,
  primary key (semana, pueblo)
);
alter table public.pueblo_semana_pts enable row level security;
-- sin políticas a propósito: nadie lee ni escribe la tabla directo, solo por las funciones de abajo
revoke all on public.pueblo_semana_pts from anon, authenticated;

-- los 78 municipios, escritos igual que en el juego (RET_PUEBLOS)
create or replace function public.pueblo_ok(p text) returns boolean
language sql immutable as $$
  select p = any (array['Adjuntas','Aguada','Aguadilla','Aguas Buenas','Aibonito','Añasco','Arecibo','Arroyo','Barceloneta','Barranquitas','Bayamón','Cabo Rojo','Caguas','Camuy','Canóvanas','Carolina','Cataño','Cayey','Ceiba','Ciales','Cidra','Coamo','Comerío','Corozal','Culebra','Dorado','Fajardo','Florida','Guánica','Guayama','Guayanilla','Guaynabo','Gurabo','Hatillo','Hormigueros','Humacao','Isabela','Jayuya','Juana Díaz','Juncos','Lajas','Lares','Las Marías','Las Piedras','Loíza','Luquillo','Manatí','Maricao','Maunabo','Mayagüez','Moca','Morovis','Naguabo','Naranjito','Orocovis','Patillas','Peñuelas','Ponce','Quebradillas','Rincón','Río Grande','Sabana Grande','Salinas','San Germán','San Juan','San Lorenzo','San Sebastián','Santa Isabel','Toa Alta','Toa Baja','Trujillo Alto','Utuado','Vega Alta','Vega Baja','Vieques','Villalba','Yabucoa','Yauco']);
$$;

-- el lunes de esta semana en Puerto Rico
create or replace function public.pueblo_lunes() returns date
language sql stable as $$
  select date_trunc('week', (now() at time zone 'America/Puerto_Rico'))::date;
$$;

-- suma una partida al pueblo. El juego la llama al chocar: POST /rest/v1/rpc/pueblo_sumar {"p_pueblo":"Gurabo","p_pts":23}
create or replace function public.pueblo_sumar(p_pueblo text, p_pts int) returns void
language plpgsql security definer set search_path = public, pg_temp as $$
begin
  if not public.pueblo_ok(p_pueblo) or p_pts is null or p_pts < 1 then return; end if;
  insert into public.pueblo_semana_pts as t (semana, pueblo, pts, partidas)
  values (public.pueblo_lunes(), p_pueblo, least(p_pts, 400), 1)
  on conflict (semana, pueblo) do update
    set pts = t.pts + excluded.pts, partidas = t.partidas + 1;
end $$;

-- el ranking de esta semana: POST /rest/v1/rpc/pueblo_semana {} → [{"pueblo":"Gurabo","pts":1234,"partidas":56}, ...]
create or replace function public.pueblo_semana() returns table(pueblo text, pts bigint, partidas int)
language sql stable security definer set search_path = public, pg_temp as $$
  select pueblo, pts, partidas from public.pueblo_semana_pts
  where semana = public.pueblo_lunes()
  order by pts desc, partidas desc, pueblo
  limit 78;
$$;

revoke all on function public.pueblo_sumar(text, int) from public;
revoke all on function public.pueblo_semana() from public;
grant execute on function public.pueblo_sumar(text, int) to anon, authenticated;
grant execute on function public.pueblo_semana() to anon, authenticated;
