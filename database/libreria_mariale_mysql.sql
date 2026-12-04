-- ==============================================================
-- Script de inicialización para MySQL Workbench (Opcional)
-- Hibernate (ddl-auto=update) creará y actualizará las tablas automáticamente
-- al iniciar la aplicación Spring Boot.
-- ==============================================================

CREATE DATABASE IF NOT EXISTS libreria_mariale
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE libreria_mariale;

-- Consulta rápida tras levantar la aplicación Spring Boot:
-- SHOW TABLES;
-- SELECT * FROM usuarios;
-- SELECT * FROM proveedores;
-- SELECT * FROM productos;
-- SELECT * FROM ventas;
-- SELECT * FROM detalle_ventas;
-- SELECT * FROM movimientos_stock;
