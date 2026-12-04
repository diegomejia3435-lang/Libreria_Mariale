package com.libreriamariale.controller;

import com.libreriamariale.dto.DashboardResponse;
import com.libreriamariale.service.ReporteService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
public class DashboardController {

    private final ReporteService reporteService;

    public DashboardController(ReporteService reporteService) {
        this.reporteService = reporteService;
    }

    @GetMapping
    public DashboardResponse obtener(Authentication authentication) {
        boolean esPropietaria = authentication != null && authentication.getAuthorities().stream()
                .anyMatch(a -> "ROLE_PROPIETARIA".equals(a.getAuthority()));
        return reporteService.obtenerDashboard(esPropietaria);
    }
}
