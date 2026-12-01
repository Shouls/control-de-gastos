"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function enviarEnlace(formData: FormData) {
  const correo = String(formData.get("correo") ?? "")
    .trim()
    .toLowerCase();
  if (!correo) redirect("/login?error=correo");

  // Solo el correo autorizado puede entrar (la app es personal).
  const permitido = process.env.CORREO_PERMITIDO?.trim().toLowerCase();
  if (permitido && correo !== permitido) redirect("/login?error=no-autorizado");

  const origen =
    (await headers()).get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: correo,
    options: { emailRedirectTo: `${origen}/auth/callback` },
  });
  console.log(error);
  if (error) redirect("/login?error=envio");
  redirect("/login?enviado=1");
}

export async function cerrarSesion() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
