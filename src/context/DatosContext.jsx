import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { PRODUCTOS_INICIALES } from "../data/productos";
import { SERVICIOS_INICIALES } from "../data/servicios";
import { CONTACTO_INICIAL } from "../data/contacto";
import { GALERIA_INICIAL } from "../data/galeria";
import { PERMITIR_MODO_LOCAL, SIN_SERVIDOR, api } from "../utils/api";

/* Aquí viven los datos que se pueden editar desde el panel de administración:
   productos, servicios del catálogo, galería de fotos y datos de contacto.
   Con servidor se leen y se guardan en la base de datos (GET /api/datos y PUT /api/admin/datos).
   Sin servidor (versión de doble clic) se guardan en el navegador, como en el prototipo. */

const CLAVE = "rc-datos";              // datos del modo local
const CLAVE_CACHE = "rc-datos-cache";  // última copia recibida del servidor
export const MAX_FOTOS = 8;
export const MAX_FOTOS_GALERIA = 12;

const INICIALES = {
  productos: PRODUCTOS_INICIALES,
  servicios: SERVICIOS_INICIALES,
  galeria: GALERIA_INICIAL,
  contacto: CONTACTO_INICIAL,
};

/* ---------- Limpieza de datos (por si el archivo importado o lo guardado viene dañado) ---------- */
const texto = (valor, max) => (typeof valor === "string" ? valor.slice(0, max) : "");

function fotosValidas(valor, max) {
  return Array.isArray(valor)
    ? valor.filter((f) => typeof f === "string" && f.length > 0).slice(0, max)
    : [];
}

function idsUnicos(lista) {
  const vistos = new Set();
  return lista.map((item) => {
    let id = item.id;
    let n = 2;
    while (vistos.has(id)) {
      id = item.id + "-" + n;
      n++;
    }
    vistos.add(id);
    return { ...item, id };
  });
}

function normalizarProducto(p, i) {
  if (!p || typeof p !== "object") return null;
  const nombre = texto(p.nombre, 80).trim();
  if (!nombre) return null;
  return {
    id: texto(p.id, 60) || "producto-" + i,
    nombre,
    descripcion: texto(p.descripcion, 300),
    precio: Number.isFinite(p.precio) && p.precio >= 0 ? Math.round(p.precio) : null,
    fotos: fotosValidas(p.fotos, MAX_FOTOS),
  };
}

function normalizarServicio(s, i) {
  if (!s || typeof s !== "object") return null;
  const titulo = texto(s.titulo, 80).trim();
  if (!titulo) return null;
  return {
    id: texto(s.id, 60) || "servicio-" + i,
    titulo,
    texto: texto(s.texto, 400),
    fotos: fotosValidas(s.fotos, MAX_FOTOS),
  };
}

function normalizarContacto(c) {
  const base = { ...CONTACTO_INICIAL, ...(c && typeof c === "object" ? c : {}) };
  return {
    whatsapp: texto(base.whatsapp, 20).replace(/\D/g, ""),
    instagram: texto(base.instagram, 40).replace(/^@/, "").replace(/[^\w.]/g, ""),
    correo: texto(base.correo, 80).trim(),
    ubicacion: texto(base.ubicacion, 120).trim(),
  };
}

export function normalizar(datos) {
  const d = datos && typeof datos === "object" ? datos : {};
  return {
    productos: Array.isArray(d.productos)
      ? idsUnicos(d.productos.map(normalizarProducto).filter(Boolean))
      : INICIALES.productos,
    servicios: Array.isArray(d.servicios)
      ? idsUnicos(d.servicios.map(normalizarServicio).filter(Boolean))
      : INICIALES.servicios,
    galeria: Array.isArray(d.galeria) ? fotosValidas(d.galeria, MAX_FOTOS_GALERIA) : INICIALES.galeria,
    contacto: normalizarContacto(d.contacto),
  };
}

/* ---------- Guardado en el navegador (modo local) ---------- */
function leerLocal() {
  try {
    const guardado = localStorage.getItem(CLAVE);
    if (guardado) return normalizar(JSON.parse(guardado));
  } catch {
    /* sin acceso al almacenamiento: se usan los datos iniciales */
  }
  return normalizar(INICIALES);
}

function escribirLocal(clave, datos) {
  try {
    localStorage.setItem(clave, JSON.stringify(datos));
    return true;
  } catch {
    return false;
  }
}

/* Última copia recibida del servidor: se muestra al instante mientras llega la versión nueva,
   para que la página no "salte" de los datos iniciales a los reales. */
