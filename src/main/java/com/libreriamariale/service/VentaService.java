package com.libreriamariale.service;

import com.libreriamariale.dto.VentaItemRequest;
import com.libreriamariale.dto.VentaRequest;
import com.libreriamariale.dto.VentaResponse;
import com.libreriamariale.exception.BusinessValidationException;
import com.libreriamariale.exception.ResourceNotFoundException;
import com.libreriamariale.exception.StockInsuficienteException;
import com.libreriamariale.model.*;
import com.libreriamariale.repository.MovimientoStockRepository;
import com.libreriamariale.repository.ProductoRepository;
import com.libreriamariale.repository.UsuarioRepository;
import com.libreriamariale.repository.VentaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class VentaService {

    private final VentaRepository ventaRepository;
    private final ProductoRepository productoRepository;
    private final UsuarioRepository usuarioRepository;
    private final MovimientoStockRepository movimientoStockRepository;

    public VentaService(VentaRepository ventaRepository,
                        ProductoRepository productoRepository,
                        UsuarioRepository usuarioRepository,
                        MovimientoStockRepository movimientoStockRepository) {
        this.ventaRepository = ventaRepository;
        this.productoRepository = productoRepository;
        this.usuarioRepository = usuarioRepository;
        this.movimientoStockRepository = movimientoStockRepository;
    }

    @Transactional
    public VentaResponse registrarVenta(VentaRequest request, String username) {
        Usuario usuario = usuarioRepository.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario de sesión no encontrado."));

        // Agrupar cantidades si se envió el mismo producto más de una vez
        Map<Long, Integer> cantidadesPorProducto = new LinkedHashMap<>();
        for (VentaItemRequest item : request.items()) {
            cantidadesPorProducto.merge(item.productoId(), item.cantidad(), Integer::sum);
        }

        Venta venta = new Venta();
        venta.setNumeroVenta(generarSiguienteNumeroVenta());
        venta.setFechaHora(LocalDateTime.now());
        venta.setMedioPago(request.medioPago());
        venta.setUsuario(usuario);

        BigDecimal total = BigDecimal.ZERO;
        BigDecimal costoTotal = BigDecimal.ZERO;

        // Validar stock disponible antes de descontar (RF05 - bloqueo preventivo)
        Map<Producto, Integer> productosValidados = new LinkedHashMap<>();
        for (Map.Entry<Long, Integer> entry : cantidadesPorProducto.entrySet()) {
            Producto producto = productoRepository.findById(entry.getKey())
                    .filter(Producto::isActivo)
                    .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado en el catálogo."));

            int cantidad = entry.getValue();
            if (producto.getStock() < cantidad) {
                throw new StockInsuficienteException(producto.getId(), producto.getNombre(), producto.getStock());
            }
            productosValidados.put(producto, cantidad);
        }

        for (Map.Entry<Producto, Integer> entry : productosValidados.entrySet()) {
            Producto producto = entry.getKey();
            int cantidad = entry.getValue();

            DetalleVenta detalle = new DetalleVenta(producto, cantidad);
            venta.agregarDetalle(detalle);
            total = total.add(detalle.getSubtotal());
            costoTotal = costoTotal.add(detalle.getCostoUnitario().multiply(BigDecimal.valueOf(cantidad)));
        }

        venta.setTotal(total);
        venta.setCostoTotal(costoTotal);

        // Validar calculadora de vuelto si el pago es en efectivo (RF03)
        if (request.medioPago() == MedioPago.EFECTIVO) {
            BigDecimal recibido = request.montoRecibido() != null ? request.montoRecibido() : total;
            if (recibido.compareTo(total) < 0) {
                throw new BusinessValidationException(
                        "El monto recibido (S/ " + recibido + ") es menor al total de la venta (S/ " + total + ")."
                );
            }
            venta.setMontoRecibido(recibido);
            venta.setVuelto(recibido.subtract(total));
        } else {
            venta.setMontoRecibido(total);
            venta.setVuelto(BigDecimal.ZERO);
        }

        Venta guardada = ventaRepository.save(venta);

        // Rebaja automática e inmediata de inventario (RF04)
        for (Map.Entry<Producto, Integer> entry : productosValidados.entrySet()) {
            Producto producto = entry.getKey();
            int cantidad = entry.getValue();
            int nuevoStock = producto.getStock() - cantidad;
            producto.setStock(nuevoStock);
            producto.setActualizadoEn(LocalDateTime.now());
            productoRepository.save(producto);

            movimientoStockRepository.save(new MovimientoStock(
                    producto, "VENTA", -cantidad, nuevoStock, "Venta " + guardada.getNumeroVenta()
            ));
        }

        return VentaResponse.fromEntity(guardada);
    }

    @Transactional(readOnly = true)
    public List<VentaResponse> listarRecientes() {
        return ventaRepository.findTop5ByOrderByFechaHoraDesc().stream()
                .map(VentaResponse::fromEntity)
                .toList();
    }

    private String generarSiguienteNumeroVenta() {
        int max = ventaRepository.findAll().stream()
                .map(Venta::getNumeroVenta)
                .filter(n -> n != null && n.startsWith("V-"))
                .mapToInt(n -> {
                    try {
                        return Integer.parseInt(n.substring(2));
                    } catch (NumberFormatException e) {
                        return 0;
                    }
                })
                .max()
                .orElse(24);
        return String.format("V-%05d", max + 1);
    }
}
