import { useDatos } from "../../context/DatosContext";
import { useGuardar } from "./useGuardar";

/* Copia de los datos del sitio en un archivo .json.
   - Con servidor: sirve de respaldo, y «Cargar copia» sube al servidor una copia hecha antes
     (por ejemplo, la que se armó en la versión de doble clic).
   - Sin servidor: lleva los cambios de este navegador a otro computador. */
export default function CopiaSeguridad() {
  const { exportar, importar, restaurar, modo } = useDatos();
  const { ocupado, aviso, setAviso, guardar } = useGuardar();
  const conServidor = modo === "servidor";

  function descargar() {
    const blob = new Blob([exportar()], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = "rc-confecciones-copia.json";
    enlace.click();
    URL.revokeObjectURL(url);
    setAviso({ texto: "Copia descargada: rc-confecciones-copia.json" });
  }

  async function cargar(evento) {
    const archivo = evento.target.files[0];
    evento.target.value = "";
    if (!archivo) return;
    const texto = await archivo.text();
    if (conServidor && !window.confirm("¿Reemplazar los productos, el catálogo, la galería y el contacto publicados por los de esta copia? Todos los visitantes verán el cambio.")) return;
    guardar(() => importar(texto), "Copia cargada. Ya se ve en la página.");
  }

  function volverAOriginales() {
    const pregunta = conServidor
      ? "¿Volver a los productos, servicios y datos originales EN LA PÁGINA PUBLICADA? Se pierden los cambios hechos desde el panel (descarga una copia antes si quieres conservarlos)."
      : "¿Volver a los productos, servicios y datos originales? Se pierden los cambios hechos desde el panel.";
    if (!window.confirm(pregunta)) return;
    guardar(restaurar, "Se restauraron los datos originales.");
  }

  return (
    <div className="editor">
      <h2 className="editor-titulo">Copia de seguridad</h2>
      <p className="ayuda-campo">
        {conServidor
          ? "Los cambios se guardan en el servidor. Descarga una copia de vez en cuando como respaldo; con «Cargar copia» puedes subir una copia hecha antes (también la de la versión sin servidor)."
          : "Los cambios se guardan en este navegador. Descarga una copia para llevarlos a otro computador o para recuperarlos si se borran los datos del navegador."}
      </p>

      <fieldset className="admin-item">
        <legend className="admin-item-nombre">Copia de los datos del sitio</legend>
        <div className="barra-acciones">
          <button type="button" className="boton" onClick={descargar}>Descargar copia</button>
          <input type="file" id="cargar-copia" className="oculto-visual" accept="application/json,.json" onChange={cargar} disabled={ocupado} />
          <label className="boton" htmlFor="cargar-copia">Cargar copia</label>
          <button type="button" className="boton boton-peligro" onClick={volverAOriginales} disabled={ocupado}>Volver a los datos originales</button>
        </div>
      </fieldset>

      {ocupado && <p className="mensaje" role="status">Guardando…</p>}
      {aviso && <p className={"mensaje" + (aviso.error ? " error" : "")} role="status">{aviso.texto}</p>}
    </div>
  );
}
