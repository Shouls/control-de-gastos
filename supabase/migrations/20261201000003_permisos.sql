-- Permisos para el rol "authenticated" (quien inició sesión).
-- Los proyectos nuevos de Supabase ya no dan acceso automático a las tablas
-- creadas por SQL, así que hay que darlo explícitamente. Las reglas RLS siguen
-- limitando cada fila a su dueño. El rol "anon" (sin sesión) no recibe nada.

grant usage on schema public to authenticated;

grant select, insert, update, delete on
  bancos, tarjetas, personas, categorias, periodos,
  planes_meses, suscripciones, movimientos, deudas_externas
to authenticated;

grant execute on function signo_movimiento(tipo_movimiento) to authenticated;
grant execute on function inicializar_datos() to authenticated;

-- Las tablas que se creen en migraciones futuras quedan con el mismo acceso.
alter default privileges in schema public
  grant select, insert, update, delete on tables to authenticated;
alter default privileges in schema public
  grant execute on functions to authenticated;
