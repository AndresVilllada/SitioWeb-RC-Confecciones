import { textoPrecio } from "../utils/formato";
import Carrusel from "./Carrusel";
import Justificado from "./Justificado";

export default function ProductoTarjeta({ producto, onAnadir }) {
  return (
    <article className="tarjeta producto">
      <Carrusel fotos={producto.fotos} descripcion={producto.nombre} />
      <h2>{producto.nombre}</h2>
      <Justificado>{producto.descripcion}</Justificado>
      <p className="precio">{textoPrecio(producto.precio)}</p>
      <button type="button" className="boton boton-carrito" onClick={() => onAnadir(producto.id)}>
        Añadir al carrito
      </button>
    </article>
  );
}
