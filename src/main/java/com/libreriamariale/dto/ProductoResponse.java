package com.libreriamariale.dto;

import com.libreriamariale.model.EstadoStock;
import com.libreriamariale.model.Producto;

import java.math.BigDecimal;

public record ProductoResponse(
        Long id,
        String codigo,
        String nombre,
        String categoria,
        String ubicacion,
        BigDecimal costoUnitario,
        BigDecimal precio,
        Integer stock,
        Integer stockMinimo,
        String proveedor,
        EstadoStock estadoStock
) {
    public static ProductoResponse fromEntity(Producto p, boolean incluirCosto) {
        return new ProductoResponse(
                p.getId(),
                p.getCodigo(),
                p.getNombre(),
                p.getCategoria(),
                p.getUbicacion(),
                incluirCosto ? p.getCostoUnitario() : null,
                p.getPrecio(),
                p.getStock(),
                p.getStockMinimo(),
                p.getProveedor(),
                p.getEstadoStock()
        );
    }
}
