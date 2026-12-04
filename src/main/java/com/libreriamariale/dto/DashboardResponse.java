package com.libreriamariale.dto;

import java.math.BigDecimal;
import java.util.List;

public record DashboardResponse(
        long totalProductos,
        BigDecimal ventasHoyMonto,
        long ventasHoyCantidad,
        long productosCriticos,
        long productosBajoStock,
        long productosAgotados,
        long unidadesDisponibles,
        List<ProductoResponse> alertasStock,
        List<VentaResponse> ventasRecientes
) {
}
