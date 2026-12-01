import { useDatos } from "../context/DatosContext";

/* Pie de todas las páginas del sitio: la marca y los datos de contacto.
   Solo aparecen los datos que ya están guardados en el panel (pestaña Contacto). */
export default function Pie() {
  const { contacto } = useDatos();
  const datos = [
    contacto.instagram && { nombre: "Instagram", texto: "@" + contacto.instagram, enlace: "https://www.instagram.com/" + contacto.instagram, afuera: true },
    contacto.whatsapp && { nombre: "WhatsApp", texto: "+" + contacto.whatsapp, enlace: "https://wa.me/" + contacto.whatsapp, afuera: true },
    contacto.correo && { nombre: "Correo", texto: contacto.correo, enlace: "mailto:" + contacto.correo },
    contacto.ubicacion && { nombre: "Ubicación", texto: contacto.ubicacion },
  ].filter(Boolean);

  return (
    <footer className="pie">
      <p className="pie-marca">RC Confecciones</p>
      <p>Diseño, creación y confección de prendas desde 2022.</p>

      {datos.length > 0 && (
        <address className="pie-contacto">
          <h2>Contacto</h2>
          <ul>
            {datos.map((d) => (
              <li key={d.nombre}>
                <strong>{d.nombre}:</strong>{" "}
                {d.enlace ? (
                  <a href={d.enlace} {...(d.afuera ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{d.texto}</a>
                ) : (
                  d.texto
                )}
              </li>
            ))}
          </ul>
        </address>
      )}

      <p className="pie-derechos">
        © {new Date().getFullYear()} RC Confecciones. Todos los derechos reservados.
      </p>
    </footer>
  );
}
