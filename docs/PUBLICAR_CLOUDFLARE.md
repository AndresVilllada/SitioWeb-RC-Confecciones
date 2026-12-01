# Publicar RC Confecciones en Cloudflare (guía paso a paso)

Esta guía sube **todo el sitio** (la página, el servidor y la base de datos) a Cloudflare, en el plan gratuito y
sin tarjeta. Está escrita para **aprender**: cada paso dice qué hace, por qué existe y cómo saber que salió bien.
Al final tendrás una dirección pública tipo `https://rc-confecciones.pages.dev`.

> **Honestidad sobre lo probado:** todo el código y los comandos se probaron en un computador con el simulador de
> Cloudflare (`wrangler pages dev`), que ejecuta el mismo código. **Estos pasos no se han ejecutado todavía contra
> una cuenta real de Cloudflare**: si un comando muestra un error, lee el mensaje (casi siempre dice qué falta) y
> mira la tabla «Si algo falla» al final.

---

## 1. El mapa: qué es cada pieza

| Pieza | Qué es | Dónde vive |
|---|---|---|
| **La página** | HTML, JS y fotos que se ven en el navegador (`npm run build` las deja en `dist/`) | Cloudflare **Pages** |
| **El servidor (API)** | El código de `servidor/` y `functions/api/`: responde a `/api/...` (productos, login, cotizaciones...) | Cloudflare **Pages Functions** (se publica junto con la página) |
| **La base de datos** | Las tablas con productos, cuentas de administrador, cotizaciones y pedidos | Cloudflare **D1** (SQLite) |
| **Los secretos** | Datos que NO pueden estar en el código: el código de invitación y la clave del correo | Cloudflare (se guardan con un comando) |
| **Wrangler** | La herramienta de terminal que habla con tu cuenta de Cloudflare (ya viene en el proyecto) | Tu computador |

Cuatro ideas que explican casi todo:

1. **Local vs. remoto.** Tu computador tiene su propia base de datos de práctica (la carpeta `.wrangler/`); Cloudflare tiene la
   **real**. Son dos bases distintas: lo que haces en una no aparece en la otra. Por eso los comandos de la nube llevan
   `--remote` y los de tu computador `--local`.
2. **Migraciones.** Son los archivos numerados de `migrations/` que crean y cambian las tablas. Cada uno se aplica **una sola vez**
   y en orden. Hay que aplicarlas en la base real *antes* de publicar código que las necesite.
3. **Secreto vs. variable.** Una variable (como `ITERACIONES_CLAVE` en `wrangler.toml`) puede verse; un secreto (código de
   invitación, clave de Resend) se guarda cifrado en Cloudflare y **nunca** se escribe en el código ni en GitHub.
4. **Publicar = compilar + subir.** `npm run nube:publicar` compila la página y sube `dist/` y la API a Cloudflare.

---

## 2. Qué incluye el plan gratuito

| Servicio | Para qué | Límite gratis (nov. 2026) | Uso esperado |
|---|---|---|---|
| Pages | La página (HTML, JS, fotos de `imagenes/`) | Visitas ilimitadas a archivos estáticos; 500 publicaciones al mes | Muy por debajo |
| Pages Functions | La API (`/api/...`) | 100 000 peticiones al día | Una visita usa 1–5 |
| D1 | La base de datos | 5 GB; 5 millones de filas leídas y 100 000 escritas al día | Muy por debajo |
| CPU por petición | — | 10 ms | Ajustado: ver `docs/BACKEND.md`, sección 6 |

Si se pasa del límite no cobra: en el plan gratuito las peticiones de más se rechazan hasta el día siguiente.

---

## 3. Antes de empezar

- Node.js 20 o superior, y el proyecto con `npm ci` hecho (`node -v` y `git --version` deben funcionar en la terminal).
- Una cuenta gratuita en [dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up).
- Todos los comandos se escriben en la terminal de VS Code, **dentro de la carpeta `rc-react`**.
- En Windows, si un comando `npm run ...` falla por permisos de PowerShell, usa `npm.cmd run ...`.

### Paso 0: comprobar que todo funciona en tu computador

