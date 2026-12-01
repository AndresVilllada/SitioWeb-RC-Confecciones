/* Pone "guiones invisibles" entre las sílabas de las palabras largas.
   Sirve para que los textos JUSTIFICADOS no dejen huecos grandes: el navegador puede partir la palabra
   al final del renglón (y solo ahí se ve el guion). No todos los navegadores saben partir en español. */

const GUION = "­";
const VOCAL = /[aeiouáéíóúü]/i;
const FUERTE = /[aeoáéó]/i;
const TILDE_DEBIL = /[íú]/i;
const PAREJAS = /^(?:[bcfgkpt][lr]|dr|ch|ll|rr)$/i;   // consonantes que no se separan

// ¿Dos vocales seguidas van en sílabas distintas? (hiato)
const esHiato = (a, b) => (FUERTE.test(a) && FUERTE.test(b)) || TILDE_DEBIL.test(a) || TILDE_DEBIL.test(b);

// Posiciones de la palabra donde empieza cada sílaba nueva
function cortes(p) {
  const lista = [];
  let i = 0;
  while (i < p.length) {
    if (!VOCAL.test(p[i])) { i++; continue; }
    let j = i + 1;
    while (j < p.length && !VOCAL.test(p[j])) j++;
    if (j >= p.length) break;
    const n = j - i - 1;   // consonantes entre las dos vocales
    if (n === 0) { if (esHiato(p[i], p[j])) lista.push(j); }
    else if (n === 1) lista.push(j - 1);
    else lista.push(PAREJAS.test(p.slice(j - 2, j)) ? j - 2 : j - 1);
    i = j;
  }
  return lista;
}

// «despues»: cuántas letras, como mínimo, quedan en el renglón siguiente
function partir(palabra, despues = 3) {
  // "que", "qui", "gue", "gui": esa u no suena; se cambia por una consonante solo para buscar los cortes
  const guia = palabra.replace(/qu(?=[eiéí])/gi, "qq").replace(/gu(?=[eiéí])/gi, "gg");
  let salida = "", desde = 0;
  for (const c of cortes(guia)) {
    const mudo = /^(?:qq|gg)$/i.test(guia.slice(c - 1, c + 1));   // no cortar dentro de "qu" / "gu"
    const donde = mudo ? c - 1 : c;
    if (donde < 2 || palabra.length - donde < despues || donde <= desde) continue;   // mínimo 2 letras antes
    salida += palabra.slice(desde, donde) + GUION;
    desde = donde;
  }
  return salida + palabra.slice(desde);
}

/** Devuelve el texto listo para justificar.
    La última palabra solo se parte si es muy larga: un pedacito solo en el último renglón se ve mal. */
export function conSilabas(texto) {
  const t = String(texto ?? "");
  const ultima = t.search(/[a-záéíóúüñ]+[^a-záéíóúüñ]*$/i);
  const corte = ultima < 0 ? t.length : ultima;
  return t.slice(0, corte).replace(/[a-záéíóúüñ]{6,}/gi, (p) => partir(p))
    + t.slice(corte).replace(/[a-záéíóúüñ]{11,}/gi, (p) => partir(p, 6));
}
