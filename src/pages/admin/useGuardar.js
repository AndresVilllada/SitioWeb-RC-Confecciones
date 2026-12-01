import { useState } from "react";
import { useAdmin } from "../../context/AdminContext";

/* Lo común a todos los botones «Guardar cambios» del panel: mostrar «Guardando…», el aviso de
   resultado y, si el servidor dice que la sesión venció, volver a la pantalla de acceso. */
export function useGuardar() {
  const { sesionVencida } = useAdmin();
  const [ocupado, setOcupado] = useState(false);
  const [aviso, setAviso] = useState(null);   // { texto, error } o null

  async function guardar(accion, textoOk) {
    setOcupado(true);
    setAviso(null);
    const r = await accion();
    setOcupado(false);
    if (r.ok) {
      setAviso({ texto: textoOk });
    } else {
      setAviso({ texto: r.error, error: true });
      if (r.sinSesion) {
        window.alert("Tu sesión venció. Inicia sesión de nuevo para guardar.");
        sesionVencida();
      }
    }
    return r;
  }

  return { ocupado, aviso, setAviso, guardar };
}
