package com.libreriamariale.dto;

import com.libreriamariale.model.DetalleVenta;
import com.libreriamariale.model.MedioPago;
import com.libreriamariale.model.Venta;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

public record VentaResponse(
        Long id,
        String numeroVenta,
        LocalDateTime fechaHora,
        MedioPago medioPago,
        BigDecimal total,
        BigDecimal montoRecibido,
        BigDecimal vuelto,
        String vendedor,
        int totalUnidades,
        String resumenProductos,
        List<DetalleItem> detalles
) {
    public record DetalleItem(
            Long productoId,
            String codigoProducto,
            String nombreProducto,
            Integer cantidad,
            BigDecimal precioUnitario,
            BigDecimal subtotal
    ) {
    }

    public static VentaResponse fromEntity(Venta venta) {
        List<DetalleItem> items = venta.getDetalles().stream()
                .map(d -> new DetalleItem(
                        d.getProducto().getId(),
                        d.getProducto().getCodigo(),
                        d.getProducto().getNombre(),
                        d.getCantidad(),
                        d.getPrecioUnitario(),
                        d.getSubtotal()
                ))
                .toList();

        int unidades = venta.getDetalles().stream()
                .mapToInt(DetalleVenta::getCantidad)
                .sum();

        String resumen = venta.getDetalles().stream()
                .map(d -> d.getProducto().getNombre())
                .distinct()
                .collect(Collectors.joining(", "));

        return new VentaResponse(
                venta.getId(),
                venta.getNumeroVenta(),
                venta.getFechaHora(),
                venta.getMedioPago(),
                venta.getTotal(),
                venta.getMontoRecibido(),
                venta.getVuelto(),
                venta.getUsuario().getNombreCompleto(),
                unidades,
                resumen,
                items
        );
    }
}
