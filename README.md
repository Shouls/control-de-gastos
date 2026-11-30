# Control de gastos

App web (instalable en el celular) para registrar los gastos y pagos de mis tarjetas de crédito: AZUL y DORADA (BBVA) y MORADA (Nu). Reemplaza el Excel "Pagos Tarjetas Documento Oficial".

Hecha con Next.js, TypeScript y Tailwind. Los datos viven en Supabase (Postgres + inicio de sesión por correo).

## Puesta en marcha

1. Crea un proyecto gratuito en [Supabase](https://supabase.com).
2. En Supabase > SQL Editor, corre en orden los archivos de `supabase/migrations/`.
3. En Supabase > Authentication > URL Configuration, agrega como Redirect URL `http://localhost:3000/auth/callback` (y luego la de Vercel).
4. Copia `.env.example` a `.env.local` y llena la URL, la anon key y tu correo.
5. Instala y arranca:

   ```bash
   npm install
   npm run dev
   ```

6. Abre http://localhost:3000, escribe tu correo y entra con el enlace que te llega. La primera vez se crean tus tarjetas, personas y categorías.
7. Después de entrar la primera vez, desactiva nuevos registros en Supabase > Authentication > Sign In / Providers > "Allow new users to sign up".

## Datos

| Tabla | Para qué |
| --- | --- |
| `bancos`, `tarjetas` | Tarjetas con límite de crédito, día de corte y día límite de pago |
| `personas` | Rafa (titular), Mamá, Lucero, JM |
| `categorias` | 11 categorías de gasto |
| `periodos` | Un periodo de corte por tarjeta (lo que antes era una hoja) |
| `movimientos` | Cada compra, cuota, cargo, pago o abono. Montos en positivo; el tipo decide si suma o resta |
| `planes_meses` | Compras a meses; la mensualidad se repite en cada corte |
| `suscripciones` | Cargos mensuales o anuales |
| `deudas_externas` | Lo que alguien te debe fuera de tarjeta |

Cada fila tiene `usuario_id` y reglas de acceso (RLS) para que solo tú veas tus datos.
