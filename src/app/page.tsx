import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { dinero } from "@/lib/formato";
import { cerrarSesion } from "./login/actions";

type Tarjeta = {
  id: string;
  alias: string;
  color: string;
  limite_credito: number;
  dia_corte: number;
  dia_limite_pago: number;
  bancos: { nombre: string } | null;
};

export default async function Inicio() {
  const supabase = await createClient();

  // Crea bancos, tarjetas, personas y categorías la primera vez que entras.
  const { error: errorInicial } = await supabase.rpc("inicializar_datos");

  const { data: tarjetas, error } = await supabase
    .from("tarjetas")
    .select("id, alias, color, limite_credito, dia_corte, dia_limite_pago, bancos(nombre)")
    .eq("activa", true)
    .order("alias")
    .returns<Tarjeta[]>();

  const { count: importados } = await supabase
    .from("movimientos")
    .select("id", { count: "exact", head: true })
    .eq("origen", "importado");

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-semibold">Mis tarjetas</h1>
        <form action={cerrarSesion}>
          <button className="text-sm text-slate-600 underline">Salir</button>
        </form>
      </header>

      {(errorInicial || error) && (
        <p className="rounded-lg bg-red-50 p-3 text-sm text-red-800">
          No se pudieron cargar tus datos: {(errorInicial ?? error)?.message}
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {tarjetas?.map((t) => (
          <li
            key={t.id}
            className="rounded-xl border border-slate-200 p-4"
            style={{ borderLeft: `6px solid ${t.color}` }}
          >
            <div className="flex items-baseline justify-between">
              <span className="font-semibold">{t.alias}</span>
              <span className="text-sm text-slate-500">{t.bancos?.nombre}</span>
            </div>
            <dl className="mt-2 grid grid-cols-2 gap-1 text-sm">
              <dt className="text-slate-500">Crédito total</dt>
              <dd className="text-right">{dinero(t.limite_credito)}</dd>
              <dt className="text-slate-500">Corte</dt>
              <dd className="text-right">Día {t.dia_corte}</dd>
              <dt className="text-slate-500">Fecha límite de pago</dt>
              <dd className="text-right">Día {t.dia_limite_pago}</dd>
            </dl>
          </li>
        ))}
      </ul>

      {importados === 0 && (
        <Link
          href="/importar"
          className="rounded-xl border border-dashed border-slate-300 p-4 text-center font-medium text-slate-700"
        >
          Importar historial del Excel
        </Link>
      )}

      <p className="text-sm text-slate-500">
        Pronto: saldo del periodo, disponible, diferido a meses y pago final.
      </p>
    </main>
  );
}
