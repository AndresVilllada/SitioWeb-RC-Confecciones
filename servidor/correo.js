// Aviso por correo cuando llega una cotización, usando Resend (https://resend.com, plan gratuito: 100 correos al día).
//
// Configuración (secretos de Cloudflare Pages, ver docs/BACKEND.md):
//   RESEND_API_KEY    clave de Resend (empieza por "re_"). Sin ella NO se envía nada y la página funciona igual.
//   CORREO_AVISOS     a quién le llega el aviso. Si falta, se usa el correo de «Contacto» del panel.
//   CORREO_REMITENTE  quién lo envía. Si falta: "RC Confecciones <onboarding@resend.dev>".
//                     OJO: con onboarding@resend.dev Resend solo entrega al correo con el que se creó
//                     la cuenta de Resend. Para enviar a otros, hay que verificar un dominio propio en Resend.
//
// El aviso NUNCA hace fallar la cotización: ya quedó guardada en la base; si el correo falla, solo se
// anota en los registros de Cloudflare.

const URL_RESEND = "https://api.resend.com/emails";
const REMITENTE_POR_DEFECTO = "RC Confecciones <onboarding@resend.dev>";
const CORREO_SIMPLE = /^[^\s@<>]{1,64}@[^\s@<>]{1,190}\.[^\s@<>]{2,}$/;

const TIPOS = { empresa: "Empresa", club: "Club deportivo", restaurante: "Restaurante", otro: "Otro" };

/** Solo se acepta cambiar la dirección de la API si apunta a esta misma máquina (pruebas automáticas). */
function direccionApi(env) {
  const alternativa = (env.URL_API_CORREO || "").trim();
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(alternativa) ? alternativa : URL_RESEND;
}

/** Escapa texto para meterlo en HTML (los datos vienen de un visitante: nunca se confía en ellos). */
export function escaparHtml(texto) {
  return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

/** Quita saltos de línea y caracteres de control (para el asunto). */
const unaLinea = (t) => String(t ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim();

/** Arma asunto, texto y HTML del aviso. Separado para poder probarlo sin enviar nada. */
export function armarAviso(id, c) {
  const filas = [
    ["Nombre", c.nombre],
    ["Empresa u organización", c.organizacion || "—"],
    ["Correo", c.correo],
    ["Teléfono / WhatsApp", c.telefono],
    ["Tipo de cliente", TIPOS[c.tipoCliente] || c.tipoCliente || "—"],
    ["Prenda", c.prenda],
    ["Cantidad", c.cantidad ?? "—"],
    ["Fecha requerida", c.fecha || "—"],
    ["¿Tiene diseño?", c.diseno === "si" ? "Sí" : "No"],
    ["Mensaje", c.mensaje || "—"],
  ];
  const asunto = unaLinea(`Nueva cotización #${id}: ${c.prenda} (${c.nombre})`).slice(0, 150);
  const texto = [`Llegó una nueva cotización (#${id}) desde la página.`, "", ...filas.map(([k, v]) => `${k}: ${v}`), "",
    "Puedes verla y cambiar su estado en el panel de administración (/admin).",
    "Si respondes a este correo, la respuesta le llega directo al cliente."].join("\n");
  const html = `<div style="font-family:Arial,sans-serif;color:#1d2433;max-width:560px">
  <h2 style="margin:0 0 12px">Nueva cotización #${escaparHtml(id)}</h2>
  <table style="border-collapse:collapse;width:100%">
    ${filas.map(([k, v]) => `<tr><td style="padding:6px 10px;border-bottom:1px solid #e3e6ec;font-weight:bold;vertical-align:top;white-space:nowrap">${escaparHtml(k)}</td><td style="padding:6px 10px;border-bottom:1px solid #e3e6ec;white-space:pre-wrap">${escaparHtml(v)}</td></tr>`).join("\n    ")}
  </table>
  <p style="margin-top:16px;color:#5b6475;font-size:13px">Puedes verla y cambiar su estado en el panel de administración (/admin).<br>Si respondes a este correo, la respuesta le llega directo al cliente.</p>
</div>`;
  return { asunto, texto, html };
}

/** ¿A quién se envía? Primero CORREO_AVISOS; si no, el correo de «Contacto» guardado en la base. */
async function destinatario(env) {
  const fijo = (env.CORREO_AVISOS || "").trim();
  if (fijo) return fijo.split(",").map((s) => s.trim()).filter((s) => CORREO_SIMPLE.test(s));
  const fila = await env.DB.prepare("SELECT correo FROM contacto WHERE id = 1").first().catch(() => null);
  const correo = (fila?.correo || "").trim();
  return CORREO_SIMPLE.test(correo) ? [correo] : [];
}

/**
 * Envía el aviso de una cotización. Devuelve { enviado, motivo } y nunca lanza error.
 * `fetchFn` se puede cambiar en las pruebas.
 */
export async function avisarCotizacion(env, id, c, fetchFn = fetch) {
  try {
    const clave = (env.RESEND_API_KEY || "").trim();
    if (!clave) return { enviado: false, motivo: "sin-configurar" };
    const para = await destinatario(env);
    if (para.length === 0) {
      console.warn("Aviso de cotización: no hay destinatario (configura CORREO_AVISOS o el correo de Contacto en el panel).");
      return { enviado: false, motivo: "sin-destinatario" };
    }
    const { asunto, texto, html } = armarAviso(id, c);
    const cuerpo = { from: (env.CORREO_REMITENTE || "").trim() || REMITENTE_POR_DEFECTO, to: para, subject: asunto, text: texto, html };
    if (CORREO_SIMPLE.test(c.correo || "")) cuerpo.reply_to = c.correo;

    // Clave de idempotencia = número + huella del contenido. Con solo el número, dos bases de datos distintas
    // (o una base reiniciada) que usen la misma cuenta de Resend repiten "cotizacion-2" con otro contenido y
    // Resend responde 409. Con la huella, un reintento IDÉNTICO sigue sin duplicarse y uno distinto sí pasa.
    const cuerpoTexto = JSON.stringify(cuerpo);
    const huella = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(cuerpoTexto))))
      .slice(0, 8).map((b) => b.toString(16).padStart(2, "0")).join("");

    const r = await fetchFn(direccionApi(env), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${clave}`,
        "Content-Type": "application/json",
        "Idempotency-Key": `cotizacion-${id}-${huella}`, // un reintento idéntico no se manda dos veces
      },
      body: cuerpoTexto,
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) {
      const detalle = (await r.text().catch(() => "")).slice(0, 300);
      console.error(`Aviso de cotización #${id}: Resend respondió ${r.status}. ${detalle}`);
      return { enviado: false, motivo: `resend-${r.status}` };
    }
    return { enviado: true };
  } catch (e) {
    console.error(`Aviso de cotización #${id}: no se pudo enviar el correo.`, e?.message || e);
    return { enviado: false, motivo: "error" };
  }
}