function leerCache() {
  try {
    const guardado = localStorage.getItem(CLAVE_CACHE);
    if (guardado) return normalizar(JSON.parse(guardado));
  } catch {
    /* sin copia */
  }
  return normalizar(INICIALES);
}

const SIN_ESPACIO = "No se pudo guardar: el navegador no tiene más espacio. Prueba con menos fotos.";

/* ---------- Contexto ----------
   modo:
   - "cargando":    preguntando al servidor
   - "servidor":    los datos vienen de la base de datos y se guardan allí
   - "local":       sin servidor (versión de doble clic o npm run dev solo): todo en el navegador
   - "sin-conexion": la página publicada no pudo hablar con el servidor; se muestran los últimos datos conocidos */
const Contexto = createContext(null);

export function DatosProvider({ children }) {
  const [modo, setModo] = useState(SIN_SERVIDOR ? "local" : "cargando");
  const [datos, setDatos] = useState(() => (SIN_SERVIDOR ? leerLocal() : leerCache()));
  // Versión del contenido que el servidor nos dio la última vez (cabecera ETag). Al guardar se devuelve en If-Match:
  // si otra persona guardó mientras tanto, el servidor lo rechaza (412) en vez de borrar sus cambios sin avisar.
  const version = useRef(null);

  // Al abrir la página se piden los datos al servidor
  useEffect(() => {
    if (SIN_SERVIDOR) return undefined;
    let vigente = true;
    api("/datos").then((r) => {
      if (!vigente) return;
      if (r.ok) {
        const limpios = normalizar(r.datos);
        escribirLocal(CLAVE_CACHE, limpios);
        version.current = r.version;
        setDatos(limpios);
        setModo("servidor");
      } else if (PERMITIR_MODO_LOCAL) {
        console.info("RC Confecciones: el servidor no respondió; se usa el modo local (datos en el navegador).");
        setDatos(leerLocal());
        setModo("local");
      } else {
        setModo("sin-conexion");
      }
    });
    return () => {
      vigente = false;
    };
  }, []);

  /* Guarda TODO el contenido. Devuelve { ok: true, datos } o { ok: false, error, sinSesion }. */
  const guardarTodo = useCallback(
    async (nuevos) => {
      const limpios = normalizar(nuevos);
      if (modo === "local") {
        if (!escribirLocal(CLAVE, limpios)) return { ok: false, error: SIN_ESPACIO };
        setDatos(limpios);
        return { ok: true, datos: limpios };
      }
      if (modo !== "servidor") {
        return { ok: false, error: "No hay conexión con el servidor. Recarga la página e intenta de nuevo." };
      }
      // El servidor reemplaza todo y devuelve el contenido guardado (con las fotos nuevas ya convertidas en rutas)
      const encabezados = version.current ? { "If-Match": version.current } : undefined;
      const r = await api("/admin/datos", { metodo: "PUT", cuerpo: limpios, tiempo: 60000, encabezados });
      // 412 = otra persona guardó antes: el servidor ya explica que hay que recargar el panel
      if (!r.ok) return { ok: false, error: r.error, sinSesion: r.estado === 401, conflicto: r.estado === 412 };
      version.current = r.version;
      const guardados = normalizar(r.datos);
      escribirLocal(CLAVE_CACHE, guardados);
      setDatos(guardados);
      return { ok: true, datos: guardados };
    },
    [modo]
  );

  const valor = useMemo(() => {
    // Cada "guardar..." devuelve { ok: true, valor } con la parte ya limpia, o { ok: false, error }
    const guardarParte = (clave) => async (nuevo) => {
      const r = await guardarTodo({ ...datos, [clave]: nuevo });
      return r.ok ? { ok: true, valor: r.datos[clave] } : r;
    };

    return {
      ...datos,
      modo,
      guardarProductos: guardarParte("productos"),
      guardarServicios: guardarParte("servicios"),
      guardarGaleria: guardarParte("galeria"),
      guardarContacto: guardarParte("contacto"),

      exportar: () => JSON.stringify({ version: 1, ...datos }, null, 2),

      importar: async (textoJson) => {
        let crudo;
        try {
          crudo = JSON.parse(textoJson);
        } catch {
          return { ok: false, error: "El archivo no es una copia de seguridad válida." };
        }
        if (!crudo || typeof crudo !== "object" || Array.isArray(crudo)) {
          return { ok: false, error: "El archivo no tiene el formato esperado." };
        }
        return guardarTodo(crudo);
      },

      restaurar: () => guardarTodo(INICIALES),
    };
  }, [datos, modo, guardarTodo]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useDatos() {
  return useContext(Contexto);
}
