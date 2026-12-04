package com.libreriamariale.dto;

import com.libreriamariale.model.MedioPago;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.List;

public record VentaRequest(
        @NotEmpty(message = "Agrega al menos un producto al carrito")
        List<@Valid VentaItemRequest> items,

        @NotNull(message = "Selecciona un medio de pago (Efectivo o Yape)")
        MedioPago medioPago,

        BigDecimal montoRecibido
) {
}
