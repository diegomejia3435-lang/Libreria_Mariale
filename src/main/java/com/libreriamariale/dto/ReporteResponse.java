package com.libreriamariale.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ReporteResponse(
        String periodo,
        LocalDate fechaInicio,
        LocalDate fechaFin,
        BigDecimal ventasPeriodo,
        BigDecimal costosCompra,
        BigDecimal balanceFinanciero,
        long numeroVentas,
        String productoMasVendido,
        long unidadesMasVendido,
        BigDecimal totalEfectivo,
        long cantidadEfectivo,
        BigDecimal totalYape,
        long cantidadYape,
        long totalProductos,
        long productosBajoStock,
        long productosAgotados,
        List<VentaResponse> ventas
) {
}
