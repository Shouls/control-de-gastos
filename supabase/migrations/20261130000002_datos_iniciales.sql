-- Crea los datos iniciales para el usuario que inicia sesión, solo si aún no tiene tarjetas.
-- La app la llama al entrar; volver a llamarla no duplica nada.
create function inicializar_datos() returns void
language plpgsql security invoker as $$
declare
  bbva uuid;
  nu uuid;
begin
  if auth.uid() is null then
    raise exception 'Se necesita iniciar sesión';
  end if;
  if exists (select 1 from tarjetas where usuario_id = auth.uid()) then
    return;
  end if;

  insert into bancos (nombre) values ('BBVA') returning id into bbva;
  insert into bancos (nombre) values ('Nu') returning id into nu;

  -- Fecha límite de AZUL y DORADA: entre el 12 y el 14; se usa el 12 por defecto
  -- y cada periodo se puede ajustar con la del estado de cuenta.
  insert into tarjetas (banco_id, alias, color, limite_credito, dia_corte, dia_limite_pago) values
    (bbva, 'AZUL',   '#2563eb', 34000, 24, 12),
    (bbva, 'DORADA', '#ca8a04', 49000, 22, 12),
    (nu,   'MORADA', '#7c3aed', 25000, 28, 8);

  insert into personas (nombre, es_titular) values
    ('Rafa', true), ('Mamá', false), ('Lucero', false), ('JM', false);

  insert into categorias (nombre, orden) values
    ('Súper y despensa', 1),
    ('Restaurantes y antojos', 2),
    ('Transporte y gasolina', 3),
    ('Suscripciones', 4),
    ('Servicios de casa', 5),
    ('Salud', 6),
    ('Compras en línea', 7),
    ('Ropa y personal', 8),
    ('Hogar', 9),
    ('Entretenimiento', 10),
    ('Otros', 11);
end $$;

grant execute on function inicializar_datos() to authenticated;
