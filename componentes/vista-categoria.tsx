"use client";

import { useState } from "react";
import { categorias, usuarioPorId } from "../lib/catalogo.ts";

export const VistaCategoria = ({ actual }: { actual: string }) => {
  const [categoriaId, setCategoriaId] = useState(actual);

  const categoria = categorias.find((item) => item.id === categoriaId) ?? categorias[0];
  const responsable = usuarioPorId(categoria.responsableId);

  return (
    <div>
      <label className="block text-xs font-semibold text-[#656a81]" htmlFor="categoriaId">
        Categoría actual
        <select
          id="categoriaId"
          name="categoriaId"
          value={categoriaId}
          onChange={(evento) => setCategoriaId(evento.target.value)}
          className="mt-2 h-[41px] w-full rounded-lg border border-[#dddfea] bg-white px-3 text-sm font-normal text-ink"
        >
          {categorias.map((item) => (
            <option key={item.id} value={item.id}>
              {item.nombre}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-3 text-sm text-[#4f536b]">Al guardar, el ticket pasa a {responsable?.nombre}.</p>
    </div>
  );
};
