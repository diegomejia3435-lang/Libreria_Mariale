package com.libreriamariale.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReposicionRequest(
        @NotNull(message = "Ingresa la cantidad a añadir")
        @Min(value = 1, message = "La cantidad a reponer debe ser mayor a 0")
        Integer cantidad,

        @Size(max = 200, message = "La observación no puede exceder 200 caracteres")
        String observacion
) {
}