Siempre se prueba **antes** de publicar. Terminal 1: `npm run build`, `npm run api:crear-tablas`, `npm run api:sembrar`,
`npm run api:dev` (se queda encendida). Terminal 2: `npm run api:probar` y `npm run correo:probar`.
Deben terminar con `# fail 0`. Si algo falla aquí, **no publiques**: en la nube fallará igual y será más difícil de ver.

> Borra la carpeta `.wrangler` antes de `api:crear-tablas` si tu base local viene de una versión anterior.

---

## 4. Paso a paso

### Paso 1. Conectar tu computador con Cloudflare

```bash
npm run nube:iniciar-sesion
```

**Qué hace:** abre el navegador para que autorices a Wrangler a usar tu cuenta. **Cómo saber que salió bien:** la terminal
dice que iniciaste sesión; `npx wrangler whoami` muestra tu cuenta.

### Paso 2. Ver qué ya existe en tu cuenta (muy importante)

Alguien pudo crear antes la base de datos y el proyecto (la versión anterior de esta guía decía que ya estaban creados).
**No los crees dos veces:** mira primero.

```bash
npx wrangler d1 list
npx wrangler pages project list
npx wrangler pages secret list --project-name=rc-confecciones
```

- Si en `d1 list` aparece `rc-confecciones`, **copia su id** y compáralo con `database_id` en `wrangler.toml`. Deben ser
  iguales. Si la base existe, **salta el Paso 3a**.
- Si `pages project list` muestra `rc-confecciones`, **salta el Paso 4**.
- `pages secret list` muestra los **nombres** de los secretos guardados (nunca sus valores). Si ya está
  `CODIGO_INVITACION`, el Paso 5 solo hace falta si quieres cambiarlo.
- Si algo no existe, haz solo ese paso. También puedes ver todo en el panel: **dash.cloudflare.com → Workers & Pages**
  (proyectos) y **Storage & Databases → D1** (bases).

### Paso 3. La base de datos real

**3a. Crearla (solo si no existe):**

```bash
npm run nube:crear-bd
```

Muestra algo como `database_id = "a1b2c3d4-..."`. **Cópialo** y pégalo en `wrangler.toml`, en `database_id`. (Ese id no es un
secreto: solo identifica la base. Los secretos son otra cosa.)

**3b. Crear o actualizar las tablas con las migraciones:**

```bash
npm run nube:tablas-estado
npm run nube:tablas
```

El primero **solo mira** qué migraciones faltan en la base real. El segundo las **aplica** (pide confirmación: escribe `y`).
**Cómo saber que salió bien:** una tabla con `0001`, `0002` y `0003` con ✅, y al repetir `nube:tablas-estado` dice que no
hay migraciones pendientes. Si una migración falla, Cloudflare la deshace (queda aplicada la anterior); lee el error.

> Si la base ya tenía tablas de la versión anterior (creadas sin migraciones), es normal: la `0001` usa `IF NOT EXISTS`, no
> las duplica, y la `0002` y la `0003` agregan lo nuevo. Esa base conserva una regla antigua que aún permite el tipo
> «colegio» en una columna; no importa, porque el servidor ya no lo acepta.

**3c. Cargar los productos y servicios iniciales (solo si la base está vacía):**

```bash
npm run nube:sembrar
```

No borra nada de lo que ya exista (usa `INSERT OR IGNORE`), así que repetirlo es seguro.

### Paso 4. El proyecto de Pages (solo si no existe)

```bash
npm run nube:crear-proyecto
```

**Qué hace:** crea el «contenedor» donde se publicará la página. **Importante:** así se crea un proyecto de tipo *subida
directa* (tú subes con un comando). Cloudflare indica que un proyecto no puede cambiar después entre subida directa y
conexión con Git, así que **si algún día quieren que se publique solo al hacer `git push`, hay que crear un proyecto
nuevo** (ver «Publicar desde GitHub» más abajo). Decídanlo ahora, en equipo.

### Paso 5. Los secretos

**Código de invitación** (el que se pide para crear cuentas de administrador):

```bash
npm run nube:codigo
```

