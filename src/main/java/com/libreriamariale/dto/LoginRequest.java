package com.libreriamariale.dto;

import com.libreriamariale.model.Rol;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;

public record LoginRequest(
        @NotBlank(message = "Ingresa tu usuario") String username,
        @NotBlank(message = "Ingresa tu contraseña") String password,
        @NotNull(message = "Selecciona un rol") Rol rol
) {
}
