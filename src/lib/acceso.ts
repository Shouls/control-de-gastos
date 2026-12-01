/** La app es personal: solo el correo en CORREO_PERMITIDO puede usarla. Sin esa variable, cualquiera que inicie sesión entra. */
export function correoPermitido(correo: string | null | undefined) {
  const permitido = process.env.CORREO_PERMITIDO?.trim().toLowerCase();
  if (!permitido) return true;
  return (correo ?? "").trim().toLowerCase() === permitido;
}
