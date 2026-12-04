package com.libreriamariale.repository;

import com.libreriamariale.model.Venta;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface VentaRepository extends JpaRepository<Venta, Long> {

    List<Venta> findByFechaHoraBetweenOrderByFechaHoraDesc(LocalDateTime inicio, LocalDateTime fin);

    List<Venta> findTop5ByOrderByFechaHoraDesc();

    long countByFechaHoraBetween(LocalDateTime inicio, LocalDateTime fin);
}
