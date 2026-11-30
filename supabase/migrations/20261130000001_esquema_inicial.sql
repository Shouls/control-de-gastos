-- Esquema inicial de Control de gastos.
-- Cada fila pertenece a un usuario (usuario_id) y las reglas de acceso (RLS)
-- hacen que cada quien solo vea y modifique sus propios datos.
-- Los montos siempre se guardan en positivo; el tipo de movimiento decide si suma o resta.

create type tipo_movimiento as enum (
  'compra',          -- gasto normal
  'cuota_meses',     -- mensualidad de un plan a meses
  'suscripcion',     -- cargo de una suscripción
  'pago_tarjeta',    -- pago al banco
  'abono_persona',   -- abono de alguien que te debe (Mamá, Lucero, JM)
  'devolucion',
  'bonificacion',
  'intereses',
  'iva',
  'ajuste'
);

create type origen_movimiento as enum ('manual', 'importado', 'automatico');
create type frecuencia_suscripcion as enum ('mensual', 'anual');

-- Signo de cada tipo: +1 aumenta lo que se debe a la tarjeta, -1 lo reduce.
create function signo_movimiento(t tipo_movimiento) returns integer
language sql immutable as $$
  select case when t in ('pago_tarjeta', 'abono_persona', 'devolucion', 'bonificacion') then -1 else 1 end
$$;

create table bancos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  nombre text not null,
  unique (usuario_id, nombre)
);

create table tarjetas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  banco_id uuid not null references bancos on delete restrict,
  alias text not null,                         -- AZUL, DORADA, MORADA
  color text not null default '#64748b',       -- color para mostrarla en la app
  limite_credito numeric(12,2) not null check (limite_credito >= 0),
  dia_corte smallint not null check (dia_corte between 1 and 31),
  dia_limite_pago smallint not null check (dia_limite_pago between 1 and 31), -- del mes siguiente al corte
  activa boolean not null default true,
  unique (usuario_id, alias)
);

create table personas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  nombre text not null,
  es_titular boolean not null default false,   -- true solo para Rafa
  unique (usuario_id, nombre)
);

create table categorias (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  nombre text not null,
  orden smallint not null default 0,
  unique (usuario_id, nombre)
);

-- Un periodo = lo que antes era una hoja del Excel, por tarjeta.
create table periodos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  tarjeta_id uuid not null references tarjetas on delete cascade,
  fecha_inicio date not null,
  fecha_corte date not null,
  fecha_limite_pago date not null,             -- editable con la del estado de cuenta
  saldo_estado_cuenta numeric(12,2),           -- opcional, para comparar con el banco
  check (fecha_inicio <= fecha_corte and fecha_corte < fecha_limite_pago),
  unique (tarjeta_id, fecha_corte)
);

create table planes_meses (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  tarjeta_id uuid not null references tarjetas on delete restrict,
  persona_id uuid not null references personas on delete restrict,
  categoria_id uuid references categorias on delete set null,
  concepto text not null,
  fecha_compra date not null,
  mensualidad numeric(12,2) not null check (mensualidad > 0),  -- el monto que se paga cada mes
  total_meses smallint not null check (total_meses > 0),
  primera_cuota_corte date not null,           -- fecha de corte donde cae la cuota 1
  activo boolean not null default true
);

create table suscripciones (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  tarjeta_id uuid not null references tarjetas on delete restrict,
  persona_id uuid not null references personas on delete restrict,
  categoria_id uuid references categorias on delete set null,
  concepto text not null,
  monto numeric(12,2) not null check (monto > 0),
  frecuencia frecuencia_suscripcion not null,
  dia_cargo smallint not null check (dia_cargo between 1 and 31),
  mes_cargo smallint check (mes_cargo between 1 and 12),  -- solo para anuales
  activa boolean not null default true,
  check (frecuencia = 'mensual' or mes_cargo is not null)
);

create table movimientos (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  tarjeta_id uuid not null references tarjetas on delete restrict,
  persona_id uuid not null references personas on delete restrict,
  categoria_id uuid references categorias on delete set null,
  fecha date not null,
  concepto text not null,
  monto numeric(12,2) not null check (monto >= 0),
  tipo tipo_movimiento not null,
  -- Periodo al que se aplica. Un abono hecho antes de la fecha límite del
  -- periodo anterior se aplica a ese periodo anterior (lo calcula la app).
  periodo_id uuid references periodos on delete set null,
  plan_id uuid references planes_meses on delete cascade,
  numero_cuota smallint,
  suscripcion_id uuid references suscripciones on delete set null,
  nota text,
  revisar_en_corte boolean not null default false,
  origen origen_movimiento not null default 'manual',
  creado_en timestamptz not null default now(),
  check ((plan_id is null) = (numero_cuota is null))
);

create index movimientos_tarjeta_fecha on movimientos (tarjeta_id, fecha);
create index movimientos_periodo on movimientos (periodo_id);
create index movimientos_persona on movimientos (persona_id);

-- Deudas que no pasan por una tarjeta (lo que estaba en "DEUDA A RAFAEL").
create table deudas_externas (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null default auth.uid() references auth.users on delete cascade,
  persona_id uuid not null references personas on delete restrict,
  fecha date,
  concepto text not null,
  monto numeric(12,2) not null check (monto >= 0),
  es_abono boolean not null default false,
  creado_en timestamptz not null default now()
);

-- Reglas de acceso: cada usuario solo ve lo suyo.
do $$
declare t text;
begin
  foreach t in array array['bancos','tarjetas','personas','categorias','periodos',
                           'planes_meses','suscripciones','movimientos','deudas_externas']
  loop
    execute format('alter table %I enable row level security', t);
    execute format(
      'create policy "solo el dueño" on %I for all to authenticated
         using (usuario_id = (select auth.uid()))
         with check (usuario_id = (select auth.uid()))', t);
  end loop;
end $$;
