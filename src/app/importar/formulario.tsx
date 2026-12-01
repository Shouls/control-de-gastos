"use client";

import Link from "next/link";
import { useActionState } from "react";
import { importar, revisar, type Respuesta } from "./actions";

const TIPOS: Record<string, string> = {
  compra: "Compras",
  cuota_meses: "Cuotas de meses",
  suscripcion: "Suscripciones",
  pago_tarjeta: "Pagos a la tarjeta",
  abono_persona: "Abonos de personas",
  devolucion: "Devoluciones",
  bonificacion: "Bonificaciones",
  intereses: "Intereses",
  iva: "IVA",
  ajuste: "Ajustes",
};

const pesos = (n: number) => n.toLocaleString("es-MX", { style: "currency", currency: "MXN" });

export function Formulario() {
  const [revision, accionRevisar, revisando] = useActionState<Respuesta | null, FormData>(revisar, null);
  const [resultado, accionImportar, importando] = useActionState<Respuesta | null, FormData>(importar, null);
  const r = revision?.ok ? revision.resumen : null;

  if (resultado?.ok && resultado.guardado) {
    const g = resultado.guardado;
    return (
      <div className="flex flex-col gap-3 rounded-xl bg-emerald-50 p-4 text-emerald-900">
        <p className="font-semibold">Listo, se importó tu historial.</p>
        <p className="text-sm">
          {g.movimientos} movimientos, {g.periodos} periodos, {g.planes} planes a meses y {g.suscripciones} suscripciones.
        </p>
        <Link href="/" className="font-medium underline">
          Ir al inicio
        </Link>
      </div>
    );
  }

  return (
    <form className="flex flex-col gap-4">
      <label className="flex flex-col gap-1 text-sm">
        Archivo del Excel (.xlsx)
        <input
          name="archivo"
          type="file"
          accept=".xlsx"
          required
          className="rounded-lg border border-slate-300 p-2 text-base"
        />
      </label>

      <button
        formAction={accionRevisar}
        disabled={revisando || importando}
        className="rounded-lg bg-slate-900 px-4 py-2 font-medium text-white disabled:opacity-50"
      >
        {revisando ? "Revisando…" : "Revisar archivo"}
      </button>

      {revision && !revision.ok && <p className="text-sm text-red-700">{revision.error}</p>}

      {r && (
        <section className="flex flex-col gap-4">
          <div className="rounded-xl border border-slate-200 p-4 text-sm">
            <p className="font-semibold">
              {r.movimientos} movimientos de {r.hojas} hojas
            </p>
            <ul className="mt-2 grid grid-cols-2 gap-1">
              {Object.entries(r.porTipo)
                .sort((a, b) => b[1] - a[1])
                .map(([tipo, n]) => (
                  <li key={tipo} className="flex justify-between gap-2">
                    <span className="text-slate-600">{TIPOS[tipo] ?? tipo}</span>
                    <span>{n}</span>
                  </li>
                ))}
            </ul>
            <p className="mt-2 text-slate-600">
              {r.periodos} periodos · {r.planes} planes a meses ({r.planesActivos} activos) · {r.suscripciones}{" "}
              suscripciones ({r.suscripcionesActivas} activas)
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 p-4 text-sm">
            <p className="font-semibold">
              Saldo al corte: {r.saldosComparados - r.diferencias.length} de {r.saldosComparados} cuadran con el Excel
            </p>
            {r.diferencias.map((d) => (
              <p key={`${d.tarjeta}${d.periodo}`} className="mt-1 text-slate-600">
                {d.tarjeta} {d.periodo}: Excel {pesos(d.excel)}, app {pesos(d.app)} (diferencia {pesos(d.diferencia)})
              </p>
            ))}
          </div>

          {r.pendientes.length > 0 && (
            <details className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm">
              <summary className="cursor-pointer font-semibold">
                {r.pendientes.length} renglones con decisión automática
              </summary>
              <ul className="mt-2 flex flex-col gap-2">
                {r.pendientes.map((p) => (
                  <li key={`${p.hoja}${p.celda}`}>
                    <span className="font-medium">
                      {p.hoja} {p.celda}
                    </span>{" "}
                    · {p.concepto} · {pesos(p.monto)}
                    <br />
                    <span className="text-slate-600">
                      {p.problema}. {p.decision}.
                    </span>
                  </li>
                ))}
              </ul>
            </details>
          )}

          <button
            formAction={accionImportar}
            disabled={importando}
            className="rounded-lg bg-emerald-700 px-4 py-2 font-medium text-white disabled:opacity-50"
          >
            {importando ? "Importando…" : `Importar ${r.movimientos} movimientos`}
          </button>
          {resultado && !resultado.ok && <p className="text-sm text-red-700">{resultado.error}</p>}
        </section>
      )}
    </form>
  );
}
