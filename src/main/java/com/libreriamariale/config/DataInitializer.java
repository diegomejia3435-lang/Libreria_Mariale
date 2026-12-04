package com.libreriamariale.config;

import com.libreriamariale.model.*;
import com.libreriamariale.repository.*;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.TemporalAdjusters;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Component
public class DataInitializer implements CommandLineRunner {

    private final UsuarioRepository usuarioRepository;
    private final ProveedorRepository proveedorRepository;
    private final ProductoRepository productoRepository;
    private final VentaRepository ventaRepository;
    private final PasswordEncoder passwordEncoder;

    public DataInitializer(UsuarioRepository usuarioRepository,
                           ProveedorRepository proveedorRepository,
                           ProductoRepository productoRepository,
                           VentaRepository ventaRepository,
                           PasswordEncoder passwordEncoder) {
        this.usuarioRepository = usuarioRepository;
        this.proveedorRepository = proveedorRepository;
        this.productoRepository = productoRepository;
        this.ventaRepository = ventaRepository;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(String... args) {
        seedUsuarios();
        seedProveedores();
        seedProductos();
        seedVentas();
    }

    private void seedUsuarios() {
        if (usuarioRepository.count() > 0) {
            return;
        }
        usuarioRepository.saveAll(List.of(
                new Usuario("beatriz", passwordEncoder.encode("admin"), "Beatriz", Rol.PROPIETARIA),
                new Usuario("empleado", passwordEncoder.encode("ventas"), "Jorge", Rol.EMPLEADO)
        ));
    }

    private void seedProveedores() {
        if (proveedorRepository.count() > 0) {
            return;
        }
        // 3 proveedores fijos mencionados en las entrevistas con Librería Mariale (Arequipa)
        proveedorRepository.saveAll(List.of(
                new Proveedor("Distribuidora Arequipa Escolar", "959-412-310", "Cuadernos y papelería"),
                new Proveedor("Comercial Sur Útiles S.A.C.", "958-774-205", "Colores, plumones y escritura"),
                new Proveedor("Mayorista San Camilo", "951-603-890", "Manualidades y útiles escolares")
        ));
    }

    private void seedProductos() {
        if (productoRepository.count() > 0) {
            return;
        }
        String prov1 = "Distribuidora Arequipa Escolar";
        String prov2 = "Comercial Sur Útiles S.A.C.";
        String prov3 = "Mayorista San Camilo";

        productoRepository.saveAll(List.of(
                new Producto("P001", "Cuaderno A4", "Cuadernos", "Estante A", bd("5.20"), bd("8.50"), 25, 4, prov1),
                new Producto("P002", "Colores x12", "Colores", "Estante B", bd("7.20"), bd("12.00"), 4, 4, prov2),
                new Producto("P003", "Plastilina", "Manualidades", "Estante C", bd("3.50"), bd("6.00"), 0, 4, prov3),
                new Producto("P004", "Lapicero azul", "Escritura", "Estante B", bd("0.80"), bd("1.50"), 2, 4, prov2),
                new Producto("P005", "Cuaderno cuadriculado", "Cuadernos", "Estante A", bd("4.30"), bd("7.00"), 3, 4, prov1),
                new Producto("P006", "Borrador blanco", "Escritura", "Estante B", bd("0.50"), bd("1.00"), 3, 4, prov2),
                new Producto("P007", "Regla de 30 cm", "Útiles escolares", "Estante D", bd("1.30"), bd("2.50"), 4, 4, prov3),
                new Producto("P008", "Pegamento en barra", "Manualidades", "Estante C", bd("2.00"), bd("3.50"), 0, 4, prov3),
                new Producto("P009", "Lápiz HB", "Escritura", "Estante B", bd("0.45"), bd("1.00"), 60, 4, prov2),
                new Producto("P010", "Cartulina blanca", "Manualidades", "Estante C", bd("1.10"), bd("2.00"), 40, 4, prov3),
                new Producto("P011", "Tijera escolar", "Útiles escolares", "Estante D", bd("2.80"), bd("5.00"), 18, 4, prov3),
                new Producto("P012", "Plumones x12", "Colores", "Estante B", bd("8.50"), bd("14.00"), 20, 4, prov2),
                new Producto("P013", "Cuaderno A5", "Cuadernos", "Estante A", bd("3.00"), bd("5.00"), 32, 4, prov1),
                new Producto("P014", "Papel bond x100", "Útiles escolares", "Estante E", bd("4.10"), bd("6.50"), 15, 4, prov1),
                new Producto("P015", "Tajador", "Escritura", "Estante B", bd("0.75"), bd("1.50"), 40, 4, prov2),
                new Producto("P016", "Folder manila", "Útiles escolares", "Estante E", bd("0.55"), bd("1.00"), 190, 4, prov1)
        ));
    }

    private void seedVentas() {
        if (ventaRepository.count() > 0) {
            return;
        }
        Usuario beatriz = usuarioRepository.findByUsernameIgnoreCase("beatriz").orElseThrow();
        Usuario jorge = usuarioRepository.findByUsernameIgnoreCase("empleado").orElseThrow();
        Map<String, Producto> prods = productoRepository.findAll().stream()
                .collect(Collectors.toMap(Producto::getCodigo, Function.identity()));

        LocalDate hoy = LocalDate.now();
        LocalDate lunes = hoy.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));

