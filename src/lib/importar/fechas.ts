/** Fechas como texto "AAAA-MM-DD", sin zonas horarias. */

function diasDelMes(anio: number, mes: number) {
  return new Date(Date.UTC(anio, mes, 0)).getUTCDate(); // mes 1-12
}

export function fecha(anio: number, mes: number, dia: number) {
  // Normaliza el mes (permite 0 o 13) y recorta el día al último del mes.
  const d = new Date(Date.UTC(anio, mes - 1, 1));
  const a = d.getUTCFullYear();
  const m = d.getUTCMonth() + 1;
  const dd = Math.min(dia, diasDelMes(a, m));
  return `${a}-${String(m).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
}

export function sumarDias(iso: string, dias: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

/** Fechas del periodo que corta en el mes "AAAA-MM" para una tarjeta. */
export function fechasPeriodo(periodo: string, diaCorte: number, diaLimite: number) {
  const [a, m] = periodo.split("-").map(Number);
  const corte = fecha(a, m, diaCorte);
  const inicio = sumarDias(fecha(a, m - 1, diaCorte), 1);
  const limite = fecha(a, m + 1, diaLimite);
  return { inicio, corte, limite };
}

export function sumarMeses(periodo: string, n: number) {
  const [a, m] = periodo.split("-").map(Number);
  return fecha(a, m + n, 1).slice(0, 7);
}
