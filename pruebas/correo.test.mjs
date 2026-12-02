// Pruebas del aviso por correo (Resend). No necesitan servidor ni internet: se simula la respuesta de Resend.
//     npm run correo:probar
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { armarAviso, avisarCotizacion, escaparHtml } from "../servidor/correo.js";

const cot = {
  nombre: "María Pérez", organizacion: "Mi Empresa <b>S.A.S.</b>", correo: "maria@correo.com", telefono: "3001234567",
  tipoCliente: "empresa", prenda: "Uniforme\r\nBcc: otro@x.com", cantidad: 50, fecha: "2026-12-20", diseno: "si", mensaje: "<script>alert(1)</script>",
};

/** Base de datos falsa: solo responde la consulta del correo de contacto. */
const dbFalsa = (correo) => ({ prepare: () => ({ first: async () => ({ correo }) }) });

/** fetch falso que guarda lo que se le envió. */
function fetchFalso(estado = 200) {
  const llamadas = [];
  const fn = async (url, opciones) => {
    llamadas.push({ url, opciones, cuerpo: JSON.parse(opciones.body) });
    return new Response(JSON.stringify({ id: "x" }), { status: estado });
  };
  return { fn, llamadas };
}

describe("Aviso de cotización por correo", () => {
  test("sin RESEND_API_KEY no envía nada", async () => {
    const f = fetchFalso();
    const r = await avisarCotizacion({ DB: dbFalsa("rc@x.com") }, 1, cot, f.fn);
    assert.deepEqual(r, { enviado: false, motivo: "sin-configurar" });
    assert.equal(f.llamadas.length, 0);
  });

  test("envía a Resend con la clave, destinatario, responder-a y clave de idempotencia", async () => {
    const f = fetchFalso();
    const r = await avisarCotizacion({ DB: dbFalsa("x@x.com"), RESEND_API_KEY: "re_prueba", CORREO_AVISOS: "dueno@rc.co, otro@rc.co" }, 7, cot, f.fn);
    assert.deepEqual(r, { enviado: true });
    const { url, opciones, cuerpo } = f.llamadas[0];
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(opciones.headers.Authorization, "Bearer re_prueba");
    assert.match(opciones.headers["Idempotency-Key"], /^cotizacion-7-[0-9a-f]{16}$/);
    assert.deepEqual(cuerpo.to, ["dueno@rc.co", "otro@rc.co"]);
    assert.equal(cuerpo.reply_to, "maria@correo.com");
    assert.equal(cuerpo.from, "RC Confecciones <onboarding@resend.dev>");
  });

  test("sin CORREO_AVISOS usa el correo de Contacto de la base", async () => {
    const f = fetchFalso();
    await avisarCotizacion({ DB: dbFalsa("contacto@rc.co"), RESEND_API_KEY: "re_prueba" }, 1, cot, f.fn);
    assert.deepEqual(f.llamadas[0].cuerpo.to, ["contacto@rc.co"]);
  });

  test("sin ningún destinatario válido no envía", async () => {
    const f = fetchFalso();
    const r = await avisarCotizacion({ DB: dbFalsa(""), RESEND_API_KEY: "re_prueba" }, 1, cot, f.fn);
    assert.equal(r.motivo, "sin-destinatario");
    assert.equal(f.llamadas.length, 0);
  });

  test("si Resend falla o no hay red, no lanza error", async () => {
    const env = { DB: dbFalsa("rc@x.com"), RESEND_API_KEY: "re_prueba" };
    assert.equal((await avisarCotizacion(env, 1, cot, fetchFalso(403).fn)).motivo, "resend-403");
    assert.equal((await avisarCotizacion(env, 1, cot, async () => { throw new Error("sin red"); })).motivo, "error");
  });

  test("el contenido del visitante se escapa y el asunto queda en una línea", () => {
    const { asunto, html, texto } = armarAviso(3, cot);
    assert.ok(!/[\r\n]/.test(asunto));
    assert.ok(!html.includes("<script>") && html.includes("&lt;script&gt;"));
    assert.ok(!html.includes("<b>S.A.S.</b>"));
    assert.ok(texto.includes("María Pérez") && texto.includes("Sí"));
    assert.equal(escaparHtml(`"'&`), "&quot;&#39;&amp;");
  });
});
