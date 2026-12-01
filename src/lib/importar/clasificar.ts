import { SIN_CONCEPTO, type Alias, type FilaExcel, type SaldoHoja } from "./leer-excel";
import { categoriaDe, type Categoria } from "./categorias";
import { fechasPeriodo, sumarMeses } from "./fechas";

export type Tipo =
  | "compra" | "cuota_meses" | "suscripcion" | "pago_tarjeta" | "abono_persona"
  | "devolucion" | "bonificacion" | "intereses" | "iva" | "ajuste";

export type Persona = "Rafa" | "Mamá" | "Lucero" | "JM";

export const SIGNO: Record<Tipo, 1 | -1> = {
  compra: 1, cuota_meses: 1, suscripcion: 1, intereses: 1, iva: 1, ajuste: 1,
  pago_tarjeta: -1, abono_persona: -1, devolucion: -1, bonificacion: -1,
};

/** Configuración de cada tarjeta para calcular las fechas de sus periodos. */
export type ConfTarjeta = { diaCorte: number; diaLimite: number };

export type PeriodoNuevo = { clave: string; tarjeta: Alias; periodo: string; inicio: string; corte: string; limite: string };

export type PlanNuevo = {
  clave: string; tarjeta: Alias; persona: Persona; categoria: Categoria; concepto: string;
  fechaCompra: string; mensualidad: number; totalMeses: number; primeraCuotaCorte: string; activo: boolean;
};

export type SuscripcionNueva = {
  clave: string; tarjeta: Alias; persona: Persona; categoria: Categoria; concepto: string; monto: number;
  frecuencia: "mensual" | "anual"; diaCargo: number; mesCargo: number | null; activa: boolean;
};

export type MovimientoNuevo = {
  tarjeta: Alias; persona: Persona; categoria: Categoria | null; fecha: string; concepto: string;
  monto: number; tipo: Tipo; periodo: string; plan: string | null; numeroCuota: number | null;
  suscripcion: string | null; nota: string | null; revisar: boolean; origen: string;
};

export type Pendiente = { hoja: string; celda: string; concepto: string; monto: number; problema: string; decision: string };

export type Comparacion = { periodo: string; tarjeta: Alias; excel: number; app: number; diferencia: number };

const PERSONAS: Record<string, Persona> = {
  mama: "Mamá", "mamá": "Mamá", lucero: "Lucero", luero: "Lucero", jm: "JM", rafa: "Rafa", rafael: "Rafa",
};

const r2 = (n: number) => Math.round(n * 100) / 100;
const normal = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s+/g, " ").trim();

function tipoDeNegativo(f: FilaExcel): { tipo: Tipo; dudoso: boolean } {
  const c = normal(f.concepto);
  if (/devoluci|reembolso/.test(c)) return { tipo: "devolucion", dudoso: false };
  if (/bonificaci|puntos/.test(c)) return { tipo: "bonificacion", dudoso: false };
  if (/abono|pago|pagar|^di /.test(c)) return { tipo: f.seccion === "ajeno" ? "abono_persona" : "pago_tarjeta", dudoso: false };
  return { tipo: "devolucion", dudoso: true };
}

function tipoDePositivo(f: FilaExcel): Tipo | null {
  const c = normal(f.concepto);
  if (/^intereses/.test(c)) return "intereses";
  if (/^iva/.test(c)) return "iva";
  if (/adeudo del mes anterior/.test(c)) return "ajuste";
  return null;
}

