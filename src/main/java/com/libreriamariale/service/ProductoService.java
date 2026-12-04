package com.libreriamariale.service;

import com.libreriamariale.dto.ProductoRequest;
import com.libreriamariale.dto.ProductoResponse;
import com.libreriamariale.dto.ReposicionRequest;
import com.libreriamariale.exception.BusinessValidationException;
import com.libreriamariale.exception.ResourceNotFoundException;
import com.libreriamariale.model.EstadoStock;
import com.libreriamariale.model.MovimientoStock;
import com.libreriamariale.model.Producto;
import com.libreriamariale.model.Proveedor;
import com.libreriamariale.repository.MovimientoStockRepository;
import com.libreriamariale.repository.ProductoRepository;
import com.libreriamariale.repository.ProveedorRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
public class ProductoService {

    private final ProductoRepository productoRepository;
    private final ProveedorRepository proveedorRepository;
    private final MovimientoStockRepository movimientoStockRepository;

    public ProductoService(ProductoRepository productoRepository,
                           ProveedorRepository proveedorRepository,
                           MovimientoStockRepository movimientoStockRepository) {
        this.productoRepository = productoRepository;
        this.proveedorRepository = proveedorRepository;
        this.movimientoStockRepository = movimientoStockRepository;
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> listar(String query, String categoria, String estado, boolean incluirCosto) {
        List<Producto> base = (query != null && !query.isBlank())
                ? productoRepository.buscarActivos(query.trim())
                : productoRepository.findByActivoTrueOrderByCodigoAsc();

        return base.stream()
                .filter(p -> categoria == null || categoria.isBlank() || p.getCategoria().equalsIgnoreCase(categoria.trim()))
                .filter(p -> {
                    if (estado == null || estado.isBlank()) {
                        return true;
                    }
                    try {
                        EstadoStock filtro = EstadoStock.valueOf(estado.trim().toUpperCase());
                        return p.getEstadoStock() == filtro;
                    } catch (IllegalArgumentException e) {
                        return true;
                    }
                })
                .map(p -> ProductoResponse.fromEntity(p, incluirCosto))
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductoResponse obtenerPorId(Long id, boolean incluirCosto) {
        Producto producto = obtenerEntidadActiva(id);
        return ProductoResponse.fromEntity(producto, incluirCosto);
    }

    @Transactional(readOnly = true)
    public List<ProductoResponse> listarPorReponer() {
        return productoRepository.findCriticos().stream()
                .map(p -> ProductoResponse.fromEntity(p, true))
                .toList();
    }

    @Transactional(readOnly = true)
    public List<String> listarCategorias() {
        return productoRepository.findCategoriasActivas();
    }

    @Transactional
    public ProductoResponse crear(ProductoRequest request) {
        String codigo = (request.codigo() != null && !request.codigo().isBlank())
                ? request.codigo().trim().toUpperCase()
                : generarSiguienteCodigo();

        if (productoRepository.findByCodigoIgnoreCase(codigo).isPresent()) {
            throw new BusinessValidationException("Ya existe un producto con el código " + codigo + ".");
        }

        if (request.precio().compareTo(request.costoUnitario()) < 0) {
            throw new BusinessValidationException("El precio de venta no puede ser menor al costo unitario.");
        }

        asegurarProveedor(request.proveedor().trim());

        Producto producto = new Producto(
                codigo,
                request.nombre().trim(),
                request.categoria().trim(),
                request.ubicacion().trim(),
                request.costoUnitario(),
                request.precio(),
                request.stock(),
                request.stockMinimo() != null ? request.stockMinimo() : 4,
                request.proveedor().trim()
        );

        Producto guardado = productoRepository.save(producto);
        return ProductoResponse.fromEntity(guardado, true);
    }

    @Transactional
    public ProductoResponse actualizar(Long id, ProductoRequest request) {
        Producto producto = obtenerEntidadActiva(id);

        String codigo = (request.codigo() != null && !request.codigo().isBlank())
                ? request.codigo().trim().toUpperCase()
                : producto.getCodigo();

        if (productoRepository.existsByCodigoIgnoreCaseAndIdNot(codigo, id)) {
            throw new BusinessValidationException("Ya existe otro producto con el código " + codigo + ".");
        }

        if (request.precio().compareTo(request.costoUnitario()) < 0) {
            throw new BusinessValidationException("El precio de venta no puede ser menor al costo unitario.");
        }

        asegurarProveedor(request.proveedor().trim());

        producto.setCodigo(codigo);
        producto.setNombre(request.nombre().trim());
        producto.setCategoria(request.categoria().trim());
        producto.setUbicacion(request.ubicacion().trim());
        producto.setCostoUnitario(request.costoUnitario());
        producto.setPrecio(request.precio());
        producto.setStock(request.stock());
        producto.setStockMinimo(request.stockMinimo() != null ? request.stockMinimo() : 4);
        producto.setProveedor(request.proveedor().trim());
        producto.setActualizadoEn(LocalDateTime.now());

        return ProductoResponse.fromEntity(productoRepository.save(producto), true);
    }

    @Transactional
    public void darDeBaja(Long id) {
        Producto producto = obtenerEntidadActiva(id);
        producto.setActivo(false);
        producto.setActualizadoEn(LocalDateTime.now());
        productoRepository.save(producto);
    }

    @Transactional
    public ProductoResponse reponerStock(Long id, ReposicionRequest request) {
        Producto producto = obtenerEntidadActiva(id);
        int nuevoStock = producto.getStock() + request.cantidad();
        producto.setStock(nuevoStock);
        producto.setActualizadoEn(LocalDateTime.now());
        Producto actualizado = productoRepository.save(producto);

        String obs = (request.observacion() != null && !request.observacion().isBlank())
                ? request.observacion().trim()
                : "Reposición de proveedor (" + producto.getProveedor() + ")";

        movimientoStockRepository.save(new MovimientoStock(
                actualizado, "REPOSICION", request.cantidad(), nuevoStock, obs
        ));

        return ProductoResponse.fromEntity(actualizado, true);
    }

    private Producto obtenerEntidadActiva(Long id) {
        return productoRepository.findById(id)
                .filter(Producto::isActivo)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado."));
    }

    private void asegurarProveedor(String nombreProveedor) {
        if (proveedorRepository.findByNombreIgnoreCase(nombreProveedor).isEmpty()) {
            proveedorRepository.save(new Proveedor(nombreProveedor, "Por registrar", "Útiles de librería"));
        }
    }

    private String generarSiguienteCodigo() {
        int max = productoRepository.findAll().stream()
                .map(Producto::getCodigo)
                .filter(c -> c != null && c.toUpperCase().startsWith("P"))
                .mapToInt(c -> {
                    try {
                        return Integer.parseInt(c.substring(1));
                    } catch (NumberFormatException e) {
                        return 0;
                    }
                })
                .max()
                .orElse(0);
        return String.format("P%03d", max + 1);
    }
}
