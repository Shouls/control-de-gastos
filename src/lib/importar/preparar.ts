import ExcelJS from "exceljs";
import { randomUUID } from "node:crypto";
import { leerExcel, type Alias } from "./leer-excel";
import { clasificar, type ConfTarjeta } from "./clasificar";

/** Lee el archivo, clasifica todo y arma el resumen y los datos para importar_historial(). */
export async function prepararImportacion(archivo: ArrayBuffer, tarjetas: Record<Alias, ConfTarjeta>) {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(archivo);
  const { filas, saldos, hojasIgnoradas } = leerExcel(libro);
  const r = clasificar(filas, saldos, tarjetas);

  const idPlan = new Map(r.planes.map((p) => [p.clave, randomUUID()]));
  const idSusc = new Map(r.suscripciones.map((s) => [s.clave, randomUUID()]));
  const corte = new Map(r.periodos.map((p) => [p.clave, p.corte]));

  const datos = {
    periodos: r.periodos,
    planes: r.planes.map((p) => ({ ...p, id: idPlan.get(p.clave) })),
    suscripciones: r.suscripciones.map((s) => ({ ...s, id: idSusc.get(s.clave) })),
    movimientos: r.movimientos.map((m) => ({
      ...m,
      corte: corte.get(m.periodo),
      plan: m.plan ? idPlan.get(m.plan) : null,
      suscripcion: m.suscripcion ? idSusc.get(m.suscripcion) : null,
      referencia: m.origen,
    })),
  };

  const porTipo: Record<string, number> = {};
  for (const m of r.movimientos) porTipo[m.tipo] = (porTipo[m.tipo] ?? 0) + 1;

  const resumen = {
    hojas: new Set(filas.map((f) => f.hoja)).size,
    hojasIgnoradas,
    movimientos: r.movimientos.length,
    porTipo,
    periodos: r.periodos.length,
    planes: r.planes.length,
    planesActivos: r.planes.filter((p) => p.activo).length,
    suscripciones: r.suscripciones.length,
    suscripcionesActivas: r.suscripciones.filter((s) => s.activa).length,
    pendientes: r.pendientes,
    // Diferencias de 1 o 2 centavos son redondeo (el Excel guarda fracciones de centavo).
    diferencias: r.comparacion.filter((c) => Math.abs(c.diferencia) > 0.05),
    saldosComparados: r.comparacion.length,
  };

  return { resumen, datos };
}

export type ResumenImportacion = Awaited<ReturnType<typeof prepararImportacion>>["resumen"];
