package com.libreriamariale.dto;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

public record ReporteSemanalResponse(
        LocalDate fechaInicio,
        LocalDate fechaFin,
        BigDecimal totalVendido,
        long numeroVentas,
        String productoMasVendido,
        BigDecimal promedioDiario,
        BigDecimal totalEfectivo,
        BigDecimal totalYape,
        List<DiaVenta> ventasPorDia
) {
    public record DiaVenta(
            String diaNombre,
            LocalDate fecha,
            long numeroVentas,
            BigDecimal totalVendido
    ) {
    }
}
