package com.libreriamariale.controller;

import com.libreriamariale.dto.VentaRequest;
import com.libreriamariale.dto.VentaResponse;
import com.libreriamariale.service.VentaService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/ventas")
public class VentaController {

    private final VentaService ventaService;

    public VentaController(VentaService ventaService) {
        this.ventaService = ventaService;
    }

    @PostMapping
    public ResponseEntity<VentaResponse> registrar(@Valid @RequestBody VentaRequest request,
                                                   Authentication authentication) {
        VentaResponse response = ventaService.registrarVenta(request, authentication.getName());
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @GetMapping("/recientes")
    public List<VentaResponse> recientes() {
        return ventaService.listarRecientes();
    }
}
