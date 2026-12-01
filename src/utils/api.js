/* Conexión con el servidor (Cloudflare Pages Functions + D1).

   La página funciona de dos maneras:
   - "servidor": los datos, las cuentas de administrador, las cotizaciones y los pedidos se guardan
     en la base de datos. Es lo que ocurre en Cloudflare y con  npm run api:dev .
   - "local": todo se guarda en el navegador (como el prototipo). Es la versión para presentar con
     doble clic (dist-demo/) y también  npm run dev  cuando el servidor no está encendido.

   SIN_SERVIDOR es true en la versión de doble clic: ahí ni siquiera se intenta llamar al servidor. */
export const SIN_SERVIDOR =
  import.meta.env.VITE_SIN_SERVIDOR === "1" ||
  (typeof location !== "undefined" && location.protocol === "file:");

/* En desarrollo (npm run dev), si el servidor no responde se pasa solo al modo local.
   En la página publicada NO: ahí un fallo del servidor se muestra como tal. */
export const PERMITIR_MODO_LOCAL = SIN_SERVIDOR || import.meta.env.DEV;

/**
 * Llama a la API y siempre devuelve un objeto (nunca lanza error):
 *   { ok: true,  estado, datos, version }   version = cabecera ETag (el panel la devuelve en If-Match al guardar)
 *   { ok: false, estado, error, campos }   estado 0 = no hubo respuesta (sin conexión o tiempo agotado)
 */
export async function api(ruta, { metodo = "GET", cuerpo, tiempo = 15000, encabezados } = {}) {
  const control = new AbortController();
  const reloj = setTimeout(() => control.abort(), tiempo);
  try {
    const respuesta = await fetch("/api" + ruta, {
      method: metodo,
      credentials: "same-origin",
      headers: cuerpo === undefined && !encabezados ? undefined : { ...(cuerpo === undefined ? {} : { "Content-Type": "application/json" }), ...encabezados },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
      signal: control.signal,
    });
    let datos = null;
    if ((respuesta.headers.get("Content-Type") || "").includes("application/json")) {
      datos = await respuesta.json().catch(() => null);
    }
    if (respuesta.ok && datos !== null) return { ok: true, estado: respuesta.status, datos, version: respuesta.headers.get("ETag") };
    return {
      ok: false,
      estado: respuesta.status,
      error: mensajeDeError(respuesta.status, datos),
      campos: datos?.campos || null,
    };
  } catch {
    return { ok: false, estado: 0, error: "No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.", campos: null };
  } finally {
    clearTimeout(reloj);
  }
}

/* Mensaje en español para mostrar en pantalla. Si el servidor explicó qué campo falló, se usa ese detalle. */
function mensajeDeError(estado, datos) {
  if (datos?.campos) {
    const primero = Object.values(datos.campos)[0];
    if (primero) return primero;
  }
  if (datos?.error) return datos.error;
  if (estado === 404) return "El servidor no está disponible en esta dirección.";
  if (estado >= 500) return "El servidor tuvo un problema. Intenta de nuevo en un momento.";
  return "No se pudo completar la operación (error " + estado + ").";
}

/* Abre WhatsApp después de una espera (por ejemplo, mientras se guarda la cotización).
   Los navegadores bloquean las ventanas que se abren tarde, así que la pestaña se abre vacía
   en el mismo clic y luego se le pone la dirección. */
export function pestanaReservada() {
  const ventana = window.open("", "_blank");
  if (ventana) {
    try {
      ventana.opener = null;   // la pestaña nueva no puede controlar esta página
      ventana.document.title = "Abriendo WhatsApp…";
      ventana.document.body.style.cssText = "font-family:sans-serif;background:#0b0f17;color:#e8eef2;padding:2rem";
      ventana.document.body.textContent = "Abriendo WhatsApp…";
    } catch {
      /* nada que hacer: solo es el texto de espera */
    }
  }
  return {
    ir(enlace) {
      if (ventana && !ventana.closed) ventana.location.href = enlace;
      else window.open(enlace, "_blank", "noopener,noreferrer");
    },
    cerrar() {
      if (ventana && !ventana.closed) ventana.close();
    },
  };
}
