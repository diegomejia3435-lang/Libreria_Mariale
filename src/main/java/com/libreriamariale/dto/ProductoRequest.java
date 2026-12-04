package com.libreriamariale.dto;

import jakarta.validation.constraints.*;
import java.math.BigDecimal;

public record ProductoRequest(
        @Size(max = 20, message = "El código no puede exceder 20 caracteres")
        String codigo,

        @NotBlank(message = "El nombre del producto es obligatorio")
        @Size(max = 120, message = "El nombre no puede exceder 120 caracteres")
        String nombre,

        @NotBlank(message = "La categoría es obligatoria")
        @Size(max = 60, message = "La categoría no puede exceder 60 caracteres")
        String categoria,

        @NotBlank(message = "La ubicación en tienda es obligatoria")
        @Size(max = 40, message = "La ubicación no puede exceder 40 caracteres")
        String ubicacion,

        @NotNull(message = "El costo unitario es obligatorio")
        @DecimalMin(value = "0.10", message = "El costo unitario debe ser mayor a S/ 0.00")
        BigDecimal costoUnitario,

        @NotNull(message = "El precio de venta es obligatorio")
        @DecimalMin(value = "0.10", message = "El precio de venta debe ser mayor a S/ 0.00")
        BigDecimal precio,

        @NotNull(message = "La cantidad en stock es obligatoria")
        @Min(value = 0, message = "El stock no puede ser negativo")
        Integer stock,

        @Min(value = 1, message = "El stock mínimo debe ser al menos 1")
        Integer stockMinimo,

        @NotBlank(message = "El proveedor es obligatorio")
        @Size(max = 100, message = "El proveedor no puede exceder 100 caracteres")
        String proveedor
) {
}
