-- Importación del historial del Excel.

-- Las deudas de cada persona se cuentan desde esta fecha (el historial del Excel no genera deuda).
alter table personas add column deuda_desde date;

-- De qué hoja y celda del Excel salió cada movimiento importado.
alter table movimientos add column referencia_excel text;

-- Importa todo el historial en una sola transacción: si algo falla, no se guarda nada.
-- Recibe tarjetas, personas y categorías por nombre; los ids de planes y suscripciones
-- vienen generados desde la app para poder ligar los movimientos.
create function importar_historial(datos jsonb) returns jsonb
language plpgsql security invoker as $$
declare
  n_periodos int;
  n_planes int;
  n_suscripciones int;
  n_movimientos int;
  esperados int := jsonb_array_length(datos->'movimientos');
begin
  if auth.uid() is null then
    raise exception 'Se necesita iniciar sesión';
  end if;
  if exists (select 1 from movimientos where origen = 'importado') then
    raise exception 'El historial ya se importó';
  end if;

  insert into periodos (tarjeta_id, fecha_inicio, fecha_corte, fecha_limite_pago)
  select t.id, (e->>'inicio')::date, (e->>'corte')::date, (e->>'limite')::date
  from jsonb_array_elements(datos->'periodos') e
  join tarjetas t on t.alias = e->>'tarjeta'
  on conflict (tarjeta_id, fecha_corte) do nothing;
  get diagnostics n_periodos = row_count;

  insert into planes_meses (id, tarjeta_id, persona_id, categoria_id, concepto, fecha_compra,
                            mensualidad, total_meses, primera_cuota_corte, activo)
  select (e->>'id')::uuid, t.id, p.id, c.id, e->>'concepto', (e->>'fechaCompra')::date,
         (e->>'mensualidad')::numeric, (e->>'totalMeses')::smallint,
         (e->>'primeraCuotaCorte')::date, (e->>'activo')::boolean
  from jsonb_array_elements(datos->'planes') e
  join tarjetas t on t.alias = e->>'tarjeta'
  join personas p on p.nombre = e->>'persona'
  left join categorias c on c.nombre = e->>'categoria';
  get diagnostics n_planes = row_count;

  insert into suscripciones (id, tarjeta_id, persona_id, categoria_id, concepto, monto,
                             frecuencia, dia_cargo, mes_cargo, activa)
  select (e->>'id')::uuid, t.id, p.id, c.id, e->>'concepto', (e->>'monto')::numeric,
         (e->>'frecuencia')::frecuencia_suscripcion, (e->>'diaCargo')::smallint,
         (e->>'mesCargo')::smallint, (e->>'activa')::boolean
  from jsonb_array_elements(datos->'suscripciones') e
  join tarjetas t on t.alias = e->>'tarjeta'
  join personas p on p.nombre = e->>'persona'
  left join categorias c on c.nombre = e->>'categoria';
  get diagnostics n_suscripciones = row_count;

  insert into movimientos (tarjeta_id, persona_id, categoria_id, fecha, concepto, monto, tipo,
                           periodo_id, plan_id, numero_cuota, suscripcion_id, nota,
                           revisar_en_corte, origen, referencia_excel)
  select t.id, p.id, c.id, (e->>'fecha')::date, e->>'concepto', (e->>'monto')::numeric,
         (e->>'tipo')::tipo_movimiento, pe.id, (e->>'plan')::uuid,
         (e->>'numeroCuota')::smallint, (e->>'suscripcion')::uuid, e->>'nota',
         (e->>'revisar')::boolean, 'importado', e->>'referencia'
  from jsonb_array_elements(datos->'movimientos') e
  join tarjetas t on t.alias = e->>'tarjeta'
  join personas p on p.nombre = e->>'persona'
  left join categorias c on c.nombre = e->>'categoria'
  join periodos pe on pe.tarjeta_id = t.id and pe.fecha_corte = (e->>'corte')::date;
  get diagnostics n_movimientos = row_count;

  if n_movimientos <> esperados then
    raise exception 'Se esperaban % movimientos y se prepararon %; no se guardó nada', esperados, n_movimientos;
  end if;

  -- Las deudas de Mamá, Lucero y JM arrancan en $0 hoy.
  update personas set deuda_desde = current_date where not es_titular and deuda_desde is null;

  return jsonb_build_object('periodos', n_periodos, 'planes', n_planes,
                            'suscripciones', n_suscripciones, 'movimientos', n_movimientos);
end $$;

grant execute on function importar_historial(jsonb) to authenticated;
