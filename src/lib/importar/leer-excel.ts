import type { Workbook, CellValue } from "exceljs";

export type Alias = "AZUL" | "DORADA" | "MORADA";

/** Un renglón de "Mis gastos" o de "Gastos que no son míos", tal como está en el Excel. */
export type FilaExcel = {
  hoja: string;
  /** Mes en que corta el periodo de la hoja, "AAAA-MM". */
  periodo: string;
  tarjeta: Alias;
  seccion: "mio" | "ajeno";
  celda: string;
  concepto: string;
  fecha: string | null; // AAAA-MM-DD
  esMensual: string;
  persona: string | null;
  monto: number; // con signo, como en el Excel
  nota: string | null;
};

export type SaldoHoja = { periodo: string; tarjeta: Alias; saldo: number };

export const SIN_CONCEPTO = "(sin concepto)";

const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

/** Columna donde empieza "Mis gastos" de cada tarjeta; los ajenos empiezan 6 columnas después. */
const BLOQUES: [Alias, number][] = [
  ["AZUL", 2], // B
  ["DORADA", 16], // P
  ["MORADA", 30], // AD
];

function letra(col: number) {
  let s = "";
  for (let n = col; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/** Valor ya calculado de una celda (resuelve fórmulas, texto enriquecido e hipervínculos). */
export function valor(v: CellValue): unknown {
  if (v && typeof v === "object" && !(v instanceof Date)) {
    if ("result" in v) return valor(v.result as CellValue);
    if ("richText" in v) return v.richText.map((t) => t.text).join("");
    if ("text" in v) return v.text;
    if ("formula" in v || "sharedFormula" in v) return null;
  }
  return v;
}

function texto(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  const s = String(v).trim();
  return s === "" ? null : s;
}

function fechaIso(v: unknown): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) return v.toISOString().slice(0, 10);
  return null;
}

/**
 * "Octubre - Noviembre 2026" → "2026-11". Las hojas sin año son de 2025 (de marzo
 * en adelante) o de 2026 (enero a marzo, que cierran en enero, febrero o marzo).
 */
export function periodoDeHoja(nombre: string): string | null {
  const partes = nombre.trim().toLowerCase().replace(/\s+/g, " ").split(" - ");
  if (partes.length !== 2) return null;
  const [mesFin, anioTxt] = partes[1].split(" ");
  const mes = MESES.indexOf(mesFin);
  if (mes < 0 || MESES.indexOf(partes[0]) < 0) return null;
  const anio = anioTxt ? Number(anioTxt) : mes >= 3 ? 2025 : 2026;
  return `${anio}-${String(mes + 1).padStart(2, "0")}`;
}

export function leerExcel(libro: Workbook) {
  const filas: FilaExcel[] = [];
  const saldos: SaldoHoja[] = [];
  const hojasIgnoradas: string[] = [];

  libro.eachSheet((hoja) => {
    const periodo = periodoDeHoja(hoja.name);
    if (!periodo) {
      hojasIgnoradas.push(hoja.name);
      return;
    }
    const v = (r: number, c: number) => valor(hoja.getCell(r, c).value);

    for (const [tarjeta, c0] of BLOQUES) {
      if (v(2, c0) !== "Nombre del movimiento") continue;

      // La tabla termina en el renglón de "Suma final".
      let fin = 0;
      for (let r = 3; r < 400 && !fin; r++)
        for (let c = c0; c < c0 + 12; c++) if (v(r, c) === "Suma final") fin = r;
      if (!fin) fin = 200;

      for (const seccion of ["mio", "ajeno"] as const) {
        const b = seccion === "mio" ? c0 : c0 + 6;
        for (let r = 3; r < fin; r++) {
          const monto = v(r, seccion === "mio" ? b + 3 : b + 4);
          if (typeof monto !== "number") continue;
          // Hay montos sin nombre que el Excel sí suma; se importan como "(sin concepto)".
          const concepto = texto(v(r, b)) ?? SIN_CONCEPTO;
          filas.push({
            hoja: hoja.name,
            periodo,
            tarjeta,
            seccion,
            celda: `${letra(b)}${r}`,
            concepto,
            fecha: fechaIso(v(r, b + 1)),
            esMensual: texto(v(r, b + 2)) ?? "no",
            persona: seccion === "ajeno" ? texto(v(r, b + 3)) : null,
            monto: Math.round(monto * 100) / 100,
            nota: texto(v(r, seccion === "mio" ? b + 4 : b + 5)),
          });
        }
      }

      // "Saldo al corte" que calculaba la hoja, para comparar.
      buscar: for (let r = fin; r < fin + 6; r++)
        for (let c = c0; c < c0 + 12; c++)
          if (v(r, c) === "Saldo al corte") {
            for (let k = 1; k < 4; k++) {
              const s = v(r, c + k);
              if (typeof s === "number") {
                saldos.push({ periodo, tarjeta, saldo: Math.round(s * 100) / 100 });
                break buscar;
              }
            }
          }
    }
  });

  return { filas, saldos, hojasIgnoradas };
}
