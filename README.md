# RC Confecciones — sitio web en React

Sitio de RC Confecciones hecho con **React + Vite** (JavaScript), con **servidor y base de datos SQL en Cloudflare** (Pages Functions + D1), todo dentro del **plan gratuito**. Cada módulo es una página, con el diseño de la paleta «Noche y acero».

**Publicarlo en internet:** sigue [`docs/PUBLICAR_CLOUDFLARE.md`](docs/PUBLICAR_CLOUDFLARE.md).

## Requisitos del documento y dónde está cada uno

| Requisito | Dónde está |
|---|---|
| Catálogo detallado de lo que hace la empresa | Página **Catálogo** (`/catalogo`) con carrusel de fotos por servicio |
| Cotizaciones con formulario | Página **Cotizaciones** (`/cotizaciones`): validación, se **guarda en la base de datos** y se envía por WhatsApp con su número |
| Carrito para añadir compras | **Panel del carrito**: se desliza desde la derecha sobre cualquier página (botón «Carrito» del menú o al pulsar «Añadir al carrito»), con fotos, cantidades y total; el pedido se **guarda en la base de datos** y se envía por WhatsApp |
| Sección donde se venden las prendas | Página **Tienda** (`/tienda`) |
| Usuario para que los administradores se registren y modifiquen la página | **Panel de administración** (`/admin`): crear cuenta, iniciar sesión, ver y atender **cotizaciones y pedidos**, y editar productos, catálogo, galería y contacto. Todo queda en el servidor y lo ven todos los visitantes |

## Dos maneras de funcionar

| | Con servidor (Cloudflare o `npm run api:dev`) | Sin servidor (doble clic en `dist-demo/`, o `npm run dev` solo) |
|---|---|---|
| Productos, catálogo, galería, contacto | En la base de datos D1: **todos** ven los cambios | En el navegador de ese computador |
| Cuentas de administrador | En el servidor (contraseña cifrada, cookie de sesión) | En el navegador |
| Cotizaciones y pedidos | Se guardan con número y se ven en el panel; las cotizaciones avisan por correo a la empresa y los pedidos van por WhatsApp | Solo por WhatsApp |

La página decide sola: si `/api` responde, usa el servidor (`src/utils/api.js`).

## Cómo ejecutarlo

