import Justificado from "../components/Justificado";
import { PRINCIPIOS } from "../data/principios";
import { useTituloPagina } from "../hooks/useTituloPagina";

export default function Nosotros() {
  useTituloPagina("Nosotros");

  return (
    <section className="seccion nosotros">
      <div className="contenedor">
        <h1 className="titulo-seccion">¿Quiénes somos?</h1>

        <article className="quienes-somos">
          <Justificado>
            En RC Confecciones somos una empresa dedicada al diseño, creación y confección de prendas para empresas, clubes deportivos y diferentes organizaciones.
          </Justificado>
          <Justificado>
            Desde 2022, trabajamos con dedicación y compromiso para convertir las ideas y necesidades de nuestros clientes en prendas funcionales, cómodas y de excelente calidad.
          </Justificado>
          <Justificado>
            Nos caracteriza la atención personalizada, el cuidado en cada detalle y el compromiso de ofrecer soluciones que se adapten a cada proyecto. Para nosotros, cada cliente es único y cada prenda representa la confianza que depositan en nuestro trabajo.
          </Justificado>
          <Justificado>
            En RC Confecciones no solo confeccionamos prendas; ayudamos a nuestros clientes a llevar su identidad con orgullo.
          </Justificado>
        </article>

        <div className="mision-vision">
          <article className="tarjeta">
            <h2>Nuestra misión</h2>
            <Justificado>
              Diseñar, crear y confeccionar prendas de excelente calidad, adaptadas a las necesidades de cada cliente.
            </Justificado>
          </article>

          <article className="tarjeta">
            <h2>Nuestra visión</h2>
            <Justificado>
              Ser una empresa reconocida a nivel nacional por la calidad, la innovación y el compromiso en cada prenda.
            </Justificado>
          </article>

          <article className="tarjeta tarjeta-ancha">
            <h2>Nuestros principios</h2>
            <ul className="principios">
              {PRINCIPIOS.map((p) => (
                <li key={p.nombre}>
                  <strong>{p.nombre}.</strong> {p.texto}
                </li>
              ))}
            </ul>
          </article>
        </div>
      </div>
    </section>
  );
}
