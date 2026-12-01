import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { CODIGO_INVITACION } from "../config";
import { hashClave, nuevaSal } from "../utils/claves";
import { api } from "../utils/api";
import { useDatos } from "./DatosContext";

/* Cuentas de administrador.
   - Con servidor: registro, inicio y cierre de sesión en /api/auth/*. La sesión es una cookie
     HttpOnly que pone el servidor; el código de invitación lo revisa el servidor.
   - Sin servidor (versión de doble clic): las cuentas se guardan en este navegador, como en el prototipo. */

const CLAVE_ADMINS = "rc-admins";
const CLAVE_SESION = "rc-sesion";

/* ---------- Modo local (sin servidor) ---------- */
function leerAdmins() {
  try {
    const lista = JSON.parse(localStorage.getItem(CLAVE_ADMINS));
    return Array.isArray(lista) ? lista : [];
  } catch {
    return [];
  }
}

function guardarAdmins(lista) {
  try {
    localStorage.setItem(CLAVE_ADMINS, JSON.stringify(lista));
    return true;
  } catch {
    return false;
  }
}

function leerSesionLocal() {
  try {
    const sesion = JSON.parse(sessionStorage.getItem(CLAVE_SESION));
    if (sesion && leerAdmins().some((a) => a.correo === sesion.correo)) {
      return { nombre: String(sesion.nombre), correo: String(sesion.correo) };
    }
  } catch {
    /* sin sesión */
  }
  return null;
}

function guardarSesionLocal(datos) {
  try {
    if (datos) sessionStorage.setItem(CLAVE_SESION, JSON.stringify(datos));
    else sessionStorage.removeItem(CLAVE_SESION);
  } catch {
    /* la sesión dura mientras la página siga abierta */
  }
}

const local = {
  async registrar({ nombre, correo, clave, codigo }) {
    if (codigo.trim() !== CODIGO_INVITACION) {
      return { ok: false, error: "El código de invitación no es correcto." };
    }
    const mail = correo.trim().toLowerCase();
    const admins = leerAdmins();
    if (admins.some((a) => a.correo === mail)) {
      return { ok: false, error: "Ya existe una cuenta con ese correo." };
    }
    const sal = nuevaSal();
    const nuevo = { nombre: nombre.trim(), correo: mail, sal, hash: await hashClave(sal, clave) };
    if (!guardarAdmins([...admins, nuevo])) {
      return { ok: false, error: "No se pudo guardar la cuenta en este navegador." };
    }
    return { ok: true, admin: { nombre: nuevo.nombre, correo: nuevo.correo } };
  },

  async entrar({ correo, clave }) {
    const mail = correo.trim().toLowerCase();
    const admin = leerAdmins().find((a) => a.correo === mail);
    const hash = admin ? await hashClave(admin.sal, clave) : null;
    if (!admin || hash !== admin.hash) {
      return { ok: false, error: "Correo o contraseña incorrectos." };
    }
    return { ok: true, admin: { nombre: admin.nombre, correo: admin.correo } };
  },
};

/* ---------- Modo servidor ---------- */
const servidor = {
  async registrar({ nombre, correo, clave, codigo }) {
    const r = await api("/auth/registro", { metodo: "POST", cuerpo: { nombre, correo, clave, codigo } });
    return r.ok ? { ok: true, admin: r.datos.admin } : { ok: false, error: r.error };
  },

  async entrar({ correo, clave }) {
    const r = await api("/auth/login", { metodo: "POST", cuerpo: { correo, clave } });
    return r.ok ? { ok: true, admin: r.datos.admin } : { ok: false, error: r.error };
  },
};

/* ---------- Contexto ---------- */
const Contexto = createContext(null);

export function AdminProvider({ children }) {
  const { modo } = useDatos();
  // undefined = todavía no se sabe (preguntando al servidor); null = sin sesión
  const [sesion, setSesion] = useState(undefined);

  // Al saber el modo, se revisa si ya hay una sesión abierta
  useEffect(() => {
    if (modo === "cargando") return undefined;
    if (modo === "local") {
      setSesion(leerSesionLocal());
      return undefined;
    }
    if (modo !== "servidor") {
      setSesion(null);
      return undefined;
    }
    let vigente = true;
    api("/auth/yo").then((r) => {
      if (vigente) setSesion(r.ok ? r.datos.admin : null);
    });
    return () => {
      vigente = false;
    };
  }, [modo]);

  const valor = useMemo(() => {
    const motor = modo === "servidor" ? servidor : local;

    async function conSesion(promesa) {
      const r = await promesa;
      if (r.ok) {
        if (modo === "local") guardarSesionLocal(r.admin);
        setSesion(r.admin);
      }
      return r;
    }

    return {
      sesion,
      cargando: sesion === undefined,
      modo,

      registrar: (datos) => conSesion(motor.registrar(datos)),
      entrar: (datos) => conSesion(motor.entrar(datos)),

      async salir() {
        if (modo === "servidor") await api("/auth/logout", { metodo: "POST" });
        else guardarSesionLocal(null);
        setSesion(null);
      },

      /* El servidor respondió 401 (la sesión venció): se vuelve a la pantalla de acceso */
      sesionVencida() {
        setSesion(null);
      },
    };
  }, [sesion, modo]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useAdmin() {
  return useContext(Contexto);
}
