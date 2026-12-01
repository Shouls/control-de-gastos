"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { prepararImportacion, type ResumenImportacion } from "@/lib/importar/preparar";
import type { Alias } from "@/lib/importar/leer-excel";
import type { ConfTarjeta } from "@/lib/importar/clasificar";

export type Respuesta =
  | { ok: true; resumen: ResumenImportacion; guardado?: Record<string, number> }
  | { ok: false; error: string };

async function preparar(formData: FormData) {
  const archivo = formData.get("archivo");
  if (!(archivo instanceof File) || archivo.size === 0) throw new Error("Elige el archivo .xlsx");
  if (!archivo.name.toLowerCase().endsWith(".xlsx")) throw new Error("El archivo debe ser .xlsx");

  const supabase = await createClient();
  const { data: tarjetas, error } = await supabase
    .from("tarjetas")
    .select("alias, dia_corte, dia_limite_pago");
  if (error) throw new Error(error.message);

  const conf = {} as Record<Alias, ConfTarjeta>;
  for (const t of tarjetas ?? []) conf[t.alias as Alias] = { diaCorte: t.dia_corte, diaLimite: t.dia_limite_pago };
  for (const alias of ["AZUL", "DORADA", "MORADA"] as const)
    if (!conf[alias]) throw new Error(`No existe la tarjeta ${alias} en la app`);

  return { supabase, ...(await prepararImportacion(await archivo.arrayBuffer(), conf)) };
}

export async function revisar(_: Respuesta | null, formData: FormData): Promise<Respuesta> {
  try {
    const { resumen } = await preparar(formData);
    return { ok: true, resumen };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo leer el archivo" };
  }
}

export async function importar(_: Respuesta | null, formData: FormData): Promise<Respuesta> {
  try {
    const { supabase, resumen, datos } = await preparar(formData);
    const { data, error } = await supabase.rpc("importar_historial", { datos });
    if (error) return { ok: false, error: error.message };
    revalidatePath("/");
    return { ok: true, resumen, guardado: data as Record<string, number> };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "No se pudo importar" };
  }
}
