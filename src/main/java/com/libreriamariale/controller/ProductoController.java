package com.libreriamariale.controller;

import com.libreriamariale.dto.ProductoRequest;
import com.libreriamariale.dto.ProductoResponse;
import com.libreriamariale.dto.ReposicionRequest;
import com.libreriamariale.service.ProductoService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/productos")
public class ProductoController {

    private final ProductoService productoService;

    public ProductoController(ProductoService productoService) {
        this.productoService = productoService;
    }

    @GetMapping
    public List<ProductoResponse> listar(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) String categoria,
            @RequestParam(required = false) String estado,
            Authentication authentication) {
        return productoService.listar(q, categoria, estado, esPropietaria(authentication));
    }

    @GetMapping("/categorias")
    public List<String> categorias() {
        return productoService.listarCategorias();
    }

    @GetMapping("/por-reponer")
    public List<ProductoResponse> porReponer() {
        return productoService.listarPorReponer();
    }

    @GetMapping("/{id}")
    public ProductoResponse obtener(@PathVariable Long id, Authentication authentication) {
        return productoService.obtenerPorId(id, esPropietaria(authentication));
    }

    @PostMapping
    public ResponseEntity<ProductoResponse> crear(@Valid @RequestBody ProductoRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(productoService.crear(request));
    }

    @PutMapping("/{id}")
    public ProductoResponse actualizar(@PathVariable Long id, @Valid @RequestBody ProductoRequest request) {
        return productoService.actualizar(id, request);
    }

    @DeleteMapping("/{id}")
    public Map<String, String> eliminar(@PathVariable Long id) {
        productoService.darDeBaja(id);
        return Map.of("mensaje", "Producto eliminado del catálogo correctamente.");
    }

    @PostMapping("/{id}/reponer")
    public ProductoResponse reponer(@PathVariable Long id, @Valid @RequestBody ReposicionRequest request) {
        return productoService.reponerStock(id, request);
    }

    private boolean esPropietaria(Authentication auth) {
        return auth != null && auth.getAuthorities().stream()
                .anyMatch(a -> "ROLE_PROPIETARIA".equals(a.getAuthority()));
    }
}