export function clasificar(filas: FilaExcel[], saldos: SaldoHoja[], tarjetas: Record<Alias, ConfTarjeta>) {
  const pendientes: Pendiente[] = [];
  const periodos = new Map<string, PeriodoNuevo>();
  const movimientos: (MovimientoNuevo & { _fila: FilaExcel })[] = [];
  const pend = (f: FilaExcel, problema: string, decision: string) => {
    const previo = pendientes.find((x) => x.hoja === f.hoja && x.celda === f.celda);
    if (previo) {
      previo.problema += `; ${problema}`;
      previo.decision += `; ${decision}`;
    } else pendientes.push({ hoja: f.hoja, celda: f.celda, concepto: f.concepto, monto: f.monto, problema, decision });
  };

  const periodoDe = (tarjeta: Alias, periodo: string) => {
    const clave = `${tarjeta}|${periodo}`;
    if (!periodos.has(clave)) {
      const { diaCorte, diaLimite } = tarjetas[tarjeta];
      periodos.set(clave, { clave, tarjeta, periodo, ...fechasPeriodo(periodo, diaCorte, diaLimite) });
    }
    return periodos.get(clave)!;
  };

  const ultimoPeriodo: Record<string, string> = {};
  for (const f of filas) if (!ultimoPeriodo[f.tarjeta] || f.periodo > ultimoPeriodo[f.tarjeta]) ultimoPeriodo[f.tarjeta] = f.periodo;

  for (const f of filas) {
    const p = periodoDe(f.tarjeta, f.periodo);

    // Persona
    let persona: Persona = "Rafa";
    const cargoDelBanco = f.monto >= 0 && tipoDePositivo(f) !== null;
    if (f.concepto === SIN_CONCEPTO)
      pend(f, "Monto sin nombre", f.monto < 0 ? "Se importa como pago o abono" : "Se importa como compra en \"Otros\"");
    if (f.seccion === "ajeno" && !(cargoDelBanco && !f.persona)) {
      const encontrada = f.persona ? PERSONAS[normal(f.persona)] : undefined;
      if (encontrada) persona = encontrada;
      else pend(f, `Persona "${f.persona ?? "vacía"}" no está en la lista`, "Se asigna a Rafa");
    }

    // Fecha
    let fecha = f.fecha;
    if (!fecha) {
      fecha = p.inicio;
      pend(f, "Sin fecha", `Se usa el inicio del periodo (${p.inicio})`);
    }

    // Tipo
    const mensual = normal(f.esMensual);
    const cuota = mensual.match(/^(\d+) de (\d+)$/);
    let tipo: Tipo = "compra";
    let frecuencia: "mensual" | "anual" | null = null;
    let cancelar = false;
    if (f.monto < 0) {
      const t = tipoDeNegativo(f);
      tipo = f.concepto === SIN_CONCEPTO ? (f.seccion === "ajeno" ? "abono_persona" : "pago_tarjeta") : t.tipo;
      if (t.dudoso && f.concepto !== SIN_CONCEPTO) pend(f, "Monto negativo sin palabra clave (abono, pago, devolución…)", "Se importa como devolución");
    } else if (tipoDePositivo(f)) {
      tipo = tipoDePositivo(f)!;
    } else if (cuota) {
      tipo = "cuota_meses";
    } else if (["si", "mensual", "cancelar asap"].includes(mensual)) {
      tipo = "suscripcion";
      frecuencia = "mensual";
      cancelar = mensual === "cancelar asap";
    } else if (mensual === "anual") {
      tipo = "suscripcion";
      frecuencia = "anual";
    } else if (mensual !== "no" && mensual !== "n/a") {
      pend(f, `"Es mensual" dice "${f.esMensual}"`, "Se importa como compra normal");
    }

    const nota = f.nota;
    const revisar = !!nota && /checar|chear|revisar|no sali/i.test(nota);
    movimientos.push({
      _fila: f,
      tarjeta: f.tarjeta, persona, fecha, concepto: f.concepto, monto: r2(Math.abs(f.monto)), tipo,
      categoria: SIGNO[tipo] > 0 && !["intereses", "iva", "ajuste"].includes(tipo) ? categoriaDe(f.concepto) : null,
      periodo: p.clave, plan: null, numeroCuota: cuota ? Number(cuota[1]) : null,
      suscripcion: frecuencia ? `${f.tarjeta}|${persona}|${normal(f.concepto)}|${frecuencia}|${cancelar ? "x" : ""}` : null,
      nota, revisar, origen: `${f.hoja}!${f.celda}`,
    });
  }

  // Planes a meses: se agrupan las cuotas del mismo concepto, tarjeta, persona y número de meses.
  const planes = new Map<string, PlanNuevo>();
  const cuotas = movimientos
    .filter((m) => m.tipo === "cuota_meses")
    .sort((a, b) => a._fila.periodo.localeCompare(b._fila.periodo));
  const abiertos = new Map<string, { clave: string; ultima: number; periodo: string }>();
  for (const m of cuotas) {
    const total = Number(normal(m._fila.esMensual).split(" de ")[1]);
    const n = m.numeroCuota!;
    const grupo = `${m.tarjeta}|${m.persona}|${normal(m.concepto)}|${total}`;
    const abierto = abiertos.get(grupo);
    let clave: string;
    if (abierto && n > abierto.ultima && n <= total) {
      clave = abierto.clave;
    } else {
      clave = `${grupo}|${m._fila.periodo}|${n}`;
      const periodoPrimera = sumarMeses(m._fila.periodo, -(n - 1));
      const conf = tarjetas[m.tarjeta];
      planes.set(clave, {
        clave, tarjeta: m.tarjeta, persona: m.persona, categoria: categoriaDe(m.concepto), concepto: m.concepto,
        fechaCompra: fechasPeriodo(periodoPrimera, conf.diaCorte, conf.diaLimite).inicio,
        mensualidad: m.monto, totalMeses: total,
        primeraCuotaCorte: fechasPeriodo(periodoPrimera, conf.diaCorte, conf.diaLimite).corte,
        activo: true,
      });
    }
    abiertos.set(grupo, { clave, ultima: n, periodo: m._fila.periodo });
    m.plan = clave;
    // Sigue activo si le faltan cuotas y apareció en uno de los dos últimos periodos de la tarjeta.
    planes.get(clave)!.activo = n < total && m._fila.periodo >= sumarMeses(ultimoPeriodo[m.tarjeta], -1);
  }

  // Suscripciones: una por concepto; activa si apareció en uno de los dos últimos periodos de la tarjeta.
  const suscripciones = new Map<string, SuscripcionNueva>();
  for (const m of movimientos.filter((x) => x.suscripcion).sort((a, b) => a.fecha.localeCompare(b.fecha))) {
    const clave = m.suscripcion!;
    const [, , , frecuencia, cancelar] = clave.split("|");
    const reciente = m._fila.periodo >= sumarMeses(ultimoPeriodo[m.tarjeta], -1);
    const [, mes, dia] = m.fecha.split("-").map(Number);
    const previa = suscripciones.get(clave);
    suscripciones.set(clave, {
      clave, tarjeta: m.tarjeta, persona: m.persona, categoria: categoriaDe(m.concepto), concepto: m.concepto, monto: m.monto,
      frecuencia: frecuencia as "mensual" | "anual", diaCargo: dia,
      mesCargo: frecuencia === "anual" ? mes : null,
      activa: !cancelar && ((previa?.activa ?? false) || reciente),
    });
  }

  // Comparación con el "Saldo al corte" de cada hoja.
  const app = new Map<string, number>();
  for (const m of movimientos) app.set(m.periodo, r2((app.get(m.periodo) ?? 0) + SIGNO[m.tipo] * m.monto));
  const comparacion: Comparacion[] = saldos.map((s) => {
    const valor = app.get(`${s.tarjeta}|${s.periodo}`) ?? 0;
    return { periodo: s.periodo, tarjeta: s.tarjeta, excel: s.saldo, app: valor, diferencia: r2(valor - s.saldo) };
  });

  return {
    periodos: [...periodos.values()],
    planes: [...planes.values()],
    suscripciones: [...suscripciones.values()],
    movimientos: movimientos.map((m) => {
      const { _fila, ...resto } = m;
      void _fila;
      return resto;
    }),
    pendientes,
    comparacion,
  };
}

export type PlanImportacion = ReturnType<typeof clasificar>;
