import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { correoPermitido } from "@/lib/acceso";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) return NextResponse.redirect(`${origin}/login?error=enlace`);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(`${origin}/login?error=enlace`);

  if (!correoPermitido(data.user?.email)) {
    await supabase.auth.signOut();
    return NextResponse.redirect(`${origin}/login?error=no-autorizado`);
  }
  return NextResponse.redirect(`${origin}/`);
}
