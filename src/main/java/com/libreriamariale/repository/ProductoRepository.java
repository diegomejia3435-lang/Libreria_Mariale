package com.libreriamariale.repository;

import com.libreriamariale.model.Producto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductoRepository extends JpaRepository<Producto, Long> {

    List<Producto> findByActivoTrueOrderByCodigoAsc();

    Optional<Producto> findByCodigoIgnoreCase(String codigo);

    boolean existsByCodigoIgnoreCaseAndIdNot(String codigo, Long id);

    @Query("SELECT p FROM Producto p WHERE p.activo = true " +
           "AND (LOWER(p.nombre) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "OR LOWER(p.codigo) LIKE LOWER(CONCAT('%', :q, '%')) " +
           "OR LOWER(p.categoria) LIKE LOWER(CONCAT('%', :q, '%'))) " +
           "ORDER BY p.codigo ASC")
    List<Producto> buscarActivos(@Param("q") String query);

    @Query("SELECT p FROM Producto p WHERE p.activo = true AND p.stock <= p.stockMinimo ORDER BY p.stock ASC, p.nombre ASC")
    List<Producto> findCriticos();

    @Query("SELECT DISTINCT p.categoria FROM Producto p WHERE p.activo = true ORDER BY p.categoria ASC")
    List<String> findCategoriasActivas();
}
