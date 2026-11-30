import { enviarEnlace } from "./actions";

const ERRORES: Record<string, string> = {
  correo: "Escribe tu correo.",
  "no-autorizado": "Ese correo no tiene acceso a esta app.",
  envio: "No se pudo enviar el enlace. Intenta de nuevo en un minuto.",
  enlace: "El enlace ya no es válido. Pide uno nuevo.",
};

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; enviado?: string }>;
}) {
  const { error, enviado } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center gap-6 p-6">
      <h1 className="text-2xl font-semibold">Control de gastos</h1>
      {enviado ? (
        <p className="rounded-lg bg-emerald-50 p-4 text-emerald-900">
          Te mandamos un enlace a tu correo. Ábrelo en este dispositivo para entrar.
        </p>
      ) : (
        <form action={enviarEnlace} className="flex flex-col gap-3">
          <label className="flex flex-col gap-1 text-sm">
            Correo
            <input
              name="correo"
              type="email"
              required
              autoComplete="email"
              className="rounded-lg border border-slate-300 px-3 py-2 text-base"
            />
          </label>
          <button className="rounded-lg bg-slate-900 px-4 py-2 font-medium text-white">
            Enviarme enlace para entrar
          </button>
          {error && <p className="text-sm text-red-700">{ERRORES[error] ?? "Algo salió mal."}</p>}
        </form>
      )}
    </main>
  );
}
