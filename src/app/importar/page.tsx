import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Formulario } from "./formulario";

export default async function Importar() {
  const supabase = await createClient();
  const { count } = await supabase
    .from("movimientos")
    .select("id", { count: "exact", head: true })
    .eq("origen", "importado");

  return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <Link href="/" className="text-sm text-slate-600 underline">
        ← Inicio
      </Link>
      <h1 className="text-xl font-semibold">Importar historial del Excel</h1>
      {count ? (
        <p className="rounded-lg bg-slate-100 p-3 text-sm">
          Ya importaste tu historial ({count} movimientos). Solo se puede importar una vez.
        </p>
      ) : (
        <>
          <p className="text-sm text-slate-600">
            Sube &quot;Pagos Tarjetas Documento Oficial.xlsx&quot;. Primero verás un resumen y nada se guarda hasta que
            confirmes. Las deudas de Mamá, Lucero y JM empiezan en $0 desde hoy.
          </p>
          <Formulario />
        </>
      )}
    </main>
  );
}
