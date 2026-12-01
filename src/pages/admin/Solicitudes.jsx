import { useCallback, useEffect, useState } from "react";
import { useAdmin } from "../../context/AdminContext";
import { api } from "../../utils/api";
import { enlaceWhatsApp } from "../../utils/whatsapp";
import { formatearPesos, formatoFecha, textoPrecio } from "../../utils/formato";

/* Cotizaciones y pedidos que llegaron desde la página (solo con servidor).
   Cada uno tiene un estado que el administrador va cambiando a medida que lo atiende. */

const TIPOS = {
  cotizaciones: {
    titulo: "Cotizaciones recibidas",
    ruta: "/admin/cotizaciones",
    lista: "cotizaciones",
    estados: ["nueva", "contactada", "cerrada", "descartada"],
    vacio: "Todavía no llegan cotizaciones.",
  },
  pedidos: {
    titulo: "Pedidos recibidos",
    ruta: "/admin/pedidos",
    lista: "pedidos",
    estados: ["nuevo", "confirmado", "entregado", "cancelado"],
    vacio: "Todavía no llegan pedidos.",
  },
};

const TIPOS_CLIENTE = { empresa: "Empresa", club: "Club deportivo", restaurante: "Restaurante", otro: "Otro" };
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);

/* La base de datos guarda la hora en UTC ("2026-11-17 15:04:05"); se muestra en la hora de Colombia */
function fechaHora(utc) {
  const d = new Date(String(utc).replace(" ", "T") + "Z");
  return Number.isNaN(d.getTime())
    ? String(utc)
    : d.toLocaleString("es-CO", { timeZone: "America/Bogota", dateStyle: "medium", timeStyle: "short" });
}

export default function Solicitudes({ tipo }) {
  const config = TIPOS[tipo];
  const { sesionVencida } = useAdmin();
  const [filtro, setFiltro] = useState("");
  const [lista, setLista] = useState([]);
  const [total, setTotal] = useState(0);
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");

  const cargar = useCallback(
    async (numero) => {
      setCargando(true);
      setError("");
      const r = await api(config.ruta + "?pagina=" + numero + (filtro ? "&estado=" + filtro : ""));
      setCargando(false);
      if (!r.ok) {
        if (r.estado === 401) sesionVencida();
        setError(r.error);
        return;
      }
      const nuevos = r.datos[config.lista];
      setLista((antes) => (numero === 1 ? nuevos : [...antes, ...nuevos]));
      setTotal(r.datos.total);
      setPagina(numero);
    },
    [config, filtro, sesionVencida]
  );

  useEffect(() => {
    cargar(1);
  }, [cargar]);

  async function cambiarEstado(id, estado) {
    const r = await api(config.ruta + "/" + id, { metodo: "PATCH", cuerpo: { estado } });
    if (!r.ok) {
      if (r.estado === 401) sesionVencida();
      setError(r.error);
      return;
    }
    setLista((antes) => antes.map((it) => (it.id === id ? { ...it, estado } : it)));
  }

  return (
    <div className="editor">
      <h2 className="editor-titulo">{config.titulo}</h2>

      <div className="barra-acciones solicitudes-filtro">
        <label htmlFor={"filtro-" + tipo}>Mostrar:</label>
        <select id={"filtro-" + tipo} value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="">Todos</option>
          {config.estados.map((e) => (
            <option key={e} value={e}>{mayuscula(e)}</option>
          ))}
        </select>
        <button type="button" className="boton-mini" onClick={() => cargar(1)} disabled={cargando}>Actualizar</button>
        <span className="ayuda-campo">{total} en total</span>
      </div>

      {error && <p className="mensaje error" role="alert">{error}</p>}
      {!cargando && !error && lista.length === 0 && <p className="ayuda-campo">{config.vacio}</p>}

      {lista.map((it) => (
        <fieldset key={it.id} className="admin-item solicitud">
          <legend className="admin-item-nombre">
            {tipo === "cotizaciones" ? "Cotización" : "Pedido"} #{it.id}
            <span className={"etiqueta-estado estado-" + it.estado}>{mayuscula(it.estado)}</span>
          </legend>
          <p className="solicitud-fecha">Recibido: {fechaHora(it.creado)}</p>

          {tipo === "cotizaciones" ? <DetalleCotizacion c={it} /> : <DetallePedido p={it} />}

          <div className="admin-item-acciones">
            <label htmlFor={"estado-" + tipo + "-" + it.id}>Estado:</label>
            <select id={"estado-" + tipo + "-" + it.id} value={it.estado} onChange={(e) => cambiarEstado(it.id, e.target.value)}>
              {config.estados.map((e) => (
                <option key={e} value={e}>{mayuscula(e)}</option>
              ))}
            </select>
          </div>
        </fieldset>
      ))}

      {cargando && <p className="mensaje" role="status">Cargando…</p>}
      {!cargando && lista.length < total && (
        <div className="barra-acciones">
          <button type="button" className="boton" onClick={() => cargar(pagina + 1)}>Ver más</button>
        </div>
      )}
    </div>
  );
}

function DetalleCotizacion({ c }) {
  return (
    <dl className="solicitud-datos">
      <dt>Nombre</dt><dd>{c.nombre}</dd>
      {c.organizacion && (<><dt>Organización</dt><dd>{c.organizacion}</dd></>)}
      <dt>Teléfono</dt>
      <dd>
        <a href={enlaceWhatsApp("57" + c.telefono, "Hola " + c.nombre.split(" ")[0] + ", te escribimos de RC Confecciones por tu cotización #" + c.id + ".")} target="_blank" rel="noopener noreferrer">
          {c.telefono} (abrir WhatsApp)
        </a>
      </dd>
      <dt>Correo</dt><dd><a href={"mailto:" + c.correo}>{c.correo}</a></dd>
      <dt>Tipo de cliente</dt><dd>{TIPOS_CLIENTE[c.tipoCliente] || c.tipoCliente}</dd>
      <dt>Prenda</dt><dd>{c.prenda}</dd>
      <dt>Cantidad</dt><dd>{c.cantidad}</dd>
      {c.fecha && (<><dt>La necesita para</dt><dd>{formatoFecha(c.fecha)}</dd></>)}
      <dt>¿Tiene diseño?</dt><dd>{c.diseno === "si" ? "Sí" : "No, necesita ayuda"}</dd>
      {c.mensaje && (<><dt>Detalles</dt><dd className="solicitud-mensaje">{c.mensaje}</dd></>)}
      <dt>Aviso por correo</dt>
      <dd>{c.correoEnviado ? "Enviado al correo de la empresa" : "No se envió al correo: revisa esta cotización aquí en el panel"}</dd>
      <dt>Aceptó el tratamiento de datos</dt><dd>{c.aceptoDatos ? fechaHora(c.aceptoDatos) : "Sin registro (cotización anterior)"}</dd>
    </dl>
  );
}

function DetallePedido({ p }) {
  return (
    <>
      <ul className="solicitud-items">
        {p.items.map((i) => (
          <li key={i.id}>
            {i.cantidad} × {i.nombre} <span className="ayuda-campo">({textoPrecio(i.precio)} c/u)</span>
          </li>
        ))}
      </ul>
      <p className="carrito-total">Total: {p.total === null ? "Por definir" : formatearPesos(p.total)}</p>
      <p className="ayuda-campo">
        Los datos del cliente llegan por WhatsApp: el mensaje del cliente dice «Pedido #{p.id}».
      </p>
    </>
  );
}
