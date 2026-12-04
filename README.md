# Librería Mariale – Sistema de Gestión de Ventas e Inventario

Prototipo funcional desarrollado con **Java 21**, **Spring Boot 3.5**, **Hibernate ORM (Spring Data JPA)**, **Spring Security** y **MySQL 8**, cubriendo los 10 Requerimientos Funcionales (**RF01 – RF10**) del Proyecto Final (UTP – Diseño de Productos y Servicios).

## Credenciales de acceso (RF09)

| Rol | Usuario | Contraseña | Acceso |
| :--- | :--- | :--- | :--- |
| **Propietaria** (Beatriz) | `beatriz` | `admin` | Dashboard financiero, Catálogo (CRUD), Ventas, Inventario, Reposición por proveedor, Reportes y Exportación CSV |
| **Empleado** (Jorge) | `empleado` | `ventas` | Inicio de mostrador (sin montos), Registro de ventas (Efectivo/Yape) e Inventario en modo solo lectura |

## Requisitos previos
- **JDK 21** (detectado en tu equipo: `C:\Users\frank\.jdks\ms-21.0.11`)
- **MySQL Server 8.0** (en ejecución en `localhost:3306`)
- **Maven 3.9+** (o abrir directamente el proyecto en IntelliJ IDEA / VS Code)

## Configuración de MySQL 8
Por defecto la aplicación se conecta a:
```properties
jdbc:mysql://localhost:3306/libreria_mariale?createDatabaseIfNotExist=true&useSSL=false&allowPublicKeyRetrieval=true&serverTimezone=America/Lima
```
Si tu contraseña de MySQL `root` no es `root`, puedes cambiarla en `src/main/resources/application.properties` o pasarla por variables de entorno:
```powershell
$env:DB_USERNAME="root"
$env:DB_PASSWORD="TU_PASSWORD_MYSQL"
```
Al iniciar, Hibernate (`ddl-auto=update`) creará la base de datos `libreria_mariale` y todas las tablas (`usuarios`, `proveedores`, `productos`, `ventas`, `detalle_ventas`, `movimientos_stock`), y `DataInitializer` cargará automáticamente los datos iniciales (2 usuarios, 3 proveedores fijos, 16 productos y ventas de ejemplo de hoy y la semana).

## Cómo ejecutar

### Con MySQL 8 (modo principal)
```powershell
mvn spring-boot:run
```
Luego abre en tu navegador: **http://localhost:8080**

### Modo alternativo sin MySQL (perfil H2 local para respaldo en exposición)
```powershell
mvn spring-boot:run -Dspring-boot.run.profiles=h2
```

## Funcionalidades implementadas (RF01 – RF10)
- **RF01:** Gestión de catálogo de productos (formulario de 1 columna, código autogenerado, costo real, precio, ubicación en estante y selector de los 3 proveedores fijos).
- **RF02:** Búsqueda predictiva instantánea por nombre/código con atajo de teclado **`F2`** en Productos, Ventas e Inventario.
- **RF03:** Registro rápido de ventas en 3 pasos, botones `-`/`+` (≥ 44 px), calculadora de vuelto automática para **Efectivo** y QR + verificación para **Yape**.
- **RF04:** Rebaja automática e inmediata de stock en transacción Hibernate (`@Transactional`) con auditoría en `movimientos_stock`.
- **RF05:** Bloqueo preventivo de venta sobre stock tanto en interfaz (alerta roja en línea) como en backend (`HTTP 409 Conflict`).
- **RF06:** Consulta visual de inventario con filtros por categoría y estado (*Disponible*, *Bajo stock*, *Agotado*) y ubicación en estantes.
- **RF07:** Alertas de stock crítico (≤ 4 unidades) en Dashboard, modal `Reponer producto` y vista `Productos por reponer` agrupada por proveedor con teléfono de contacto.
- **RF08:** Reportes por periodo (*Hoy*, *Esta semana*, *Este mes*), cuadre de caja **Efectivo vs. Yape**, gráfico de barras semanal (Lunes–Domingo) y descarga real de **CSV**.
- **RF09:** Control de acceso por roles con Spring Security + contraseñas encriptadas con BCrypt + protección de rutas y APIs.
- **RF10:** Accesibilidad visual WCAG AA con **Modo Alto Contraste**, selector de **tamaño de letra (`A`, `A+`, `A++`)**, botones ≥ 44 px y modal de ayuda (`?`).
