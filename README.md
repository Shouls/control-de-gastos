# Control de gastos

App web (instalable en el celular) para registrar los gastos y pagos de mis tarjetas de crédito: AZUL y DORADA (BBVA) y MORADA (Nu). Reemplaza el Excel "Pagos Tarjetas Documento Oficial".

Hecha con Next.js, TypeScript y Tailwind. Los datos viven en Supabase (Postgres) y se entra con tu cuenta de Google.

## Puesta en marcha

### 1. Supabase

1. Crea un proyecto gratuito en [Supabase](https://supabase.com).
2. En **SQL Editor**, corre en orden los archivos de `supabase/migrations/`.
3. En **Project Settings > API** copia la *Project URL* y la *anon public key*.

### 2. Credenciales de Google

1. Entra a [Google Cloud Console](https://console.cloud.google.com/) y crea un proyecto (por ejemplo "Control de gastos").
2. Ve a **APIs y servicios > Pantalla de consentimiento de OAuth** (o **Google Auth Platform > Branding**):
   - Tipo de usuario: **Externo**.
   - Nombre de la app: "Control de gastos" y tu correo como soporte y contacto.
   - En **Público / Usuarios de prueba**, agrega tu cuenta de Gmail. Mientras la app esté en modo de prueba, solo esas cuentas pueden entrar, y para una app personal eso basta.
3. Ve a **Credenciales > Crear credenciales > ID de cliente de OAuth**:
   - Tipo de aplicación: **Aplicación web**.
   - **Orígenes de JavaScript autorizados**: `http://localhost:3000` (y después la URL de Vercel).
   - **URI de redireccionamiento autorizados**: `https://TU-PROYECTO.supabase.co/auth/v1/callback`. Es la URL de tu proyecto de Supabase más `/auth/v1/callback`, y Supabase te la muestra en el paso 3.
4. Copia el **ID de cliente** y el **Secreto del cliente**.

### 3. Conectar Google con Supabase

1. En Supabase ve a **Authentication > Sign In / Providers > Google**, actívalo y pega el ID de cliente y el secreto. Ahí mismo aparece la *Callback URL*, que debe ser la misma que pusiste en Google.
2. En **Authentication > URL Configuration**:
   - **Site URL**: `http://localhost:3000` (después cámbiala a la de Vercel).
   - **Redirect URLs**: agrega `http://localhost:3000/auth/callback` (y después `https://TU-APP.vercel.app/auth/callback`).
3. Opcional: en **Sign In / Providers > Email** puedes desactivar el acceso por correo, porque ya no se usa.

### 4. Arrancar la app

1. Copia `.env.example` a `.env.local` y llena la URL y la anon key de Supabase, y en `CORREO_PERMITIDO` tu cuenta de Gmail.
2. Instala y arranca:

   ```bash
   npm install
   npm run dev
   ```

3. Abre http://localhost:3000 y pulsa **Entrar con Google**. La primera vez se crean tus tarjetas, personas y categorías.
4. En el inicio pulsa **Importar historial del Excel** y sube "Pagos Tarjetas Documento Oficial.xlsx". Verás un resumen de lo que se va a importar y nada se guarda hasta que confirmes. La importación se hace una sola vez y en una sola transacción.
5. Ya que entraste, puedes desactivar nuevos registros en **Authentication > Sign In / Providers > "Allow new users to sign up"**. De todos modos, la app rechaza cualquier cuenta distinta a `CORREO_PERMITIDO`.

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
