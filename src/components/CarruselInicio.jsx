import { useCallback, useEffect, useRef, useState } from "react";
import VisorFotos from "./VisorFotos";

const CADA = 3000;      // cada cuánto pasa a la foto siguiente (en milisegundos)
const DURACION = 900;   // lo que tarda en deslizarse

// Arranca suave y frena suave
const suavizar = (t) => (t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2);

/* Carrusel ancho del Inicio («Nuestros trabajos»): las fotos pasan SOLAS, una tras otra y sin fin.
   Se ven 3 a la vez en computador, 2 en tableta y 1 en celular (lo decide el CSS con --por-vista).
   - Al final de la tira se repiten las primeras fotos: por eso la vuelta no se corta ni se devuelve.
   - Sigue pasando aunque el mouse esté encima. Si usas las flechas o el dedo, después continúa sola.
   - Solo espera mientras se recorre con el teclado, con una foto abierta en grande o cuando el
     carrusel no está en la pantalla.
   - El movimiento lo hace este componente cuadro por cuadro (no el CSS): así también se ve en los
     computadores que tienen apagados los efectos de animación. */
export default function CarruselInicio({ fotos, descripcion }) {
  const caja = useRef(null);
  const pista = useRef(null);                        // la tira de fotos que se desplaza
  const deslizando = useRef(null);                   // movimiento en curso: { cuadro, destino }, o null
  const tocando = useRef(false);                     // hay un dedo sobre la tira
  const abiertaConMouse = useRef(false);             // la foto en grande se abrió con clic (no con el teclado)
  const reposo = useRef(0);                          // espera para acomodar la tira cuando queda quieta

  const [porVista, setPorVista] = useState(3);
  const [indice, setIndice] = useState(0);           // primera foto que se está viendo
  const [cerca, setCerca] = useState(false);         // ya casi se ve: se cargan todas las fotos
  const [enPantalla, setEnPantalla] = useState(false);
  const [conTeclado, setConTeclado] = useState(false);
  const [toques, setToques] = useState(0);           // al moverla a mano, la cuenta vuelve a empezar
  const [enGrande, setEnGrande] = useState(null);    // número de la foto abierta en el visor, o null

  const total = fotos.length;
  const pasa = total > porVista;                     // si caben todas, no hay nada que pasar
  const tira = pasa ? [...fotos, ...fotos.slice(0, porVista)] : fotos;

  // Dónde empieza la foto número i dentro de la tira (con decimales, para que la vuelta no se note)
  const lugar = (i) => {
    const hijas = pista.current.children;
    return hijas[i].getBoundingClientRect().left - hijas[0].getBoundingClientRect().left;
  };
  // Número de la primera foto que se está viendo
  const actual = () => (pista.current.children.length > 1 ? Math.round(pista.current.scrollLeft / lugar(1)) : 0);

  // Si llegó a las fotos repetidas del final, salta a las verdaderas del principio (se ven iguales)
  const acomodar = useCallback(() => {
    if (pista.current?.children.length > total && actual() >= total) pista.current.scrollLeft -= lugar(total);
  }, [total]);

  // Pasa a la foto siguiente (+1) o a la anterior (-1)
  const mover = useCallback((direccion) => {
    const el = pista.current;
    if (!el || el.children.length <= total) return;
    if (deslizando.current) {   // si todavía se estaba moviendo, termina de una vez
      cancelAnimationFrame(deslizando.current.cuadro);
      el.scrollLeft = deslizando.current.destino;
      deslizando.current = null;
    }
    acomodar();
    if (direccion < 0 && actual() === 0) el.scrollLeft = lugar(total);   // antes de la primera está la última

    const desde = el.scrollLeft;
    const destino = lugar(actual() + direccion);
    const inicio = performance.now();
    el.style.scrollSnapType = "none";   // que el "encaje" del navegador no pelee con el movimiento

    function avanzar(ahora) {
      const t = Math.min(1, Math.max(0, (ahora - inicio) / DURACION));
      el.scrollLeft = desde + (destino - desde) * suavizar(t);
      if (t < 1) {
        deslizando.current.cuadro = requestAnimationFrame(avanzar);
      } else {
        deslizando.current = null;
        acomodar();
        el.style.scrollSnapType = "";
      }
    }
    deslizando.current = { destino, cuadro: requestAnimationFrame(avanzar) };
  }, [total, acomodar]);

  // Cuántas fotos caben (cambia al girar el celular o cambiar el tamaño de la ventana)
  useEffect(() => {
    const el = pista.current;
    const medir = () => setPorVista(Number(getComputedStyle(el).getPropertyValue("--por-vista")) || 1);
    medir();
    const vigilante = new ResizeObserver(medir);
    vigilante.observe(el);
    return () => {
      vigilante.disconnect();
      clearTimeout(reposo.current);
      if (deslizando.current) cancelAnimationFrame(deslizando.current.cuadro);
      deslizando.current = null;
    };
  }, []);

  // ¿Se está viendo? ¿Está por verse?
  useEffect(() => {
    const ver = new IntersectionObserver(([e]) => setEnPantalla(e.isIntersecting), { threshold: 0.15 });
    const cargar = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setCerca(true); cargar.disconnect(); } }, { rootMargin: "700px 0px" });
    ver.observe(caja.current);
    cargar.observe(caja.current);
    return () => { ver.disconnect(); cargar.disconnect(); };
  }, []);

  // Aquí es donde pasan solas
  useEffect(() => {
    if (!pasa || conTeclado || !enPantalla || enGrande !== null) return undefined;
    const reloj = setInterval(() => { if (!document.hidden && !tocando.current) mover(1); }, CADA);
    return () => clearInterval(reloj);
  }, [pasa, conTeclado, enPantalla, enGrande, toques, mover]);

  function conFlecha(direccion) {
    mover(direccion);
    setToques((n) => n + 1);
  }

  function alDesplazar() {
    setIndice(actual() % total);
    clearTimeout(reposo.current);
    // Si la movieron con el dedo, la rueda o el teclado, se acomoda cuando queda quieta
    if (!deslizando.current) reposo.current = setTimeout(() => { if (!tocando.current && !deslizando.current) acomodar(); }, 160);
  }

  function alTocar() {
    tocando.current = true;
    if (!deslizando.current) return;
    cancelAnimationFrame(deslizando.current.cuadro);
    deslizando.current = null;
    pista.current.style.scrollSnapType = "";
  }

  function alSoltar() {
    tocando.current = false;
    setToques((n) => n + 1);
  }

  function abrir(evento, i) {
    abiertaConMouse.current = evento.detail > 0;   // con Enter o espacio, detail es 0
    setEnGrande(i);
  }

  function cerrar() {
    setEnGrande(null);
    // Si se abrió con clic, se suelta el foco de la foto para que el carrusel siga pasando solo
    if (abiertaConMouse.current) setTimeout(() => { if (caja.current?.contains(document.activeElement)) document.activeElement.blur(); }, 60);
  }

  return (
    <div className="carrusel-inicio" ref={caja} role="group" aria-roledescription="carrusel" aria-label={descripcion}
         onFocus={(e) => setConTeclado(e.target.matches(":focus-visible"))} onBlur={() => setConTeclado(false)}>
      <div className="carrusel-inicio-pista" ref={pista} onScroll={alDesplazar}
           onTouchStart={alTocar} onTouchEnd={alSoltar} onTouchCancel={alSoltar}>
        {tira.map((src, i) => (
          // Las repetidas (i >= total) no cuentan para el teclado ni para los lectores de pantalla
          <button key={i} type="button" className="carrusel-inicio-foto" onClick={(e) => abrir(e, i % total)}
                  tabIndex={i >= total ? -1 : undefined} aria-hidden={i >= total || undefined}
                  aria-label={"Ver en grande: " + descripcion + ", foto " + ((i % total) + 1) + " de " + total}>
            <img src={src} alt="" loading={cerca ? "eager" : "lazy"} decoding="async" draggable={false} />
          </button>
        ))}
      </div>

      {pasa && (
        <>
          <button type="button" className="carrusel-flecha izquierda" aria-label="Foto anterior" onClick={() => conFlecha(-1)}>‹</button>
          <button type="button" className="carrusel-flecha derecha" aria-label="Foto siguiente" onClick={() => conFlecha(1)}>›</button>
          <div className="carrusel-inicio-puntos" aria-hidden="true">
            {fotos.map((src, i) => (
              <span key={i} className={i === indice ? "punto activo" : "punto"}></span>
            ))}
          </div>
        </>
      )}

      {enGrande !== null && (
        <VisorFotos fotos={fotos} inicio={enGrande} descripcion={descripcion} onCerrar={cerrar} />
      )}
    </div>
  );
}