Te pide que lo escribas. **Inventa uno largo y difícil** (algo como una frase de 4 palabras con números) y **no uses
`RC-ADMIN-2026`**: ese aparece en el código público de GitHub y cualquiera podría crearse una cuenta de administrador.
Entrégaselo solo a quien vaya a administrar. Si el proyecto ya tenía uno, ejecutar esto lo reemplaza.

**Correo de las cotizaciones:** ver la sección «Aviso por correo» más abajo (es opcional, pero es lo que pidió el cliente).

### Paso 6. Publicar

```bash
npm run nube:publicar
```

**Qué hace:** compila la página (`vite build`) y sube `dist/` y la API a Cloudflare. Al terminar muestra la dirección pública.
**El orden importa:** primero las migraciones (Paso 3b), después publicar. Los **secretos nuevos solo se aplican en la
siguiente publicación**: si guardas uno, vuelve a publicar.

### Paso 7. Probar lo publicado

1. Abre `https://rc-confecciones.pages.dev/api/salud` (o la dirección que te dio el Paso 6): debe decir `{"ok":true}`.
2. Abre `https://rc-confecciones.pages.dev/#/admin` → **Crear cuenta** con tu código de invitación.
3. En el panel, pestaña **Contacto**: pon el WhatsApp real de la empresa (con el 57 al inicio) y su correo.
4. Desde **otro** celular o navegador abre la página: debe verse lo que cambiaste.
5. Haz una **cotización** de prueba desde la página: debe aparecer en la pestaña **Cotizaciones** del panel y, si
   configuraste el correo, llegar a la bandeja de la empresa. Luego márcala como «descartada».
6. Añade algo al carrito y pulsa **Pedir por WhatsApp**: debe abrir WhatsApp y el pedido aparecer en el panel.

---

## 5. Después: el flujo de trabajo de todos los días

```
cambias código  →  pruebas en tu computador  →  git commit + git push  →  npm run nube:publicar
```

Si además **cambias las tablas** de la base de datos:

1. `npm run api:nueva-migracion -- nombre_del_cambio` crea el siguiente archivo en `migrations/` (por ejemplo `0004_...sql`).
2. Escribe ahí el `ALTER TABLE` o `CREATE TABLE`. **Nunca edites una migración ya aplicada**: crea una nueva.
3. `npm run api:crear-tablas` (tu base local) y `npm run api:probar` (pruebas).
4. `npm run nube:tablas` (base real) y **después** `npm run nube:publicar`.

Si publicas código que usa una tabla o columna nueva **sin** haber aplicado la migración en la base real, la página falla
con «no such table/column». La causa más común de «funciona en mi computador y en la nube no» es esa: migraciones aplicadas
solo en local. `npm run nube:tablas-estado` te dice cuáles faltan en la real.

---

## 6. Aviso por correo de cada cotización (Resend)

Cada cotización se **guarda siempre** en la base. Si esto está configurado, además llega un correo a la empresa con todos
sus datos, y al **responder** ese correo la respuesta va directo al cliente. Los pedidos del carrito **no** mandan correo: van
por WhatsApp. En el panel, cada cotización indica si el aviso por correo salió; si no salió, la cotización sigue ahí para
atenderla.

