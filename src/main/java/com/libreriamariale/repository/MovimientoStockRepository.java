package com.libreriamariale.repository;

import com.libreriamariale.model.MovimientoStock;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MovimientoStockRepository extends JpaRepository<MovimientoStock, Long> {
    List<MovimientoStock> findTop20ByOrderByFechaHoraDesc();
}
