import { useAdmin } from "../../context/AdminContext";
import { useTituloPagina } from "../../hooks/useTituloPagina";
import AccesoAdmin from "./AccesoAdmin";
import PanelAdmin from "./PanelAdmin";

/* /admin: si no hay sesión muestra el acceso (entrar o crear cuenta); si hay sesión, el panel */
export default function Admin() {
  useTituloPagina("Administración");
  const { sesion, cargando, modo } = useAdmin();

  let contenido;
  if (modo === "sin-conexion") {
    contenido = (
      <>
        <h1 className="titulo-seccion">Administración</h1>
        <p className="mensaje error" role="alert">
          No hay conexión con el servidor, así que por ahora no se puede entrar al panel. Revisa tu internet y
          recarga la página en unos minutos.
        </p>
      </>
    );
  } else if (cargando) {
    contenido = <p className="mensaje" role="status">Cargando…</p>;
  } else {
    contenido = sesion ? <PanelAdmin /> : <AccesoAdmin />;
  }

  return (
    <section className="seccion">
      <div className="contenedor admin">{contenido}</div>
    </section>
  );
}
