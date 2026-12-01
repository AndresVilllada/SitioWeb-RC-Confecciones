import { conSilabas } from "../utils/silabas";

/* Párrafo justificado: el texto llega parejo a los dos lados, sin huecos grandes (ver utils/silabas.js). */
export default function Justificado({ children }) {
  return <p className="justificado">{conSilabas(children)}</p>;
}
