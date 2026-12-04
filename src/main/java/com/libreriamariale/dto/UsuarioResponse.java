package com.libreriamariale.dto;

import com.libreriamariale.model.Rol;

public record UsuarioResponse(
        Long id,
        String username,
        String nombreCompleto,
        Rol rol
) {
}
