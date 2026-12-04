package com.libreriamariale.controller;

import com.libreriamariale.dto.ReporteResponse;
import com.libreriamariale.dto.ReporteSemanalResponse;
import com.libreriamariale.service.ReporteService;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.nio.charset.StandardCharsets;

@RestController
@RequestMapping("/api/reportes")
public class ReporteController {

    private final ReporteService reporteService;

    public ReporteController(ReporteService reporteService) {
        this.reporteService = reporteService;
    }

    @GetMapping
    public ReporteResponse obtener(@RequestParam(defaultValue = "hoy") String periodo) {
        return reporteService.obtenerReporte(periodo);
    }

    @GetMapping("/semanal")
    public ReporteSemanalResponse semanal() {
        return reporteService.obtenerReporteSemanal();
    }

    @GetMapping("/exportar")
    public ResponseEntity<byte[]> exportar(@RequestParam(defaultValue = "hoy") String periodo) {
        String normalizado = (periodo == null || periodo.isBlank()) ? "hoy" : periodo.trim().toLowerCase();
        String csv = reporteService.exportarCsv(normalizado);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"reporte-" + normalizado + ".csv\"")
                .contentType(new MediaType("text", "csv", StandardCharsets.UTF_8))
                .body(csv.getBytes(StandardCharsets.UTF_8));
    }
}