        // Ventas de días anteriores dentro de la semana actual (si hoy no es lunes)
        int seq = 18;
        if (hoy.isAfter(lunes)) {
            guardarVentaSemilla("V-000" + (seq++), lunes.atTime(10, 15), MedioPago.EFECTIVO, beatriz,
                    List.of(item(prods.get("P001"), 10), item(prods.get("P012"), 5)));
        }
        if (hoy.isAfter(lunes.plusDays(1))) {
            guardarVentaSemilla("V-000" + (seq++), lunes.plusDays(1).atTime(15, 30), MedioPago.YAPE, jorge,
                    List.of(item(prods.get("P014"), 12), item(prods.get("P009"), 20), item(prods.get("P001"), 8)));
        }
        if (hoy.isAfter(lunes.plusDays(2))) {
            guardarVentaSemilla("V-000" + (seq++), lunes.plusDays(2).atTime(11, 45), MedioPago.EFECTIVO, beatriz,
                    List.of(item(prods.get("P013"), 10), item(prods.get("P011"), 8), item(prods.get("P016"), 25)));
        }

        // 4 ventas de HOY (coherentes con el Dashboard inicial de Librería Mariale: S/ 245.50)
        guardarVentaSemilla("V-00021", hoy.atTime(9, 50), MedioPago.EFECTIVO, beatriz,
                List.of(item(prods.get("P001"), 12), item(prods.get("P014"), 14), item(prods.get("P016"), 2)));
        guardarVentaSemilla("V-00022", hoy.atTime(10, 38), MedioPago.YAPE, jorge,
                List.of(item(prods.get("P012"), 2)));
        guardarVentaSemilla("V-00023", hoy.atTime(11, 15), MedioPago.EFECTIVO, jorge,
                List.of(item(prods.get("P009"), 5)));
        guardarVentaSemilla("V-00024", hoy.atTime(11, 42), MedioPago.YAPE, beatriz,
                List.of(item(prods.get("P001"), 2)));
    }

    private DetalleVenta item(Producto producto, int cantidad) {
        return new DetalleVenta(producto, cantidad);
    }

    private void guardarVentaSemilla(String numero, LocalDateTime fechaHora, MedioPago medioPago,
                                     Usuario usuario, List<DetalleVenta> detalles) {
        Venta venta = new Venta();
        venta.setNumeroVenta(numero);
        venta.setFechaHora(fechaHora);
        venta.setMedioPago(medioPago);
        venta.setUsuario(usuario);

        BigDecimal total = BigDecimal.ZERO;
        BigDecimal costo = BigDecimal.ZERO;
        for (DetalleVenta d : detalles) {
            venta.agregarDetalle(d);
            total = total.add(d.getSubtotal());
            costo = costo.add(d.getCostoUnitario().multiply(BigDecimal.valueOf(d.getCantidad())));
        }
        venta.setTotal(total);
        venta.setCostoTotal(costo);
        if (medioPago == MedioPago.EFECTIVO) {
            venta.setMontoRecibido(total);
            venta.setVuelto(BigDecimal.ZERO);
        }
        ventaRepository.save(venta);
    }

    private BigDecimal bd(String value) {
        return new BigDecimal(value);
    }
}
