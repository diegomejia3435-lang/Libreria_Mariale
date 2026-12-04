package com.libreriamariale.service;

import com.libreriamariale.dto.DashboardResponse;
import com.libreriamariale.dto.ProductoResponse;
import com.libreriamariale.dto.ReporteResponse;
import com.libreriamariale.dto.ReporteSemanalResponse;
import com.libreriamariale.dto.VentaResponse;
import com.libreriamariale.model.DetalleVenta;
import com.libreriamariale.model.EstadoStock;
import com.libreriamariale.model.MedioPago;
import com.libreriamariale.model.Producto;
import com.libreriamariale.model.Venta;
import com.libreriamariale.repository.ProductoRepository;
import com.libreriamariale.repository.VentaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

@Service
public class ReporteService {

    private static final String[] DIAS_SEMANA = {
            "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado", "Domingo"
    };

    private final ProductoRepository productoRepository;
    private final VentaRepository ventaRepository;

    public ReporteService(ProductoRepository productoRepository, VentaRepository ventaRepository) {
        this.productoRepository = productoRepository;
        this.ventaRepository = ventaRepository;
    }

    @Transactional(readOnly = true)
    public DashboardResponse obtenerDashboard(boolean esPropietaria) {
        List<Producto> activos = productoRepository.findByActivoTrueOrderByCodigoAsc();
        long totalProductos = activos.size();
        long agotados = activos.stream().filter(p -> p.getEstadoStock() == EstadoStock.AGOTADO).count();
        long bajoStock = activos.stream().filter(p -> p.getEstadoStock() == EstadoStock.BAJO_STOCK).count();
        long criticos = agotados + bajoStock;
        long unidadesDisponibles = activos.stream().mapToLong(Producto::getStock).sum();

        LocalDate hoy = LocalDate.now();
        List<Venta> ventasHoy = ventaRepository.findByFechaHoraBetweenOrderByFechaHoraDesc(
                hoy.atStartOfDay(), hoy.atTime(LocalTime.MAX)
        );
        BigDecimal montoHoy = ventasHoy.stream()
                .map(Venta::getTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<ProductoResponse> alertas = productoRepository.findCriticos().stream()
                .map(p -> ProductoResponse.fromEntity(p, esPropietaria))
                .toList();

        List<VentaResponse> recientes = esPropietaria
                ? ventaRepository.findTop5ByOrderByFechaHoraDesc().stream().map(VentaResponse::fromEntity).toList()
                : List.of();

        return new DashboardResponse(
                totalProductos,
                esPropietaria ? montoHoy : null,
                ventasHoy.size(),
                criticos,
                bajoStock,
                agotados,
                unidadesDisponibles,
                alertas,
                recientes
        );
    }

    @Transactional(readOnly = true)
    public ReporteResponse obtenerReporte(String periodoRaw) {
        String periodo = (periodoRaw == null || periodoRaw.isBlank()) ? "hoy" : periodoRaw.trim().toLowerCase();
        LocalDate hoy = LocalDate.now();
        LocalDate inicio;
        LocalDate fin = hoy;

        switch (periodo) {
            case "semana" -> {
                inicio = hoy.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
                fin = inicio.plusDays(6);
            }
            case "mes" -> {
                inicio = hoy.withDayOfMonth(1);
                fin = hoy.withDayOfMonth(hoy.lengthOfMonth());
            }
            default -> {
                periodo = "hoy";
                inicio = hoy;
                fin = hoy;
            }
        }

        List<Venta> ventas = ventaRepository.findByFechaHoraBetweenOrderByFechaHoraDesc(
                inicio.atStartOfDay(), fin.atTime(LocalTime.MAX)
        );

        BigDecimal totalVendido = BigDecimal.ZERO;
        BigDecimal costosCompra = BigDecimal.ZERO;
        BigDecimal totalEfectivo = BigDecimal.ZERO;
        long cantidadEfectivo = 0;
        BigDecimal totalYape = BigDecimal.ZERO;
        long cantidadYape = 0;
        Map<String, Long> unidadesPorProducto = new LinkedHashMap<>();

        for (Venta v : ventas) {
            totalVendido = totalVendido.add(v.getTotal());
            costosCompra = costosCompra.add(v.getCostoTotal());
            if (v.getMedioPago() == MedioPago.EFECTIVO) {
                totalEfectivo = totalEfectivo.add(v.getTotal());
                cantidadEfectivo++;
            } else {
                totalYape = totalYape.add(v.getTotal());
                cantidadYape++;
            }
            for (DetalleVenta d : v.getDetalles()) {
                unidadesPorProducto.merge(d.getProducto().getNombre(), (long) d.getCantidad(), Long::sum);
            }
        }

        Map.Entry<String, Long> top = unidadesPorProducto.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .orElse(null);

        List<Producto> activos = productoRepository.findByActivoTrueOrderByCodigoAsc();
        long bajoStock = activos.stream().filter(p -> p.getEstadoStock() == EstadoStock.BAJO_STOCK).count();
        long agotados = activos.stream().filter(p -> p.getEstadoStock() == EstadoStock.AGOTADO).count();

        return new ReporteResponse(
                periodo,
                inicio,
                fin,
                totalVendido,
                costosCompra,
                totalVendido.subtract(costosCompra),
                ventas.size(),
                top != null ? top.getKey() : "Sin ventas",
                top != null ? top.getValue() : 0L,
                totalEfectivo,
                cantidadEfectivo,
                totalYape,
                cantidadYape,
                activos.size(),
                bajoStock,
                agotados,
                ventas.stream().map(VentaResponse::fromEntity).toList()
        );
    }

    @Transactional(readOnly = true)
    public ReporteSemanalResponse obtenerReporteSemanal() {
        LocalDate hoy = LocalDate.now();
        LocalDate lunes = hoy.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate domingo = lunes.plusDays(6);

        List<Venta> ventas = ventaRepository.findByFechaHoraBetweenOrderByFechaHoraDesc(
                lunes.atStartOfDay(), domingo.atTime(LocalTime.MAX)
        );

        BigDecimal totalVendido = BigDecimal.ZERO;
        BigDecimal totalEfectivo = BigDecimal.ZERO;
        BigDecimal totalYape = BigDecimal.ZERO;
        Map<String, Long> unidadesPorProducto = new LinkedHashMap<>();

        Map<LocalDate, List<Venta>> porDia = new HashMap<>();
        for (Venta v : ventas) {
            totalVendido = totalVendido.add(v.getTotal());
            if (v.getMedioPago() == MedioPago.EFECTIVO) {
                totalEfectivo = totalEfectivo.add(v.getTotal());
            } else {
                totalYape = totalYape.add(v.getTotal());
            }
            porDia.computeIfAbsent(v.getFechaHora().toLocalDate(), k -> new ArrayList<>()).add(v);
            for (DetalleVenta d : v.getDetalles()) {
                unidadesPorProducto.merge(d.getProducto().getNombre(), (long) d.getCantidad(), Long::sum);
            }
        }

        List<ReporteSemanalResponse.DiaVenta> dias = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            LocalDate fecha = lunes.plusDays(i);
            List<Venta> delDia = porDia.getOrDefault(fecha, List.of());
            BigDecimal sumaDia = delDia.stream().map(Venta::getTotal).reduce(BigDecimal.ZERO, BigDecimal::add);
            dias.add(new ReporteSemanalResponse.DiaVenta(DIAS_SEMANA[i], fecha, delDia.size(), sumaDia));
        }

        String productoTop = unidadesPorProducto.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse("Sin ventas");

        BigDecimal promedioDiario = totalVendido.divide(BigDecimal.valueOf(7), 2, RoundingMode.HALF_UP);

        return new ReporteSemanalResponse(
                lunes,
                domingo,
                totalVendido,
                ventas.size(),
                productoTop,
                promedioDiario,
                totalEfectivo,
                totalYape,
                dias
        );
    }

    @Transactional(readOnly = true)
    public String exportarCsv(String periodo) {
        ReporteResponse reporte = obtenerReporte(periodo);
        DateTimeFormatter dtf = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF'); // BOM UTF-8 para abrir tildes correctamente en Excel
        sb.append("NumeroVenta,FechaHora,Productos,Unidades,MedioPago,TotalSoles,Vendedor\n");
        for (VentaResponse v : reporte.ventas()) {
            sb.append(csv(v.numeroVenta())).append(',')
              .append(csv(v.fechaHora().format(dtf))).append(',')
              .append(csv(v.resumenProductos())).append(',')
              .append(v.totalUnidades()).append(',')
              .append(v.medioPago().name()).append(',')
              .append(v.total().setScale(2, RoundingMode.HALF_UP)).append(',')
              .append(csv(v.vendedor())).append('\n');
        }
        return sb.toString();
    }

    private String csv(String value) {
        if (value == null) return "";
        String escaped = value.replace("\"", "\"\"");
        return "\"" + escaped + "\"";
    }
}