Necesitas [Node.js](https://nodejs.org) 20 o superior.

**Completo (página + servidor + base de datos), igual que en Cloudflare:**

```bash
npm install                      # solo la primera vez
cp .dev.vars.example .dev.vars   # solo la primera vez (en Windows: copia el archivo y renómbralo)
npm run api:crear-tablas         # solo la primera vez
npm run api:sembrar              # solo la primera vez
npm run build                    # compila la página (repítelo si cambias el código)
npm run api:dev                  # abre http://localhost:8788
```

**Solo la página, para cambiar el diseño** (recarga sola al guardar): `npm run dev` → http://localhost:5173. Si a la vez está corriendo `npm run api:dev` en otra terminal, usa el servidor; si no, funciona en modo sin servidor.

**Publicar en internet:** [`docs/PUBLICAR_CLOUDFLARE.md`](docs/PUBLICAR_CLOUDFLARE.md) (gratis, `npm run nube:publicar`).

> No abras el `index.html` de la raíz del proyecto con doble clic: en React hay que usar `npm run dev` (o subir `dist/`). La excepción es la carpeta `dist-demo/`, que sí se abre con doble clic (ver «Presentar sin servidor»).
> Abre siempre la **misma dirección** (por ejemplo `http://localhost:5173`): los datos del panel de administración quedan guardados por dirección.

## Presentar sin servidor (doble clic)

Si el computador de la presentación no tiene Node, o no se pueden abrir puertos, usa la versión de un solo archivo:

```bash
npm run build:demo     # crea la carpeta dist-demo/
```

`dist-demo/` tiene un `index.html` (el JavaScript y el CSS van adentro) y la carpeta `imagenes/`. Cópiala completa al computador de la presentación (USB, correo o nube) y abre `index.html` con doble clic en Chrome, Edge o Firefox.

- Extrae la carpeta antes de abrirla: si abres el `index.html` desde dentro de un zip, el logo no aparece.
- No necesita Node, servidor ni puertos. Solo los botones de WhatsApp necesitan internet, para abrir WhatsApp.
- Lo que se edite en el panel queda guardado en ese navegador de ese computador. Para llevarlo a otro: **Copia de seguridad → Descargar copia**, y en el otro **Cargar copia**.
- Si cambias fotos, datos o código, vuelve a correr `npm run build:demo` y copia la carpeta otra vez.

## Probar en celular

- **Sin celular, desde el computador:** abre el sitio, pulsa `F12` y luego el icono del celular (o `Ctrl+Shift+M`). Simula una pantalla táctil y las fotos se deslizan arrastrando con el mouse.
- **En tu celular, con la misma red Wi-Fi** (por ejemplo, en casa): corre `npm run dev -- --host` y abre en el celular la dirección «Network» que muestra la terminal. Las redes de las universidades suelen bloquearlo.
- **Con un enlace público:** sube la carpeta `dist/` (resultado de `npm run build`) a netlify.com/drop o a GitHub Pages. En Netlify Drop, para que el enlace quede público y no caduque, hay que reclamar el sitio iniciando sesión.

## Páginas

| Dirección | Página |
|---|---|
| `#/` | Inicio: portada con el logo grande y carrusel «Nuestros trabajos» (aparece cuando hay fotos en la galería) |
| `#/nosotros` | Quiénes somos, misión, visión y principios |
| `#/catalogo` | Catálogo |
| `#/tienda` | Tienda (el carrito es un panel que se abre sobre cualquier página, no tiene dirección propia) |
| `#/cotizaciones` | Formulario de cotización |
| (pie de página) | Datos de contacto: aparecen abajo en todas las páginas del sitio |
| `#/admin` | Administración: página aparte, sin menú ni pie del sitio. No hay enlace público a ella: se entra escribiendo la dirección (`.../#/admin`) |

## Panel de administración

1. Entra a la dirección `#/admin` (por ejemplo `http://localhost:5173/#/admin`). Es una página aparte del sitio y no tiene enlace público.
2. **Crear cuenta**: nombre, correo, contraseña (mínimo 8 caracteres) y el **código de invitación**.
   Con servidor, el código es el secreto `CODIGO_INVITACION` (en tu computador está en `.dev.vars`; en Cloudflare se guarda con `npm run nube:codigo`). En la versión sin servidor está en `src/config.js`. Por defecto es `RC-ADMIN-2026`: **cámbialo** antes de publicar.
3. Dentro del panel:
   - **Cotizaciones** y **Pedidos** (solo con servidor): lo que mandan los clientes, con su número, fecha y datos; se filtra y se marca el estado (nueva → contactada → cerrada; nuevo → confirmado → entregado).
   - **Productos**: nombre, precio, descripción y fotos; añadir, eliminar y ordenar.
   - **Catálogo**: título, descripción y fotos de cada servicio.
   - **Galería**: fotos del carrusel «Nuestros trabajos» de la página de inicio.
   - **Contacto**: WhatsApp, Instagram, correo y ubicación.
   - **Copia de seguridad**: descargar y cargar los datos, o volver a los originales.

### Con servidor y sin servidor

- **Con servidor** (Cloudflare): las cuentas y los cambios quedan en la base de datos y los ven todos. Las contraseñas se cifran en el servidor (PBKDF2 con sal) y el código de invitación no está en la página. Detalle en `docs/BACKEND.md`.
- **Sin servidor** (versión de doble clic): las cuentas y los cambios quedan en el navegador. Para llevarlos a otro computador: **Copia de seguridad → Descargar copia**, y en el otro **Cargar copia**. Esa misma copia se puede cargar después en el panel con servidor para subir todo a la página publicada.

## Efectos de la página

- **Portada animada (Inicio):** el título entra «cerrándose», el lema aparece palabra por palabra, el fondo tiene un brillo que se mueve despacio y una flecha invita a bajar.
- **Aparecer al bajar:** títulos, tarjetas, galería y formularios aparecen suavemente (en cascada) cuando llegan a la pantalla. Lo hace el hook `src/hooks/useAparecerAlBajar.js` con `IntersectionObserver`; no se aplica en Administración.
- **Carrusel del Inicio («Nuestros trabajos»):** `CarruselInicio.jsx`; las fotos pasan solas cada 3 segundos y sin fin, aunque el mouse esté encima. Tiene flechas y se desliza con el dedo. El tiempo se cambia en `CADA`, al inicio del archivo.
- **Fotos en grande:** al tocar una foto de cualquier carrusel se abre a pantalla completa (`VisorFotos.jsx`), con flechas, miniaturas, contador, deslizar con el dedo (y hacia abajo para cerrar), teclado (flechas, Esc) y cierre con la X o tocando el fondo.
- **Botón flotante de WhatsApp:** en la esquina de todas las páginas públicas, con un pulso suave; usa el número de la pestaña Contacto.
- **Calendario en Cotizaciones:** `SelectorFecha.jsx`, sin librerías; bloquea días pasados.
- Si el equipo tiene activado «reducir movimiento», todo se muestra sin animaciones, menos el carrusel del Inicio, que sigue pasando.

## El carrito (panel que se desliza)

- Se abre con el botón **Carrito (n)** del menú, desde cualquier página, y también solo al pulsar **Añadir al carrito** en la Tienda.
- Se cierra con la **X**, la tecla **Esc**, un clic en el fondo oscuro o **Seguir comprando**. Si se cambia de página (o con el botón «Atrás») también se cierra.
- Muestra la foto, el nombre y el precio de cada prenda, con botones para cambiar la cantidad o quitarla, el total y **Pedir por WhatsApp**. Vacío, ofrece un botón para ir a la Tienda.
- Mientras está abierto la página de atrás no se desplaza, el teclado (Tab) se queda dentro del panel y al cerrarlo el foco vuelve al botón que lo abrió. En celular ocupa todo el ancho.
- Si prefieres que se abra **solo** con el botón «Carrito» (y no al añadir una prenda), en `src/components/Layout.jsx` la función `anadir` deja de llamar a `abrirPanel()`.
- El carrito se guarda en el navegador: sigue ahí al recargar o cambiar de página.

## Pedidos y cotizaciones por WhatsApp

No se cobra en línea: **«Pedir por WhatsApp»** (carrito) y **«Enviar solicitud»** (cotización) la guarda y avisa por correo a la empresa; el carrito abre WhatsApp con el mensaje ya escrito, y la empresa lo confirma por ahí.

Con servidor, antes de abrir WhatsApp se **guarda** el pedido o la cotización en la base de datos; el mensaje lleva su número (por ejemplo «Pedido #12») y aparece en el panel. Los precios del pedido los pone el servidor, no el navegador. Si el servidor no responde, igual se abre WhatsApp (sin número), para no perder al cliente.

Para que lleguen al WhatsApp de la empresa, escribe el número en el panel (**Contacto → WhatsApp**, con el 57 al inicio y sin espacios, ej. `573001234567`) o en `src/data/contacto.js`. Mientras esté vacío, WhatsApp deja elegir a quién enviarlo (sirve para probar).

Los archivos del formulario (logo, referencias) no viajan en el mensaje: se adjuntan en el chat de WhatsApp.

## Cómo agregar fotos

**Opción 1: desde el panel (rápido).** En Productos, Catálogo o Galería pulsa **Subir fotos**. Se reducen automáticamente (JPG de máximo 900 px) y, al guardar, se suben al servidor (en la versión sin servidor quedan en ese navegador). Máximo 8 por producto o servicio y 12 en la galería; con servidor, hasta 20 fotos nuevas por cada «Guardar cambios». Con 2 o más fotos aparece el carrusel con flechas.

**Cómo se ven las fotos.** Se muestran **completas, sin recortar**, dentro de una caja cuadrada (en el carrusel del Inicio la caja es vertical, 4:5, y se ven 3 fotos a la vez en computador, 2 en tableta y 1 en celular); si la foto no tiene esa proporción queda un fondo oscuro a los lados o arriba y abajo. Funcionan bien las fotos verticales o cuadradas de prendas. En el Catálogo, con 2 o 4 servicios las tarjetas se acomodan en 2 columnas (2 × 2); con 3, 5 o 6, en 3 columnas; en celular, en una.

**Opción 2: en el código (para que las vean todos).**
1. Copia las fotos a `public/imagenes/`.
2. Pon las rutas en `src/data/productos.js` o `src/data/servicios.js`:
   ```js
   fotos: ["imagenes/chaleco-1.jpg", "imagenes/chaleco-2.jpg"]
   ```
   (también sirve **Añadir ruta** en el panel).

### Fotos que ya trae el sitio (versión unida con la de Andrés)

El sitio ya incluye **21 fotos reales** de la empresa en `public/imagenes/`, una carpeta por servicio:

| Carpeta | Fotos | Se ven en |
|---|---|---|
| `empresarial/` | chaquetas con logo y chalecos | Catálogo · *Confección empresarial*; los chalecos también en la Tienda |
| `deportiva/` | camisetas, uniformes de fútbol, chaqueta | Catálogo · *Ropa deportiva*; las camisetas también en la Tienda |
| `personalizado/` | vitrinas, hoodies, chaqueta universitaria | Catálogo · *Diseño personalizado*; la chaqueta universitaria también en la Tienda |
| `eventos/` | hoodies, camisetas y chaquetas de eventos | Catálogo · *Prendas para eventos nacionales e internacionales* |
| `galeria/` | 10 fotos verticales (960 × 1200) para el carrusel; 4 llevan fondo de estudio puesto con un retoque automático, sin cambiar la prenda | Inicio · *Nuestros trabajos* |

- El **Catálogo** trae los 4 servicios de la versión del equipo (2 × 2). Los textos y las rutas están en `src/data/servicios.js`.
- Los nombres de archivo van **sin ñ ni tildes** (`diseno1.jpeg`, no `diseño1.jpeg`): con ñ pueden dañarse al comprimir el proyecto o abrirlo en otro computador.
- La **Tienda** trae 3 prendas de ejemplo (chaleco, chaqueta universitaria y camiseta deportiva), todas con foto. Se agregan o quitan desde el panel (pestaña Productos) o en `src/data/productos.js`.
- **Logo:** en el **Inicio** va grande en la portada (`public/imagenes/logo-transparente.png`, versión sin fondo del logo) y el encabezado no lo repite; en las demás páginas queda pequeño en la esquina izquierda (`logo.jpg`). Está en `Encabezado.jsx` (esquina) e `Inicio.jsx` (portada).
- **(Versión sin servidor) Si ya habías guardado cambios desde el panel en tu navegador**, esos datos viejos tienen prioridad sobre los iniciales y no verás las fotos nuevas. Solución: Administración → **Copia de seguridad** → **Volver a los datos originales**. (Si quieres conservar lo que tenías, descarga antes la copia.)

## Backend y base de datos

Servidor con base de datos SQL: Cloudflare Pages Functions + D1, con cuentas de administrador, productos, catálogo, fotos, cotizaciones y pedidos. **Ya está conectado a la página.** Tiene **124 pruebas automáticas** de la API:

```bash
npm run api:dev        # en una terminal
npm run api:probar     # en otra: pruebas automáticas
```

Las pruebas modifican la base, así que espera una base recién creada: para repetirlas desde cero, borra la carpeta `.wrangler/` y vuelve a correr `api:crear-tablas` y `api:sembrar`.

Todo el detalle (tablas, API, seguridad, límites del plan gratis) está en **`docs/BACKEND.md`**; cómo publicarlo, en **`docs/PUBLICAR_CLOUDFLARE.md`**.

## Estructura del proyecto

```
db/ servidor/ functions/  base de datos y API (ver docs/BACKEND.md)
docs/                     BACKEND.md (servidor) y PUBLICAR_CLOUDFLARE.md (cómo subirlo)
public/_headers           cabeceras de seguridad que Cloudflare aplica a la página
pruebas/                  pruebas automáticas de la API
public/imagenes/          logo y fotos (se sirven tal cual)
src/
  main.jsx                arranque: monta <App /> en la página
  App.jsx                 define las rutas (una por página)
  config.js               código de invitación (solo versión sin servidor)
  estilos.css             el CSS del proyecto (colores en :root, al inicio)
  components/             piezas que se reutilizan
    Layout, Encabezado, Pie, Carrusel, VisorFotos, FotoPendiente, ProductoTarjeta, PanelCarrito,
    SelectorFecha, BotonWhatsApp, Justificado (párrafos parejos), CarruselInicio (fotos del Inicio)
  pages/                  una página por archivo
    Inicio, Nosotros, Catalogo, Tienda, Cotizaciones, NoEncontrada
    admin/                Admin, AccesoAdmin, PanelAdmin, Solicitudes (cotizaciones y pedidos),
                          EditorLista, EditorFotos, EditorGaleria, EditorContacto, CopiaSeguridad
  context/
    DatosContext.jsx      productos, servicios, galería y contacto (del servidor o del navegador)
    AdminContext.jsx      cuentas y sesión de administrador (servidor o navegador)
  hooks/
    useCarrito.js         lógica del carrito (añadir, cantidades, total, guardado)
    useTituloPagina.js    título de la pestaña según la página
  data/                   datos iniciales (productos, servicios, principios, galería, contacto)
  utils/                  api.js (conexión con el servidor), formato de precios, WhatsApp, contraseñas, imágenes, sílabas
```

## Equivalencias HTML + JavaScript → React

| Antes (HTML + JS) | Ahora (React) |
|---|---|
| Una página `index.html` con anclas (`#catalogo`) | Una ruta por página (`react-router-dom`) |
| `class="..."` | `className="..."` |
| `for="..."` en `<label>` | `htmlFor="..."` |
| `maxlength`, `minlength` | `maxLength`, `minLength` |
| Tarjetas escritas a mano en el HTML | `.map()` sobre una lista de datos |
| `document.getElementById(...)` y `createElement` | Ya no hacen falta: React dibuja según el **estado** |
| Variable `carrito` + `actualizarCarrito()` | Hook `useCarrito` (`useReducer`) y el componente `PanelCarrito` |
| Mostrar/ocultar el carrito con `classList.add("abierto")` | Estado `panelAbierto` en `Layout`; el panel recibe `abierto` y React pone o quita la clase |
| `addEventListener("click", ...)` | `onClick={...}` en el botón |
| Contador de caracteres con evento `input` | `useState` + `onChange` en el textarea |
| Misma tarjeta copiada en varios lugares | Un componente (`Carrusel`, `ProductoTarjeta`) que se reutiliza |

La idea de React: cuando cambia el **estado** (el carrito, lo que se escribe, la sesión), la pantalla se vuelve a dibujar sola.

## Pendiente

- **Publicarlo** en Cloudflare (`docs/PUBLICAR_CLOUDFLARE.md`) y probarlo con la cuenta real.
- Precios reales, datos de contacto reales (WhatsApp, correo) y más productos con sus fotos (se cargan desde el panel).
- Para más adelante: cambiar o recuperar la contraseña del administrador.
- Aviso por correo de cada cotización (Resend): ya está hecho; solo falta poner la clave con `npm run nube:correo` y volver a publicar (ver `docs/PUBLICAR_CLOUDFLARE.md`).
- Entregables en documento, según el documento de instrucciones: requisitos funcionales y no funcionales, y propuesta del sitio web.
- Plan de demostración en `GUION_DEMO.md`.