1. Crea una cuenta gratuita en [resend.com](https://resend.com) **con el correo de la empresa** (100 correos al día gratis).
2. En Resend: **API Keys → Create API Key**, permiso «Sending access». Copia la clave (empieza por `re_`; se muestra una sola vez).
3. Guárdala en Cloudflare (te pide que la pegues):

   ```bash
   npm run nube:correo
   ```

4. **A quién llega:** por defecto, al correo de la pestaña **Contacto** del panel. Para fijar otro (o varios, separados por coma):
   `npm run nube:correo-destino`.
5. Vuelve a publicar (`npm run nube:publicar`) y haz una cotización de prueba. Revisa también la carpeta de spam.

> **Limitación del remitente de prueba:** mientras no verifiques un dominio en Resend, el correo sale de `onboarding@resend.dev`
> y **Resend solo lo entrega al correo con el que creaste la cuenta de Resend**. Por eso el paso 1 insiste en usar el correo
> de la empresa. Para enviar a cualquier dirección: en Resend, **Domains → Add domain**, agrega los registros DNS que te
> indique y luego `npm run nube:correo-remitente` con algo como `RC Confecciones <avisos@tu-dominio.com>`.

Si no llega: en Cloudflare, **Workers & Pages → rc-confecciones → Functions → Real-time logs**; aparece «Aviso de cotización
#N: Resend respondió …» con el motivo. En Resend, la sección **Emails** muestra cada envío.

---

## 7. Si algo falla

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| `/api/salud` dice «La base de datos no está configurada» | Falta el `database_id` real en `wrangler.toml` | Paso 3a, y vuelve a publicar |
| Error de tabla o columna inexistente (`no such table`, `no such column`) | Migraciones sin aplicar en la base **real** | `npm run nube:tablas-estado` y `npm run nube:tablas`, luego vuelve a publicar |
| Crear cuenta dice «El registro de administradores no está configurado» | Falta el código de invitación | Paso 5 y vuelve a publicar |
| Al entrar o crear cuenta: «Worker exceeded resource limits» (error 1102) | El cifrado de la contraseña gastó más de 10 ms | En `wrangler.toml` baja `ITERACIONES_CLAVE` a `"10000"` y vuelve a publicar |
| La cotización se guarda pero no llega el correo | Falta la clave, el destinatario no es el correo de la cuenta de Resend, o no se volvió a publicar | Sección 6; revisa los registros |
| El panel dice «Otra persona guardó cambios mientras editabas» | Dos administradores editaron a la vez (es la protección funcionando) | Recarga el panel y repite tu cambio |
| El panel dice «No hay conexión con el servidor» | La API no responde | Revisa `/api/salud` y los registros en Cloudflare |
| `npm run nube:...` pide iniciar sesión otra vez | La sesión de Wrangler venció | `npm run nube:iniciar-sesion` |

---

## 8. Extras (opcionales)

**Dominio propio.** `*.pages.dev` es gratis y ya tiene HTTPS. Si la empresa compra un dominio (por ejemplo `rcconfecciones.com`),
se conecta en **Workers & Pages → rc-confecciones → Custom domains**. El dominio sí se paga (al registrador); Cloudflare no cobra por conectarlo.

**Respaldo de la base de datos.**
- D1 guarda el historial de los últimos 7 días en el plan gratuito («Time Travel»): `npx wrangler d1 time-travel info rc-confecciones`.
- En el panel: **Copia de seguridad → Descargar copia** guarda productos, catálogo, galería y contacto en un archivo (las fotos
  subidas desde el panel van como enlace, no la foto en sí).
- Copia completa (incluye cotizaciones, pedidos y fotos): `npx wrangler d1 export rc-confecciones --remote --output=respaldo.sql`.
  Ese archivo contiene datos de clientes: **no lo subas a GitHub**.

**Publicar desde GitHub (que se publique solo con cada `git push`).** En Cloudflare: **Workers & Pages → Create application →
Pages → Connect to Git**, eliges el repositorio, comando de compilación `npm run build` y carpeta de salida `dist`.
Cloudflare toma del `wrangler.toml` la conexión a la base; si el panel no la muestra, agrégala en **Settings → Bindings** como
D1 con el nombre `DB`, y guarda los secretos en **Settings → Variables and Secrets**. Ojo: **las migraciones NO se aplican solas**;
siguen siendo `npm run nube:tablas` antes de publicar cambios que toquen la base. Como un proyecto de subida directa no se puede
convertir a Git, esto exige un proyecto de Pages **nuevo** (y cambiar su nombre en los scripts `nube:*`). Para empezar, recomendamos
publicar con comandos (Paso 6) y evaluar GitHub después. **Nunca subas `.dev.vars` a GitHub** (ya está en `.gitignore`).

**Pages y Workers.** Cloudflare recomienda hoy empezar los proyectos nuevos con *Workers*; Pages sigue funcionando. Este proyecto
está hecho para Pages, que es lo correcto para publicarlo ahora. Migrar a Workers es un cambio de configuración posible más adelante.
