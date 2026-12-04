package com.libreriamariale;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class LibreriaMarialeIntegrationTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    private MockHttpSession loginAs(String username, String password, String rol) throws Exception {
        String body = """
                {"username":"%s","password":"%s","rol":"%s"}
                """.formatted(username, password, rol);

        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.rol").value(rol))
                .andReturn();

        return (MockHttpSession) result.getRequest().getSession(false);
    }

    @Test
    void rf09_controlAccesoPorRoles() throws Exception {
        // Login con rol incorrecto debe fallar
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"username":"beatriz","password":"admin","rol":"EMPLEADO"}
                                """))
                .andExpect(status().isUnauthorized());

        MockHttpSession empSession = loginAs("empleado", "ventas", "EMPLEADO");

        // Empleado NO puede acceder a reportes ni crear productos
        mockMvc.perform(get("/api/reportes").session(empSession))
                .andExpect(status().isForbidden());

        mockMvc.perform(post("/api/productos")
                        .session(empSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Test","categoria":"Cuadernos","ubicacion":"Estante A","costoUnitario":1.00,"precio":2.00,"stock":5,"stockMinimo":4,"proveedor":"Distribuidora Arequipa Escolar"}
                                """))
                .andExpect(status().isForbidden());

        // Dashboard de empleado oculta ventasHoyMonto
        mockMvc.perform(get("/api/dashboard").session(empSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ventasHoyMonto").doesNotExist());
    }

    @Test
    void rf01_rf02_rf07_catalogoBusquedaYReposicion() throws Exception {
        MockHttpSession ownerSession = loginAs("beatriz", "admin", "PROPIETARIA");

        // Crear producto
        MvcResult createRes = mockMvc.perform(post("/api/productos")
                        .session(ownerSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"nombre":"Resaltador Amarillo","categoria":"Escritura","ubicacion":"Estante B","costoUnitario":1.50,"precio":3.00,"stock":2,"stockMinimo":4,"proveedor":"Comercial Sur Útiles S.A.C."}
                                """))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.estadoStock").value("BAJO_STOCK"))
                .andReturn();

        JsonNode created = objectMapper.readTree(createRes.getResponse().getContentAsString());
        long id = created.get("id").asLong();

        // Buscar por nombre (RF02)
        mockMvc.perform(get("/api/productos").param("q", "Resaltador").session(ownerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].nombre").value("Resaltador Amarillo"));

        // Reponer stock (+10 -> 12 -> DISPONIBLE) (RF07)
        mockMvc.perform(post("/api/productos/" + id + "/reponer")
                        .session(ownerSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"cantidad":10,"observacion":"Pedido semanal"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stock").value(12))
                .andExpect(jsonPath("$.estadoStock").value("DISPONIBLE"));

        // Dar de baja (RF01)
        mockMvc.perform(delete("/api/productos/" + id).session(ownerSession))
                .andExpect(status().isOk());
    }

    @Test
    void rf03_rf04_rf05_ventaRebajaAutomaticaYBloqueoSobreStock() throws Exception {
        MockHttpSession empSession = loginAs("empleado", "ventas", "EMPLEADO");

        // Buscar Colores x12 (P002, stock inicial = 4)
        MvcResult prodRes = mockMvc.perform(get("/api/productos").param("q", "P002").session(empSession))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode prod = objectMapper.readTree(prodRes.getResponse().getContentAsString()).get(0);
        long prodId = prod.get("id").asLong();
        int stockAntes = prod.get("stock").asInt();

        // RF05: Intentar vender más del stock disponible debe devolver 409 Conflict
        mockMvc.perform(post("/api/ventas")
                        .session(empSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"items":[{"productoId":%d,"cantidad":%d}],"medioPago":"EFECTIVO"}
                                """.formatted(prodId, stockAntes + 5)))
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.stockDisponible").value(stockAntes));

        // RF03 + RF04: Registrar venta válida (1 unidad, efectivo S/ 20 -> vuelto S/ 8.00)
        mockMvc.perform(post("/api/ventas")
                        .session(empSession)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"items":[{"productoId":%d,"cantidad":1}],"medioPago":"EFECTIVO","montoRecibido":20.00}
                                """.formatted(prodId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.total").value(12.00))
                .andExpect(jsonPath("$.vuelto").value(8.00));

        // Verificar rebaja automática inmediata en inventario
        mockMvc.perform(get("/api/productos/" + prodId).session(empSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.stock").value(stockAntes - 1));
    }

    @Test
    void rf08_reportesYExportacionCsv() throws Exception {
        MockHttpSession ownerSession = loginAs("beatriz", "admin", "PROPIETARIA");

        mockMvc.perform(get("/api/reportes").param("periodo", "hoy").session(ownerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.numeroVentas").isNumber())
                .andExpect(jsonPath("$.totalEfectivo").isNumber())
                .andExpect(jsonPath("$.totalYape").isNumber());

        mockMvc.perform(get("/api/reportes/semanal").session(ownerSession))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.ventasPorDia.length()").value(7));

        MvcResult csvRes = mockMvc.perform(get("/api/reportes/exportar").param("periodo", "hoy").session(ownerSession))
                .andExpect(status().isOk())
                .andReturn();

        assertThat(csvRes.getResponse().getContentAsString()).contains("NumeroVenta,FechaHora,Productos");
    }
}
