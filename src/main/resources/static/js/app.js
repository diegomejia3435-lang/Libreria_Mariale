/* ==========================================================================
   Librería Mariale - Frontend SPA conectado a Spring Boot + Hibernate + MySQL
   Cubre RF01 - RF10 con accesibilidad WCAG AA y control estricto por roles
   ========================================================================== */

(() => {
    "use strict";

    const state = {
        user: null,
        proveedores: [],
        productosCache: [],
        productosPage: 1,
        productosQuery: "",
        invQuery: "",
        invCategoria: "",
        invEstado: "",
        posQuery: "",
        cart: [], // Siempre inicia vacío (evita cobros accidentales)
        cartAlert: "",
        medioPago: "EFECTIVO",
        montoRecibido: "",
        yapeConfirmado: false,
        ultimaVenta: null,
        reportePeriodo: "hoy"
    };

    const PAGE_SIZE = 8;

    const RUTAS_SOLO_PROPIETARIA = new Set([
        "productos",
        "nuevo-producto",
        "editar-producto",
        "detalle-producto",
        "productos-por-reponer",
        "reportes",
        "reporte-semanal"
    ]);

    const CATEGORIAS_BASE = [
        "Cuadernos",
        "Escritura",
        "Colores",
        "Manualidades",
        "Útiles escolares",
        "Oficina"
    ];

    const UBICACIONES_BASE = [
        "Estante A",
        "Estante B",
        "Estante C",
        "Estante D",
        "Estante E",
        "Mostrador"
    ];

    // ---------- Utilidades ----------
    function esc(value) {
        if (value === null || value === undefined) return "";
        return String(value)
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#39;");
    }

    function money(val) {
        const num = Number(val || 0);
        return `S/ ${num.toLocaleString("es-PE", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    }

    function formatDateLong(date = new Date()) {
        const s = date.toLocaleDateString("es-PE", {
            weekday: "long",
            day: "numeric",
            month: "long",
            year: "numeric"
        });
        return s.charAt(0).toUpperCase() + s.slice(1);
    }

    function formatDateTime(iso) {
        if (!iso) return "";
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return iso;
        const fecha = d.toLocaleDateString("es-PE", { day: "2-digit", month: "2-digit", year: "numeric" });
        const hora = d.toLocaleTimeString("es-PE", { hour: "2-digit", minute: "2-digit", hour12: false });
        return { fecha, hora, full: `${fecha} ${hora}` };
    }

    function formatDateShort(isoDate) {
        if (!isoDate) return "";
        const parts = String(isoDate).split("-");
        if (parts.length !== 3) return isoDate;
        return `${parts[2]}/${parts[1]}/${parts[0]}`;
    }

    function esPropietaria() {
        return state.user && state.user.rol === "PROPIETARIA";
    }

    function badgeEstado(estado) {
        if (estado === "AGOTADO") {
            return `<span class="badge badge-agotado">✕ Agotado</span>`;
        }
        if (estado === "BAJO_STOCK") {
            return `<span class="badge badge-bajo">▲ Bajo stock</span>`;
        }
        return `<span class="badge badge-disponible">● Disponible</span>`;
    }

    function badgePago(medio) {
        if (medio === "YAPE") {
            return `<span class="badge badge-yape">Yape</span>`;
        }
        return `<span class="badge badge-efectivo">Efectivo</span>`;
    }

    function showToast(message, type = "success") {
        const container = document.getElementById("toast-container");
        const el = document.createElement("div");
        el.className = `toast toast-${type}`;
        el.textContent = message;
        container.appendChild(el);
        setTimeout(() => {
            el.remove();
        }, 4200);
    }

    async function api(url, options = {}) {
        const config = {
            credentials: "same-origin",
            headers: {
                "Accept": "application/json",
                ...(options.body ? { "Content-Type": "application/json" } : {}),
                ...(options.headers || {})
            },
            ...options
        };

        const res = await fetch(url, config);
        const contentType = res.headers.get("content-type") || "";
        const data = contentType.includes("application/json")
            ? await res.json().catch(() => null)
            : await res.text().catch(() => null);

        if (!res.ok) {
            const msg = (data && data.error) ? data.error : `Error HTTP ${res.status}`;
            const err = new Error(msg);
            err.status = res.status;
            err.data = data;
            throw err;
        }
        return data;
    }

    // ---------- Accesibilidad (RF10) ----------
    function initAccessibility() {
        const contrastSaved = localStorage.getItem("lm_high_contrast") === "true";
        const fontSaved = localStorage.getItem("lm_font_size") || "normal";
        applyContrast(contrastSaved);
        applyFontSize(fontSaved);

        document.getElementById("btn-contrast").addEventListener("click", () => {
            const next = !document.body.classList.contains("high-contrast");
            applyContrast(next);
            localStorage.setItem("lm_high_contrast", String(next));
            showToast(next ? "Modo alto contraste activado." : "Modo visual estándar activado.", "success");
        });

        document.querySelectorAll(".font-btn").forEach((btn) => {
            btn.addEventListener("click", () => {
                const size = btn.dataset.size;
                applyFontSize(size);
                localStorage.setItem("lm_font_size", size);
                const labels = { normal: "normal (A)", lg: "grande (A+)", xl: "extra grande (A++)" };
                showToast(`Tamaño de letra: ${labels[size] || size}.`, "success");
            });
        });

        document.getElementById("btn-help").addEventListener("click", openHelpModal);
    }

    function applyContrast(enabled) {
        document.body.classList.toggle("high-contrast", enabled);
        const btn = document.getElementById("btn-contrast");
        if (btn) btn.setAttribute("aria-pressed", String(enabled));
    }

    function applyFontSize(size) {
        const root = document.documentElement;
        root.classList.remove("font-lg", "font-xl");
        if (size === "lg") root.classList.add("font-lg");
        if (size === "xl") root.classList.add("font-xl");
        document.querySelectorAll(".font-btn").forEach((btn) => {
            btn.setAttribute("aria-pressed", String(btn.dataset.size === size));
        });
    }

    // ---------- Modales ----------
    function openModal(title, htmlContent) {
        document.getElementById("modal-title").textContent = title;
        document.getElementById("modal-body").innerHTML = htmlContent;
        document.getElementById("modal-backdrop").classList.remove("hidden");
    }

    function closeModal() {
        document.getElementById("modal-backdrop").classList.add("hidden");
        document.getElementById("modal-body").innerHTML = "";
    }

    function openHelpModal() {
        openModal("Ayuda rápida – Librería Mariale", `
            <p>Este sistema está diseñado para operar el mostrador en <strong>3 pasos simples</strong>:</p>
            <ol style="padding-left: 20px; line-height: 1.7;">
                <li><strong>Buscar:</strong> Escribe el nombre o código del producto. Presiona <kbd style="padding:2px 6px;border:1px solid #888;border-radius:4px;">F2</kbd> para ir directo al buscador en <em>Ventas</em>, <em>Productos</em> o <em>Inventario</em>.</li>
                <li><strong>Cobrar:</strong> Agrega los productos, selecciona <strong>Efectivo</strong> (con cálculo automático de vuelto) o <strong>Yape</strong> y confirma.</li>
                <li><strong>Controlar stock:</strong> El inventario se descuenta automáticamente. Todo producto con <strong>4 unidades o menos</strong> aparece en alertas de reposición.</li>
            </ol>
            <div class="alert-box alert-info" style="margin-top:12px;">
                Atajos útiles: <strong>F2</strong> enfoca la búsqueda · <strong>Esc</strong> cierra ventanas emergentes.
            </div>
            <div class="modal-actions">
                <button type="button" class="btn btn-primary" id="btn-help-ok">Entendido</button>
            </div>
        `);
        document.getElementById("btn-help-ok").addEventListener("click", closeModal);
    }

    function openReponerModal(producto, onSuccess) {
        openModal(`Reponer producto`, `
            <p style="margin-top:0;"><strong>${esc(producto.nombre)}</strong> (${esc(producto.codigo)})</p>
            <p style="color:var(--text-secondary);margin-top:4px;">
                Stock actual: <strong>${producto.stock} unidades</strong> · Proveedor: <strong>${esc(producto.proveedor)}</strong>
            </p>
            <form id="form-reponer">
                <div class="form-group">
                    <label class="form-label" for="reponer-cantidad">Cantidad a añadir</label>
                    <input type="number" id="reponer-cantidad" class="input" min="1" value="10" required>
                </div>
                <div class="form-group">
                    <label class="form-label" for="reponer-obs">Observación (opcional)</label>
                    <input type="text" id="reponer-obs" class="input" placeholder="Ej. Pedido semanal al proveedor">
                </div>
                <div class="modal-actions">
                    <button type="button" class="btn btn-secondary" id="btn-reponer-cancel">Cancelar</button>
                    <button type="submit" class="btn btn-primary">Guardar reposición</button>
                </div>
            </form>
        `);
        document.getElementById("btn-reponer-cancel").addEventListener("click", closeModal);
        document.getElementById("reponer-cantidad").focus();
        document.getElementById("form-reponer").addEventListener("submit", async (e) => {
            e.preventDefault();
            const cantidad = parseInt(document.getElementById("reponer-cantidad").value, 10);
            const observacion = document.getElementById("reponer-obs").value.trim();
            try {
                const updated = await api(`/api/productos/${producto.id}/reponer`, {
                    method: "POST",
                    body: JSON.stringify({ cantidad, observacion })
                });
                closeModal();
                showToast(`Stock de ${updated.nombre} actualizado a ${updated.stock} unidades.`, "success");
                if (onSuccess) onSuccess(updated);
            } catch (err) {
                showToast(err.message, "error");
            }
        });
    }

    function openDeleteModal(producto, onSuccess) {
        openModal("Eliminar producto del catálogo", `
            <p style="margin-top:0;">¿Deseas eliminar <strong>${esc(producto.nombre)}</strong> (${esc(producto.codigo)}) del catálogo?</p>
            <p style="color:var(--text-secondary);">El producto dejará de aparecer en ventas e inventario, conservando el historial de ventas anteriores.</p>
            <div class="modal-actions">
                <button type="button" class="btn btn-secondary" id="btn-del-cancel">Cancelar</button>
                <button type="button" class="btn btn-danger" id="btn-del-confirm">Sí, eliminar producto</button>
            </div>
        `);
        document.getElementById("btn-del-cancel").addEventListener("click", closeModal);
        document.getElementById("btn-del-confirm").addEventListener("click", async () => {
            try {
                await api(`/api/productos/${producto.id}`, { method: "DELETE" });
                closeModal();
                showToast(`Producto ${producto.nombre} eliminado correctamente.`, "success");
                if (onSuccess) onSuccess();
            } catch (err) {
                showToast(err.message, "error");
            }
        });
    }

    // ---------- Navegación y Header ----------
    function parseHash() {
        const raw = (window.location.hash || "#inicio").replace(/^#/, "");
        const [pathPart, queryPart] = raw.split("?");
        const route = (pathPart || "inicio").toLowerCase();
        const params = new URLSearchParams(queryPart || "");
        return { route, params };
    }

    function navigate(hash) {
        if (window.location.hash === hash) {
            renderCurrentRoute();
        } else {
            window.location.hash = hash;
        }
    }

    function updateChrome(activeRoute) {
        const header = document.getElementById("app-header");
        const subBar = document.getElementById("sub-bar");
        const footer = document.getElementById("app-footer");

        if (!state.user) {
            header.classList.add("hidden");
            subBar.classList.add("hidden");
            footer.classList.add("hidden");
            return;
        }

        header.classList.remove("hidden");
        subBar.classList.remove("hidden");
        footer.classList.remove("hidden");

        const rolTexto = esPropietaria() ? "Propietaria" : "Empleado";
        document.getElementById("user-greeting").textContent = `Hola, ${state.user.nombreCompleto}`;
        document.getElementById("user-role-label").textContent = rolTexto;
        document.getElementById("sub-avatar").textContent = state.user.nombreCompleto.charAt(0).toUpperCase();
        document.getElementById("sub-user-text").textContent = `Hola, ${state.user.nombreCompleto} / ${rolTexto}`;
        document.getElementById("sub-date-text").textContent = `${formatDateLong()} · Tu librería, bajo control`;

        const navItems = esPropietaria()
            ? [
                { route: "inicio", label: "Inicio", icon: "🏠", matches: ["inicio"] },
                { route: "productos", label: "Productos", icon: "📦", matches: ["productos", "nuevo-producto", "editar-producto", "detalle-producto"] },
                { route: "registrar-venta", label: "Ventas", icon: "🛒", matches: ["registrar-venta", "confirmacion-venta"] },
                { route: "inventario", label: "Inventario", icon: "📋", matches: ["inventario", "productos-por-reponer"] },
                { route: "reportes", label: "Reportes", icon: "📊", matches: ["reportes", "reporte-semanal"] }
            ]
            : [
                { route: "inicio", label: "Inicio", icon: "🏠", matches: ["inicio"] },
                { route: "registrar-venta", label: "Ventas", icon: "🛒", matches: ["registrar-venta", "confirmacion-venta"] },
                { route: "inventario", label: "Inventario", icon: "📋", matches: ["inventario"] }
            ];

        const nav = document.getElementById("main-nav");
        nav.innerHTML = navItems.map((item) => {
            const isActive = item.matches.includes(activeRoute);
            return `<a href="#${item.route}" class="nav-link ${isActive ? "active" : ""}" ${isActive ? 'aria-current="page"' : ""}>
                <span aria-hidden="true">${item.icon}</span> ${item.label}
            </a>`;
        }).join("");
    }

    async function doLogout() {
        try {
            await api("/api/auth/logout", { method: "POST" });
        } catch (_) {
            // ignorar
        }
        state.user = null;
        state.cart = [];
        state.ultimaVenta = null;
        navigate("#inicio-sesion");
        showToast("Sesión cerrada correctamente.", "success");
    }

    // ---------- Vista 1: Inicio de Sesión (RF09) ----------
    function renderLogin() {
        updateChrome("inicio-sesion");
        let selectedRole = "PROPIETARIA";
        const main = document.getElementById("app-main");
        main.innerHTML = `
            <div class="login-shell">
                <div class="login-card">
                    <div class="login-brand">
                        <div class="login-logo" aria-hidden="true">LM</div>
                        <h1 class="page-title" style="font-size:1.6rem;">Librería Mariale</h1>
                        <p class="page-subtitle">Sistema de Gestión de Ventas e Inventario</p>
                    </div>

                    <div id="login-error" class="alert-box alert-danger hidden" role="alert"></div>

                    <form id="login-form" novalidate>
                        <div class="form-group">
                            <span class="form-label">Selecciona tu rol de acceso</span>
                            <div class="role-selector" role="radiogroup" aria-label="Rol de usuario">
                                <button type="button" class="role-option active" data-rol="PROPIETARIA" aria-checked="true">
                                    <span class="role-option-title">Propietaria</span>
                                    <span class="role-option-desc">Administración total y reportes</span>
                                </button>
                                <button type="button" class="role-option" data-rol="EMPLEADO" aria-checked="false">
                                    <span class="role-option-title">Empleado</span>
                                    <span class="role-option-desc">Ventas y consulta en mostrador</span>
                                </button>
                            </div>
                        </div>

                        <div class="form-group">
                            <label class="form-label" for="login-user">Usuario</label>
                            <input type="text" id="login-user" class="input" autocomplete="username" placeholder="Ej. beatriz" required>
                        </div>

                        <div class="form-group">
                            <label class="form-label" for="login-pass">Contraseña</label>
                            <div class="password-wrap">
                                <input type="password" id="login-pass" class="input" autocomplete="current-password" placeholder="Ingresa tu contraseña" required>
                                <button type="button" id="btn-toggle-pass" class="btn-toggle-pass" aria-label="Mostrar u ocultar contraseña">Mostrar</button>
                            </div>
                        </div>

                        <button type="submit" id="btn-login-submit" class="btn btn-primary btn-lg btn-block">
                            Entrar al sistema
                        </button>
                    </form>

                    <div class="demo-creds">
                        <strong>Acceso rápido:</strong>
                        <div class="demo-btns">
                            <button type="button" class="btn btn-secondary" id="fill-propietaria" style="min-height:40px;padding:6px 12px;font-size:0.86rem;">
                                Propietaria: beatriz / admin
                            </button>
                            <button type="button" class="btn btn-secondary" id="fill-empleado" style="min-height:40px;padding:6px 12px;font-size:0.86rem;">
                                Empleado: empleado / ventas
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;

        const userInput = document.getElementById("login-user");
        const passInput = document.getElementById("login-pass");
        const errorBox = document.getElementById("login-error");

        function setRole(rol) {
            selectedRole = rol;
            document.querySelectorAll(".role-option").forEach((btn) => {
                const active = btn.dataset.rol === rol;
                btn.classList.toggle("active", active);
                btn.setAttribute("aria-checked", String(active));
            });
            userInput.placeholder = rol === "PROPIETARIA" ? "Ej. beatriz" : "Ej. empleado";
            errorBox.classList.add("hidden");
        }

        document.querySelectorAll(".role-option").forEach((btn) => {
            btn.addEventListener("click", () => setRole(btn.dataset.rol));
        });

        document.getElementById("btn-toggle-pass").addEventListener("click", (e) => {
            const isPass = passInput.type === "password";
            passInput.type = isPass ? "text" : "password";
            e.target.textContent = isPass ? "Ocultar" : "Mostrar";
        });

        document.getElementById("fill-propietaria").addEventListener("click", () => {
            setRole("PROPIETARIA");
            userInput.value = "beatriz";
            passInput.value = "admin";
        });

        document.getElementById("fill-empleado").addEventListener("click", () => {
            setRole("EMPLEADO");
            userInput.value = "empleado";
            passInput.value = "ventas";
        });

        document.getElementById("login-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            errorBox.classList.add("hidden");
            const username = userInput.value.trim();
            const password = passInput.value;

            if (!username || !password) {
                errorBox.textContent = "Ingresa tu usuario y contraseña para continuar.";
                errorBox.classList.remove("hidden");
                return;
            }

            try {
                const user = await api("/api/auth/login", {
                    method: "POST",
                    body: JSON.stringify({ username, password, rol: selectedRole })
                });
                state.user = user;
                state.cart = [];
                await loadProveedores();
                showToast(`¡Bienvenido(a), ${user.nombreCompleto}!`, "success");
                navigate("#inicio");
            } catch (err) {
                errorBox.textContent = err.message;
                errorBox.classList.remove("hidden");
            }
        });
    }

    // ---------- Vista 2: Inicio / Dashboard (RF07, RF09) ----------
    async function renderDashboard() {
        updateChrome("inicio");
        const main = document.getElementById("app-main");
        main.innerHTML = `<div class="card">Cargando resumen del negocio...</div>`;

        try {
            const data = await api("/api/dashboard");
            if (esPropietaria()) {
                renderDashboardPropietaria(data);
            } else {
                renderDashboardEmpleado(data);
            }
        } catch (err) {
            main.innerHTML = `<div class="alert-box alert-danger">${esc(err.message)}</div>`;
        }
    }

    function renderDashboardPropietaria(data) {
        const main = document.getElementById("app-main");
        const alertasRows = data.alertasStock.length
            ? data.alertasStock.slice(0, 6).map((p) => `
                <tr>
                    <td>
                        <div class="prod-name">${esc(p.nombre)}</div>
                        <div class="prod-code">${esc(p.codigo)} · ${esc(p.ubicacion)} · ${esc(p.proveedor)}</div>
                    </td>
                    <td><strong>${p.stock}</strong> / mín. ${p.stockMinimo}</td>
                    <td>${badgeEstado(p.estadoStock)}</td>
                    <td>
                        <button type="button" class="btn btn-outline-primary btn-reponer-dash" data-id="${p.id}">
                            Reponer →
                        </button>
                    </td>
                </tr>
            `).join("")
            : `<tr><td colspan="4">Excelente: no hay productos con stock crítico (≤ 4 unidades).</td></tr>`;

        const ventasRows = data.ventasRecientes.length
            ? data.ventasRecientes.map((v) => {
                const dt = formatDateTime(v.fechaHora);
                return `
                    <tr>
                        <td><strong>${esc(v.numeroVenta)}</strong><div class="prod-code">${dt.fecha} · ${dt.hora}</div></td>
                        <td>${esc(v.resumenProductos)}<div class="prod-code">${v.totalUnidades} unidades · ${esc(v.vendedor)}</div></td>
                        <td><strong>${money(v.total)}</strong></td>
                        <td>${badgePago(v.medioPago)}</td>
                    </tr>
                `;
            }).join("")
            : `<tr><td colspan="4">Aún no hay ventas registradas.</td></tr>`;

        main.innerHTML = `
            <div class="page-header">
                <div>
                    <h1 class="page-title">Resumen del negocio</h1>
                    <p class="page-subtitle">Todo lo que necesitas saber de tu librería en un solo vistazo.</p>
                </div>
                <div class="header-actions">
                    <span class="badge badge-efectivo">📅 ${esc(formatDateLong())}</span>
                </div>
            </div>

            ${data.productosCriticos > 0 ? `
                <div class="alert-box alert-warning" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
                    <span>⚠️ <strong>Alerta de reposición:</strong> Tienes <strong>${data.productosCriticos} productos</strong> con 4 unidades o menos (${data.productosAgotados} agotados y ${data.productosBajoStock} en bajo stock).</span>
                    <a href="#productos-por-reponer" class="btn btn-primary">Ver productos por reponer</a>
                </div>
            ` : ""}

            <div class="kpi-grid">
                <div class="kpi-card">
                    <div class="kpi-top">
                        <span class="kpi-label">Productos registrados</span>
                        <span class="kpi-icon">📦</span>
                    </div>
                    <div class="kpi-value">${data.totalProductos}</div>
                    <div class="kpi-note">En tu catálogo activo</div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-top">
                        <span class="kpi-label">Ventas de hoy</span>
                        <span class="kpi-icon primary">💰</span>
                    </div>
                    <div class="kpi-value primary">${money(data.ventasHoyMonto)}</div>
                    <div class="kpi-note">${data.ventasHoyCantidad} ventas registradas hoy</div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-top">
                        <span class="kpi-label">Stock crítico (≤ 4)</span>
                        <span class="kpi-icon warn">⚠️</span>
                    </div>
                    <div class="kpi-value warn">${data.productosCriticos}</div>
                    <div class="kpi-note">${data.productosBajoStock} bajo stock · ${data.productosAgotados} agotados</div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-top">
                        <span class="kpi-label">Unidades en inventario</span>
                        <span class="kpi-icon success">📋</span>
                    </div>
                    <div class="kpi-value">${data.unidadesDisponibles}</div>
                    <div class="kpi-note">Disponibles en la librería</div>
                </div>
            </div>

            <div class="banner-cta">
                <div>
                    <strong style="font-size:1.08rem;">¿Lista para registrar una nueva venta?</strong>
                    <div style="color:var(--text-secondary);">Registra una venta en 3 pasos y tu inventario se actualizará automáticamente.</div>
                </div>
                <div class="header-actions">
                    <a href="#inventario" class="btn btn-secondary">Ver inventario</a>
                    <a href="#registrar-venta" class="btn btn-primary">+ Registrar venta</a>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <div>
                        <h2 class="card-title">Alertas de stock crítico (≤ 4 unidades)</h2>
                        <p class="card-subtitle">Revisa estos productos antes de que se terminen y repón con un clic.</p>
                    </div>
                    <a href="#productos-por-reponer" class="btn btn-secondary">Ver lista completa (${data.productosCriticos}) →</a>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Producto</th>
                                <th>Stock</th>
                                <th>Estado</th>
                                <th>Acción</th>
                            </tr>
                        </thead>
                        <tbody>${alertasRows}</tbody>
                    </table>
                </div>
            </div>

            <div class="card">
                <div class="card-header">
                    <div>
                        <h2 class="card-title">Ventas recientes</h2>
                        <p class="card-subtitle">Últimas transacciones registradas en mostrador.</p>
                    </div>
                    <a href="#reportes" class="btn btn-secondary">Ver reportes →</a>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Venta / Fecha</th>
                                <th>Productos</th>
                                <th>Total</th>
                                <th>Medio de pago</th>
                            </tr>
                        </thead>
                        <tbody>${ventasRows}</tbody>
                    </table>
                </div>
            </div>
        `;

        main.querySelectorAll(".btn-reponer-dash").forEach((btn) => {
            btn.addEventListener("click", () => {
                const prod = data.alertasStock.find((p) => String(p.id) === btn.dataset.id);
                if (prod) openReponerModal(prod, () => renderDashboard());
            });
        });
    }

    function renderDashboardEmpleado(data) {
        const main = document.getElementById("app-main");
        const alertasRows = data.alertasStock.length
            ? data.alertasStock.map((p) => `
                <tr>
                    <td>
                        <div class="prod-name">${esc(p.nombre)}</div>
                        <div class="prod-code">${esc(p.codigo)} · ${esc(p.categoria)}</div>
                    </td>
                    <td><strong>${esc(p.ubicacion)}</strong></td>
                    <td><strong>${p.stock}</strong> unidades</td>
                    <td>${badgeEstado(p.estadoStock)}</td>
                </tr>
            `).join("")
            : `<tr><td colspan="4">Todos los productos tienen stock disponible.</td></tr>`;

        main.innerHTML = `
            <div class="page-header">
                <div>
                    <h1 class="page-title">Inicio de mostrador</h1>
                    <p class="page-subtitle">Acceso operativo para atención rápida al cliente y consulta de inventario.</p>
                </div>
                <span class="badge-readonly">🔒 Rol Empleado</span>
            </div>

            <div class="kpi-grid">
                <div class="kpi-card">
                    <div class="kpi-top">
                        <span class="kpi-label">Ventas realizadas hoy</span>
                        <span class="kpi-icon primary">🛒</span>
                    </div>
                    <div class="kpi-value primary">${data.ventasHoyCantidad}</div>
                    <div class="kpi-note">Operaciones completadas hoy</div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-top">
                        <span class="kpi-label">Productos en catálogo</span>
                        <span class="kpi-icon">📦</span>
                    </div>
                    <div class="kpi-value">${data.totalProductos}</div>
                    <div class="kpi-note">Artículos disponibles para consulta</div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-top">
                        <span class="kpi-label">Stock crítico (≤ 4)</span>
                        <span class="kpi-icon warn">⚠️</span>
                    </div>
                    <div class="kpi-value warn">${data.productosCriticos}</div>
                    <div class="kpi-note">${data.productosBajoStock} bajo stock · ${data.productosAgotados} agotados</div>
                </div>

                <div class="kpi-card">
                    <div class="kpi-top">
                        <span class="kpi-label">Unidades en tienda</span>
                        <span class="kpi-icon success">📋</span>
                    </div>
                    <div class="kpi-value">${data.unidadesDisponibles}</div>
                    <div class="kpi-note">Actualizado automáticamente</div>
                </div>
            </div>

            <div class="banner-cta">
                <div>
                    <strong style="font-size:1.08rem;">Operación de mostrador</strong>
                    <div style="color:var(--text-secondary);">Registra ventas con Efectivo o Yape y verifica existencias y ubicación en estantes.</div>
                </div>
                <div class="header-actions">
                    <a href="#inventario" class="btn btn-secondary">Consultar inventario</a>
                    <a href="#registrar-venta" class="btn btn-primary">+ Registrar venta</a>
                </div>
            </div>

            <div class="alert-box alert-info">
                ℹ️ La gestión del catálogo, costos de compra, reposición y reportes financieros están reservados para la propietaria.
            </div>

            <div class="card">
                <div class="card-header">
                    <div>
                        <h2 class="card-title">Alertas de stock crítico (solo lectura)</h2>
                        <p class="card-subtitle">Consulta qué productos están por agotarse para informar a los clientes o avisar a la propietaria.</p>
                    </div>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Producto</th>
                                <th>Ubicación</th>
                                <th>Stock actual</th>
                                <th>Estado</th>
                            </tr>
                        </thead>
                        <tbody>${alertasRows}</tbody>
                    </table>
                </div>
            </div>
        `;
    }

    // ---------- Vista 3: Gestión de Productos (RF01, RF02 - Solo Propietaria) ----------
    async function renderProductos() {
        updateChrome("productos");
        const main = document.getElementById("app-main");
        main.innerHTML = `
            <div class="page-header">
                <div>
                    <h1 class="page-title">Productos</h1>
                    <p class="page-subtitle">Administra el catálogo de útiles de Librería Mariale.</p>
                </div>
                <div class="header-actions">
                    <a href="#nuevo-producto" class="btn btn-primary">+ Nuevo producto</a>
                </div>
            </div>

            <div class="card">
                <div class="filter-bar">
                    <div class="search-box">
                        <span class="search-icon" aria-hidden="true">🔍</span>
                        <input type="search" id="prod-search" class="input" data-f2-search="true"
                               placeholder="Buscar por nombre, código o categoría..." value="${esc(state.productosQuery)}">
                        <span class="kbd-badge">F2</span>
                    </div>
                    <span id="prod-count" style="font-weight:700;color:var(--text-secondary);">Cargando...</span>
                </div>
                <div id="prod-table-area"></div>
            </div>
        `;

        const searchInput = document.getElementById("prod-search");

        async function loadAndRender() {
            try {
                const q = state.productosQuery.trim();
                const url = q ? `/api/productos?q=${encodeURIComponent(q)}` : "/api/productos";
                const list = await api(url);
                state.productosCache = list;

                const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
                if (state.productosPage > totalPages) state.productosPage = totalPages;
                const start = (state.productosPage - 1) * PAGE_SIZE;
                const pageItems = list.slice(start, start + PAGE_SIZE);

                document.getElementById("prod-count").textContent = `${list.length} productos encontrados`;

                const rows = pageItems.length
                    ? pageItems.map((p) => `
                        <tr>
                            <td><strong>${esc(p.codigo)}</strong></td>
                            <td>
                                <div class="prod-name">${esc(p.nombre)}</div>
                                <div class="prod-code">${esc(p.proveedor)}</div>
                            </td>
                            <td>${esc(p.categoria)}</td>
                            <td>${esc(p.ubicacion)}</td>
                            <td>${money(p.costoUnitario)}</td>
                            <td><strong>${money(p.precio)}</strong></td>
                            <td><strong>${p.stock}</strong></td>
                            <td>${badgeEstado(p.estadoStock)}</td>
                            <td>
                                <div class="table-actions">
                                    <a href="#detalle-producto?id=${p.id}" class="btn btn-secondary">Ver</a>
                                    <a href="#editar-producto?id=${p.id}" class="btn btn-outline-primary">Editar</a>
                                    <button type="button" class="btn btn-outline-danger btn-del-prod" data-id="${p.id}">Eliminar</button>
                                </div>
                            </td>
                        </tr>
                    `).join("")
                    : `<tr><td colspan="9">No se encontraron productos que coincidan con tu búsqueda.</td></tr>`;

                document.getElementById("prod-table-area").innerHTML = `
                    <div class="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>Código</th>
                                    <th>Producto</th>
                                    <th>Categoría</th>
                                    <th>Ubicación</th>
                                    <th>Costo</th>
                                    <th>Precio</th>
                                    <th>Stock</th>
                                    <th>Estado</th>
                                    <th>Acciones</th>
                                </tr>
                            </thead>
                            <tbody>${rows}</tbody>
                        </table>
                    </div>
                    <div class="pagination">
                        <span>Página ${state.productosPage} de ${totalPages}</span>
                        <div class="pagination-controls">
                            <button type="button" class="btn btn-secondary" id="btn-prev-page" ${state.productosPage <= 1 ? "disabled" : ""}>← Anterior</button>
                            <button type="button" class="btn btn-secondary" id="btn-next-page" ${state.productosPage >= totalPages ? "disabled" : ""}>Siguiente →</button>
                        </div>
                    </div>
                `;

                document.getElementById("btn-prev-page").addEventListener("click", () => {
                    if (state.productosPage > 1) {
                        state.productosPage--;
                        loadAndRender();
                    }
                });

                document.getElementById("btn-next-page").addEventListener("click", () => {
                    if (state.productosPage < totalPages) {
                        state.productosPage++;
                        loadAndRender();
                    }
                });

                document.querySelectorAll(".btn-del-prod").forEach((btn) => {
                    btn.addEventListener("click", () => {
                        const prod = list.find((p) => String(p.id) === btn.dataset.id);
                        if (prod) openDeleteModal(prod, loadAndRender);
                    });
                });
            } catch (err) {
                document.getElementById("prod-table-area").innerHTML = `<div class="alert-box alert-danger">${esc(err.message)}</div>`;
            }
        }

        searchInput.addEventListener("input", (e) => {
            state.productosQuery = e.target.value;
            state.productosPage = 1;
            loadAndRender();
        });

        await loadAndRender();
    }

    // ---------- Vista 4: Formulario 1 columna Nuevo / Editar Producto (RF01, Criterio 8.1) ----------
    async function renderProductoForm(editId = null) {
        updateChrome(editId ? "editar-producto" : "nuevo-producto");
        const main = document.getElementById("app-main");
        main.innerHTML = `<div class="card">Cargando formulario...</div>`;

        await loadProveedores();
        let prod = null;
        if (editId) {
            try {
                prod = await api(`/api/productos/${editId}`);
            } catch (err) {
                main.innerHTML = `<div class="alert-box alert-danger">${esc(err.message)}</div>`;
                return;
            }
        }

        const nombresProv = state.proveedores.map((p) => p.nombre);
        if (prod && prod.proveedor && !nombresProv.includes(prod.proveedor)) {
            nombresProv.push(prod.proveedor);
        }

        const catOptions = Array.from(new Set([...CATEGORIAS_BASE, ...(prod ? [prod.categoria] : [])]));
        const ubicOptions = Array.from(new Set([...UBICACIONES_BASE, ...(prod ? [prod.ubicacion] : [])]));

        main.innerHTML = `
            <div style="margin-bottom:12px;">
                <a href="#productos" class="btn btn-secondary">← Volver a productos</a>
            </div>

            <div class="page-header">
                <div>
                    <h1 class="page-title">${editId ? "Editar producto" : "Nuevo producto"}</h1>
                    <p class="page-subtitle">${editId ? "Actualiza la información del producto en el catálogo." : "Registra un nuevo producto en el catálogo de la librería."}</p>
                </div>
            </div>

            <div class="card form-single-col">
                <div id="prod-form-error" class="alert-box alert-danger hidden" role="alert"></div>
                <form id="prod-form">
                    <div class="form-group">
                        <label class="form-label" for="f-codigo">Código del producto</label>
                        <input type="text" id="f-codigo" class="input" maxlength="20"
                               value="${esc(prod ? prod.codigo : "")}" placeholder="Déjalo vacío para generar automáticamente (ej. P017)">
                        <span class="form-hint">Se usa para búsqueda rápida en el mostrador.</span>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="f-nombre">Nombre del producto *</label>
                        <input type="text" id="f-nombre" class="input" maxlength="120" required
                               value="${esc(prod ? prod.nombre : "")}" placeholder="Ej. Cuaderno A4 cuadriculado">
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="f-categoria">Categoría *</label>
                        <select id="f-categoria" class="select" required>
                            <option value="">Selecciona una categoría</option>
                            ${catOptions.map((c) => `<option value="${esc(c)}" ${prod && prod.categoria === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
                        </select>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="f-ubicacion">Ubicación en tienda *</label>
                        <select id="f-ubicacion" class="select" required>
                            ${ubicOptions.map((u) => `<option value="${esc(u)}" ${(prod ? prod.ubicacion : "Estante A") === u ? "selected" : ""}>${esc(u)}</option>`).join("")}
                        </select>
                        <span class="form-hint">Ayuda a los trabajadores nuevos a encontrar el producto rápido.</span>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="f-costo">Costo unitario de compra (S/) *</label>
                        <div class="input-with-prefix">
                            <span class="input-prefix">S/</span>
                            <input type="number" id="f-costo" class="input" step="0.01" min="0.10" required
                                   value="${prod ? Number(prod.costoUnitario).toFixed(2) : ""}" placeholder="0.00">
                        </div>
                        <span class="form-hint">Solo visible para la propietaria; se usa para calcular la ganancia real en Reportes.</span>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="f-precio">Precio de venta al público (S/) *</label>
                        <div class="input-with-prefix">
                            <span class="input-prefix">S/</span>
                            <input type="number" id="f-precio" class="input" step="0.01" min="0.10" required
                                   value="${prod ? Number(prod.precio).toFixed(2) : ""}" placeholder="0.00">
                        </div>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="f-stock">Cantidad en stock *</label>
                        <input type="number" id="f-stock" class="input" min="0" step="1" required
                               value="${prod ? prod.stock : 0}">
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="f-minimo">Umbral de alerta de stock bajo *</label>
                        <input type="number" id="f-minimo" class="input" min="1" step="1" required
                               value="${prod ? prod.stockMinimo : 4}">
                        <span class="form-hint">Por defecto se muestra alerta cuando queden 4 unidades o menos.</span>
                    </div>

                    <div class="form-group">
                        <label class="form-label" for="f-proveedor">Proveedor habitual *</label>
                        <select id="f-proveedor" class="select" required>
                            <option value="">Selecciona uno de tus proveedores fijos</option>
                            ${nombresProv.map((p) => `<option value="${esc(p)}" ${prod && prod.proveedor === p ? "selected" : ""}>${esc(p)}</option>`).join("")}
                            <option value="__OTRO__">+ Ingresar otro proveedor...</option>
                        </select>
                    </div>

                    <div class="form-group hidden" id="grupo-otro-prov">
                        <label class="form-label" for="f-proveedor-otro">Nombre del nuevo proveedor *</label>
                        <input type="text" id="f-proveedor-otro" class="input" placeholder="Ej. Distribuidora Central">
                    </div>

                    <div class="header-actions" style="margin-top:24px;">
                        <button type="submit" class="btn btn-primary btn-lg">
                            ✓ ${editId ? "Guardar cambios" : "Guardar producto"}
                        </button>
                        <a href="#productos" class="btn btn-secondary btn-lg">Cancelar</a>
                    </div>
                </form>
            </div>
        `;

        const provSelect = document.getElementById("f-proveedor");
        const otroGroup = document.getElementById("grupo-otro-prov");
        const otroInput = document.getElementById("f-proveedor-otro");

        provSelect.addEventListener("change", () => {
            const isOtro = provSelect.value === "__OTRO__";
            otroGroup.classList.toggle("hidden", !isOtro);
            otroInput.required = isOtro;
            if (isOtro) otroInput.focus();
        });

        document.getElementById("prod-form").addEventListener("submit", async (e) => {
            e.preventDefault();
            const errBox = document.getElementById("prod-form-error");
            errBox.classList.add("hidden");

            const proveedor = provSelect.value === "__OTRO__" ? otroInput.value.trim() : provSelect.value;
            const payload = {
                codigo: document.getElementById("f-codigo").value.trim(),
                nombre: document.getElementById("f-nombre").value.trim(),
                categoria: document.getElementById("f-categoria").value,
                ubicacion: document.getElementById("f-ubicacion").value,
                costoUnitario: parseFloat(document.getElementById("f-costo").value),
                precio: parseFloat(document.getElementById("f-precio").value),
                stock: parseInt(document.getElementById("f-stock").value, 10),
                stockMinimo: parseInt(document.getElementById("f-minimo").value, 10),
                proveedor
            };

            try {
                if (editId) {
                    await api(`/api/productos/${editId}`, { method: "PUT", body: JSON.stringify(payload) });
                    showToast("Producto actualizado correctamente.", "success");
                } else {
                    await api("/api/productos", { method: "POST", body: JSON.stringify(payload) });
                    showToast("Producto registrado correctamente en el catálogo.", "success");
                }
                await loadProveedores();
                navigate("#productos");
            } catch (err) {
                errBox.textContent = err.message;
                errBox.classList.remove("hidden");
            }
        });
    }

    // ---------- Vista 5: Detalle de Producto ----------
    async function renderDetalleProducto(id) {
        updateChrome("detalle-producto");
        const main = document.getElementById("app-main");
        main.innerHTML = `<div class="card">Cargando detalle del producto...</div>`;

        try {
            const p = await api(`/api/productos/${id}`);
            const margen = Number(p.precio) - Number(p.costoUnitario || 0);
            main.innerHTML = `
                <div style="margin-bottom:12px;">
                    <a href="#productos" class="btn btn-secondary">← Volver a productos</a>
                </div>

                <div class="card">
                    <div class="card-header">
                        <div>
                            <div class="prod-code">${esc(p.codigo)} · ${esc(p.categoria)}</div>
                            <h1 class="page-title" style="margin-top:4px;">${esc(p.nombre)}</h1>
                        </div>
                        ${badgeEstado(p.estadoStock)}
                    </div>

                    <div class="detail-grid">
                        <div class="detail-item">
                            <div class="detail-label">Código</div>
                            <div class="detail-val">${esc(p.codigo)}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Categoría</div>
                            <div class="detail-val">${esc(p.categoria)}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Ubicación en tienda</div>
                            <div class="detail-val">${esc(p.ubicacion)}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Precio de venta</div>
                            <div class="detail-val">${money(p.precio)}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Costo unitario</div>
                            <div class="detail-val">${money(p.costoUnitario)}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Ganancia por unidad</div>
                            <div class="detail-val" style="color:var(--success-text);">${money(margen)}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Stock actual</div>
                            <div class="detail-val">${p.stock} unidades</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Stock mínimo de alerta</div>
                            <div class="detail-val">${p.stockMinimo} unidades</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Proveedor</div>
                            <div class="detail-val">${esc(p.proveedor)}</div>
                        </div>
                    </div>

                    <div class="header-actions" style="margin-top:16px;">
                        <a href="#editar-producto?id=${p.id}" class="btn btn-primary">Editar producto</a>
                        <button type="button" class="btn btn-success" id="btn-reponer-det">+ Reponer stock</button>
                        <a href="#inventario" class="btn btn-secondary">Ir a inventario</a>
                    </div>
                </div>
            `;

            document.getElementById("btn-reponer-det").addEventListener("click", () => {
                openReponerModal(p, () => renderDetalleProducto(id));
            });
        } catch (err) {
            main.innerHTML = `<div class="alert-box alert-danger">${esc(err.message)}</div>`;
        }
    }

    // ---------- Vista 6: Registro Rápido de Ventas / POS (RF02, RF03, RF04, RF05) ----------
    async function renderRegistrarVenta() {
        updateChrome("registrar-venta");
        const main = document.getElementById("app-main");
        main.innerHTML = `
            <div class="page-header">
                <div>
                    <h1 class="page-title">Registrar venta</h1>
                    <p class="page-subtitle">Flujo rápido en 3 pasos: 1) Busca y agrega productos · 2) Elige Efectivo o Yape · 3) Confirma la venta.</p>
                </div>
                <span class="badge badge-efectivo">📅 ${esc(formatDateLong())}</span>
            </div>

            <div class="pos-grid">
                <div class="card">
                    <div class="card-header">
                        <div>
                            <h2 class="card-title">1. Agregar productos</h2>
                            <p class="card-subtitle">Busca por nombre o código. Presiona F2 en cualquier momento.</p>
                        </div>
                    </div>
                    <div class="search-box" style="margin-bottom:14px;">
                        <span class="search-icon" aria-hidden="true">🔍</span>
                        <input type="search" id="pos-search" class="input" data-f2-search="true"
                               placeholder="Buscar producto o código (F2)..." value="${esc(state.posQuery)}">
                        <span class="kbd-badge">F2</span>
                    </div>
                    <div id="pos-catalog" class="pos-catalog-list">Cargando catálogo...</div>
                </div>

                <div class="card pos-cart-sticky" id="pos-cart-panel"></div>
            </div>
        `;

        let allProducts = [];
        try {
            allProducts = await api("/api/productos");
        } catch (err) {
            showToast(err.message, "error");
            return;
        }

        function getCartItem(prodId) {
            return state.cart.find((item) => item.producto.id === prodId);
        }

        function addToCart(prod) {
            state.cartAlert = "";
            if (prod.stock <= 0) {
                state.cartAlert = `No hay stock disponible de ${prod.nombre} (0 unidades).`;
                showToast(state.cartAlert, "error");
                renderCart();
                return;
            }
            const existing = getCartItem(prod.id);
            if (existing) {
                if (existing.cantidad >= prod.stock) {
                    state.cartAlert = `Cantidad solicitada supera el stock disponible (${prod.stock} unidades) para ${prod.nombre}.`;
                    showToast(state.cartAlert, "warning");
                    renderCart();
                    return;
                }
                existing.cantidad++;
            } else {
                state.cart.push({ producto: prod, cantidad: 1 });
            }
            renderCatalog();
            renderCart();
        }

        function setCartQty(prodId, newQty) {
            const item = getCartItem(prodId);
            if (!item) return;

            if (Number.isNaN(newQty) || newQty <= 0) {
                state.cart = state.cart.filter((i) => i.producto.id !== prodId);
                state.cartAlert = "";
            } else if (newQty > item.producto.stock) {
                item.cantidad = item.producto.stock;
                state.cartAlert = `Cantidad solicitada supera el stock disponible (${item.producto.stock} unidades) para ${item.producto.nombre}.`;
                showToast(state.cartAlert, "error");
            } else {
                item.cantidad = newQty;
                state.cartAlert = "";
            }
            renderCatalog();
            renderCart();
        }

        function renderCatalog() {
            const q = state.posQuery.trim().toLowerCase();
            const filtered = q
                ? allProducts.filter((p) =>
                    p.nombre.toLowerCase().includes(q) ||
                    p.codigo.toLowerCase().includes(q) ||
                    p.categoria.toLowerCase().includes(q)
                )
                : allProducts;

            const container = document.getElementById("pos-catalog");
            if (!filtered.length) {
                container.innerHTML = `<div class="alert-box alert-info">No se encontraron productos para "${esc(state.posQuery)}".</div>`;
                return;
            }

            container.innerHTML = filtered.map((p) => {
                const inCart = getCartItem(p.id);
                const qtyInCart = inCart ? inCart.cantidad : 0;
                const sinStock = p.stock <= 0;
                const alTope = qtyInCart >= p.stock;

                return `
                    <div class="pos-product-row ${sinStock ? "agotado" : ""}">
                        <div>
                            <div class="prod-name">${esc(p.nombre)} <span class="prod-code">(${esc(p.codigo)})</span></div>
                            <div class="prod-code">
                                <strong>${money(p.precio)}</strong> · ${p.stock} disponibles · ${esc(p.ubicacion)}
                                ${qtyInCart > 0 ? ` · <strong style="color:var(--primary);">En carrito: ${qtyInCart}</strong>` : ""}
                            </div>
                        </div>
                        <button type="button" class="btn ${sinStock ? "btn-secondary" : "btn-outline-primary"} btn-add-pos"
                                data-id="${p.id}" ${sinStock || alTope ? "disabled" : ""}>
                            ${sinStock ? "Agotado" : (alTope ? "Máx. stock" : "+ Agregar")}
                        </button>
                    </div>
                `;
            }).join("");

            container.querySelectorAll(".btn-add-pos").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const prod = allProducts.find((p) => String(p.id) === btn.dataset.id);
                    if (prod) addToCart(prod);
                });
            });
        }

        function renderCart() {
            const panel = document.getElementById("pos-cart-panel");
            const total = state.cart.reduce((acc, item) => acc + (Number(item.producto.precio) * item.cantidad), 0);
            const totalUnidades = state.cart.reduce((acc, item) => acc + item.cantidad, 0);

            const recibidoNum = state.montoRecibido !== "" ? parseFloat(state.montoRecibido) : total;
            const vuelto = Math.max(0, recibidoNum - total);
            const efectivoInsuficiente = state.medioPago === "EFECTIVO" && state.montoRecibido !== "" && (Number.isNaN(recibidoNum) || recibidoNum < total);
            const yapeFaltaConfirmar = state.medioPago === "YAPE" && !state.yapeConfirmado;

            const cartRows = state.cart.length
                ? state.cart.map((item) => {
                    const sub = Number(item.producto.precio) * item.cantidad;
                    return `
                        <tr>
                            <td>
                                <div class="prod-name">${esc(item.producto.nombre)}</div>
                                <div class="prod-code">${money(item.producto.precio)} c/u · Stock: ${item.producto.stock}</div>
                            </td>
                            <td>
                                <div class="qty-stepper">
                                    <button type="button" class="qty-btn btn-qty-minus" data-id="${item.producto.id}" aria-label="Disminuir cantidad">−</button>
                                    <input type="number" class="qty-input input-qty" data-id="${item.producto.id}" min="1" value="${item.cantidad}" aria-label="Cantidad de ${esc(item.producto.nombre)}">
                                    <button type="button" class="qty-btn btn-qty-plus" data-id="${item.producto.id}" ${item.cantidad >= item.producto.stock ? "disabled" : ""} aria-label="Aumentar cantidad">+</button>
                                </div>
                            </td>
                            <td><strong>${money(sub)}</strong></td>
                            <td>
                                <button type="button" class="btn btn-outline-danger btn-remove-item" data-id="${item.producto.id}" aria-label="Quitar ${esc(item.producto.nombre)}">✕</button>
                            </td>
                        </tr>
                    `;
                }).join("")
                : `<tr><td colspan="4" style="text-align:center;color:var(--text-secondary);padding:24px;">El carrito está vacío. Selecciona productos de la izquierda para iniciar la venta.</td></tr>`;

            panel.innerHTML = `
                <div class="card-header">
                    <div>
                        <h2 class="card-title">2. Productos de la venta</h2>
                        <p class="card-subtitle">${state.cart.length} productos · ${totalUnidades} unidades</p>
                    </div>
                    ${state.cart.length ? `<button type="button" class="link-btn" id="btn-clear-cart">Vaciar carrito</button>` : ""}
                </div>

                ${state.cartAlert ? `<div class="alert-box alert-danger" role="alert">⚠️ ${esc(state.cartAlert)}</div>` : ""}

                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Producto</th>
                                <th>Cantidad</th>
                                <th>Subtotal</th>
                                <th></th>
                            </tr>
                        </thead>
                        <tbody>${cartRows}</tbody>
                    </table>
                </div>

                <div class="pos-total-row">
                    <span style="font-size:1.15rem;font-weight:700;">Total a cobrar</span>
                    <span class="pos-total-amount">${money(total)}</span>
                </div>

                <div class="form-group">
                    <span class="form-label">Medio de pago</span>
                    <div class="payment-methods" role="radiogroup" aria-label="Medio de pago">
                        <button type="button" class="pay-card ${state.medioPago === "EFECTIVO" ? "active" : ""}" data-pay="EFECTIVO" aria-checked="${state.medioPago === "EFECTIVO"}">
                            💵 Efectivo
                        </button>
                        <button type="button" class="pay-card ${state.medioPago === "YAPE" ? "active" : ""}" data-pay="YAPE" aria-checked="${state.medioPago === "YAPE"}">
                            📱 Yape
                        </button>
                    </div>
                </div>

                ${state.medioPago === "EFECTIVO" ? `
                    <div class="pay-panel">
                        <label class="form-label" for="pos-monto-recibido">Calculadora de vuelto (Efectivo)</label>
                        <div class="input-with-prefix">
                            <span class="input-prefix">S/</span>
                            <input type="number" id="pos-monto-recibido" class="input" step="0.10" min="0"
                                   value="${esc(state.montoRecibido)}" placeholder="${total.toFixed(2)} (Monto exacto)">
                        </div>
                        <div class="quick-cash-btns">
                            <button type="button" class="quick-cash-btn" data-cash="exacto">Exacto</button>
                            <button type="button" class="quick-cash-btn" data-cash="10">S/ 10</button>
                            <button type="button" class="quick-cash-btn" data-cash="20">S/ 20</button>
                            <button type="button" class="quick-cash-btn" data-cash="50">S/ 50</button>
                            <button type="button" class="quick-cash-btn" data-cash="100">S/ 100</button>
                        </div>
                        ${efectivoInsuficiente
                            ? `<div class="alert-box alert-danger" style="margin-bottom:0;">El monto recibido es menor al total (${money(total)}).</div>`
                            : `<div class="change-result"><span>Vuelto a entregar:</span><span>${money(state.cart.length ? vuelto : 0)}</span></div>`
                        }
                    </div>
                ` : `
                    <div class="pay-panel">
                        <div class="yape-qr-box">
                            <div class="qr-svg-wrap" aria-label="Código QR de Yape Librería Mariale">
                                <svg viewBox="0 0 100 100" width="100%" height="100%" role="img" aria-label="QR Yape">
                                    <rect width="100" height="100" fill="#ffffff"/>
                                    <rect x="6" y="6" width="26" height="26" fill="none" stroke="#5B21B6" stroke-width="6"/>
                                    <rect x="14" y="14" width="10" height="10" fill="#5B21B6"/>
                                    <rect x="68" y="6" width="26" height="26" fill="none" stroke="#5B21B6" stroke-width="6"/>
                                    <rect x="76" y="14" width="10" height="10" fill="#5B21B6"/>
                                    <rect x="6" y="68" width="26" height="26" fill="none" stroke="#5B21B6" stroke-width="6"/>
                                    <rect x="14" y="76" width="10" height="10" fill="#5B21B6"/>
                                    <rect x="40" y="10" width="8" height="8" fill="#102027"/>
                                    <rect x="52" y="10" width="8" height="16" fill="#102027"/>
                                    <rect x="40" y="26" width="14" height="8" fill="#102027"/>
                                    <rect x="10" y="42" width="16" height="8" fill="#102027"/>
                                    <rect x="34" y="42" width="18" height="18" fill="#5B21B6"/>
                                    <rect x="58" y="42" width="10" height="10" fill="#102027"/>
                                    <rect x="74" y="42" width="18" height="8" fill="#102027"/>
                                    <rect x="58" y="58" width="14" height="14" fill="#102027"/>
                                    <rect x="78" y="58" width="14" height="14" fill="#102027"/>
                                    <rect x="42" y="70" width="10" height="22" fill="#102027"/>
                                    <rect x="58" y="78" width="16" height="14" fill="#102027"/>
                                    <rect x="80" y="78" width="12" height="14" fill="#5B21B6"/>
                                </svg>
                            </div>
                            <div style="flex:1;">
                                <div style="font-weight:800;color:var(--yape-text);">Yape – Librería Mariale</div>
                                <div style="font-size:0.9rem;color:var(--text-secondary);">Muestra el QR al cliente por <strong>${money(total)}</strong> y verifica el comprobante en tu celular.</div>
                                <label class="yape-check-label">
                                    <input type="checkbox" id="chk-yape-ok" ${state.yapeConfirmado ? "checked" : ""}>
                                    <span>Confirmé la recepción del pago por Yape</span>
                                </label>
                            </div>
                        </div>
                    </div>
                `}

                <button type="button" id="btn-confirm-sale" class="btn btn-primary btn-lg btn-block"
                        ${!state.cart.length || efectivoInsuficiente || yapeFaltaConfirmar ? "disabled" : ""}>
                    ✓ 3. Confirmar venta (${money(total)})
                </button>
                <div class="form-hint" style="text-align:center;">
                    Solo puedes vender las unidades disponibles en inventario. El stock se descontará automáticamente.
                </div>
            `;

            const clearBtn = document.getElementById("btn-clear-cart");
            if (clearBtn) {
                clearBtn.addEventListener("click", () => {
                    state.cart = [];
                    state.cartAlert = "";
                    state.montoRecibido = "";
                    state.yapeConfirmado = false;
                    renderCatalog();
                    renderCart();
                });
            }

            panel.querySelectorAll(".btn-qty-minus").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const id = Number(btn.dataset.id);
                    const item = getCartItem(id);
                    if (item) setCartQty(id, item.cantidad - 1);
                });
            });

            panel.querySelectorAll(".btn-qty-plus").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const id = Number(btn.dataset.id);
                    const item = getCartItem(id);
                    if (item) setCartQty(id, item.cantidad + 1);
                });
            });

            panel.querySelectorAll(".input-qty").forEach((inp) => {
                inp.addEventListener("input", () => {
                    const id = Number(inp.dataset.id);
                    const val = parseInt(inp.value, 10);
                    const item = getCartItem(id);
                    if (item && !Number.isNaN(val) && val > item.producto.stock) {
                        setCartQty(id, val);
                    }
                });
                inp.addEventListener("change", () => {
                    const id = Number(inp.dataset.id);
                    setCartQty(id, parseInt(inp.value, 10));
                });
            });

            panel.querySelectorAll(".btn-remove-item").forEach((btn) => {
                btn.addEventListener("click", () => {
                    setCartQty(Number(btn.dataset.id), 0);
                });
            });

            panel.querySelectorAll(".pay-card").forEach((btn) => {
                btn.addEventListener("click", () => {
                    state.medioPago = btn.dataset.pay;
                    state.montoRecibido = "";
                    state.yapeConfirmado = false;
                    renderCart();
                });
            });

            const cashInput = document.getElementById("pos-monto-recibido");
            if (cashInput) {
                cashInput.addEventListener("input", () => {
                    state.montoRecibido = cashInput.value;
                    // Actualizar vuelto y estado de botón sin perder foco
                    const curRec = state.montoRecibido !== "" ? parseFloat(state.montoRecibido) : total;
                    const insuf = state.montoRecibido !== "" && (Number.isNaN(curRec) || curRec < total);
                    const btnConfirm = document.getElementById("btn-confirm-sale");
                    btnConfirm.disabled = !state.cart.length || insuf;
                    const changeBox = panel.querySelector(".change-result");
                    if (!insuf && changeBox) {
                        changeBox.innerHTML = `<span>Vuelto a entregar:</span><span>${money(Math.max(0, curRec - total))}</span>`;
                    } else if (insuf) {
                        renderCart();
                        const ref = document.getElementById("pos-monto-recibido");
                        if (ref) {
                            ref.focus();
                            ref.selectionStart = ref.selectionEnd = ref.value.length;
                        }
                    }
                });
            }

            panel.querySelectorAll(".quick-cash-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    state.montoRecibido = btn.dataset.cash === "exacto" ? total.toFixed(2) : btn.dataset.cash;
                    renderCart();
                });
            });

            const yapeChk = document.getElementById("chk-yape-ok");
            if (yapeChk) {
                yapeChk.addEventListener("change", () => {
                    state.yapeConfirmado = yapeChk.checked;
                    document.getElementById("btn-confirm-sale").disabled = !state.cart.length || !state.yapeConfirmado;
                });
            }

            document.getElementById("btn-confirm-sale").addEventListener("click", async () => {
                const payload = {
                    items: state.cart.map((i) => ({ productoId: i.producto.id, cantidad: i.cantidad })),
                    medioPago: state.medioPago,
                    montoRecibido: state.medioPago === "EFECTIVO" && state.montoRecibido !== ""
                        ? parseFloat(state.montoRecibido)
                        : null
                };
                try {
                    const venta = await api("/api/ventas", {
                        method: "POST",
                        body: JSON.stringify(payload)
                    });
                    state.ultimaVenta = venta;
                    state.cart = [];
                    state.cartAlert = "";
                    state.montoRecibido = "";
                    state.yapeConfirmado = false;
                    showToast(`Venta ${venta.numeroVenta} registrada. Inventario actualizado.`, "success");
                    navigate("#confirmacion-venta");
                } catch (err) {
                    state.cartAlert = err.message;
                    showToast(err.message, "error");
                    renderCart();
                }
            });
        }

        document.getElementById("pos-search").addEventListener("input", (e) => {
            state.posQuery = e.target.value;
            renderCatalog();
        });

        renderCatalog();
        renderCart();
    }

    // ---------- Vista 7: Confirmación de Venta (RF03, RF04) ----------
    function renderConfirmacionVenta() {
        updateChrome("confirmacion-venta");
        const main = document.getElementById("app-main");
        const v = state.ultimaVenta;

        if (!v) {
            navigate("#registrar-venta");
            return;
        }

        const dt = formatDateTime(v.fechaHora);
        const detallesHtml = v.detalles.map((d) => `
            <div class="summary-row">
                <span>${esc(d.nombreProducto)} × ${d.cantidad}</span>
                <strong>${money(d.subtotal)}</strong>
            </div>
        `).join("");

        main.innerHTML = `
            <div class="card confirm-card">
                <div class="confirm-icon" aria-hidden="true">✓</div>
                <div class="prod-code" style="text-transform:uppercase;letter-spacing:0.06em;">Confirmación de venta</div>
                <h1 class="page-title" style="margin-top:4px;">Venta registrada</h1>
                <p class="page-subtitle">La transacción se completó correctamente.</p>

                <div class="summary-rows">
                    <div class="summary-row"><span>Número de venta</span><strong>${esc(v.numeroVenta)}</strong></div>
                    <div class="summary-row"><span>Fecha</span><strong>${dt.fecha}</strong></div>
                    <div class="summary-row"><span>Hora</span><strong>${dt.hora}</strong></div>
                    <div class="summary-row"><span>Atendido por</span><strong>${esc(v.vendedor)}</strong></div>
                    <div class="summary-row"><span>Medio de pago</span>${badgePago(v.medioPago)}</div>
                    ${v.medioPago === "EFECTIVO" && v.montoRecibido !== null ? `
                        <div class="summary-row"><span>Monto recibido</span><strong>${money(v.montoRecibido)}</strong></div>
                        <div class="summary-row"><span>Vuelto entregado</span><strong>${money(v.vuelto)}</strong></div>
                    ` : ""}
                    <div class="summary-row" style="font-size:1.2rem;padding-top:12px;">
                        <strong>Total</strong>
                        <strong style="color:var(--primary);">${money(v.total)}</strong>
                    </div>
                </div>

                <div class="summary-rows">
                    <div style="font-weight:700;margin-bottom:8px;">Artículos descontados del stock:</div>
                    ${detallesHtml}
                </div>

                <div class="alert-box alert-success">
                    ✓ El inventario se ha actualizado automáticamente.
                </div>

                <div class="header-actions" style="justify-content:center;margin-top:16px;">
                    <a href="#registrar-venta" class="btn btn-primary btn-lg">+ Nueva venta</a>
                    <a href="#inicio" class="btn btn-secondary btn-lg">Volver al inicio</a>
                </div>
            </div>
        `;
    }

    // ---------- Vista 8: Consulta Visual de Inventario (RF06) ----------
    async function renderInventario() {
        updateChrome("inventario");
        const main = document.getElementById("app-main");
        const owner = esPropietaria();

        let allProducts = [];
        try {
            allProducts = await api("/api/productos");
        } catch (err) {
            main.innerHTML = `<div class="alert-box alert-danger">${esc(err.message)}</div>`;
            return;
        }

        const categorias = Array.from(new Set(allProducts.map((p) => p.categoria))).sort();
        const bajoCount = allProducts.filter((p) => p.estadoStock === "BAJO_STOCK").length;
        const agotadoCount = allProducts.filter((p) => p.estadoStock === "AGOTADO").length;

        main.innerHTML = `
            <div class="page-header">
                <div>
                    <h1 class="page-title">Inventario</h1>
                    <p class="page-subtitle">Consulta visual del stock disponible y ubicación en estantes.</p>
                </div>
                <div class="header-actions">
                    ${owner
                        ? `<a href="#productos-por-reponer" class="btn btn-primary">⚠️ Ver productos por reponer (${bajoCount + agotadoCount})</a>`
                        : `<span class="badge-readonly">🔒 Solo lectura</span>`
                    }
                </div>
            </div>

            <div class="kpi-grid">
                <div class="kpi-card">
                    <div class="kpi-top"><span class="kpi-label">Total de productos</span><span class="kpi-icon">📦</span></div>
                    <div class="kpi-value">${allProducts.length}</div>
                    <div class="kpi-note">Productos activos en inventario</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-top"><span class="kpi-label">Stock bajo (1–4)</span><span class="kpi-icon warn">⚠️</span></div>
                    <div class="kpi-value warn">${bajoCount}</div>
                    <div class="kpi-note">Con 4 unidades o menos</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-top"><span class="kpi-label">Agotados</span><span class="kpi-icon danger">✕</span></div>
                    <div class="kpi-value danger">${agotadoCount}</div>
                    <div class="kpi-note">Sin unidades disponibles</div>
                </div>
            </div>

            <div class="card">
                <div class="filter-bar">
                    <div class="search-box">
                        <span class="search-icon" aria-hidden="true">🔍</span>
                        <input type="search" id="inv-search" class="input" data-f2-search="true"
                               placeholder="Buscar producto o código (F2)..." value="${esc(state.invQuery)}">
                        <span class="kbd-badge">F2</span>
                    </div>
                    <select id="inv-cat" class="select filter-select" aria-label="Filtrar por categoría">
                        <option value="">Todas las categorías</option>
                        ${categorias.map((c) => `<option value="${esc(c)}" ${state.invCategoria === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
                    </select>
                    <select id="inv-estado" class="select filter-select" aria-label="Filtrar por estado">
                        <option value="">Todos los estados</option>
                        <option value="DISPONIBLE" ${state.invEstado === "DISPONIBLE" ? "selected" : ""}>Disponible</option>
                        <option value="BAJO_STOCK" ${state.invEstado === "BAJO_STOCK" ? "selected" : ""}>Bajo stock</option>
                        <option value="AGOTADO" ${state.invEstado === "AGOTADO" ? "selected" : ""}>Agotado</option>
                    </select>
                </div>

                <div id="inv-table-area"></div>
            </div>
        `;

        function drawTable() {
            const q = state.invQuery.trim().toLowerCase();
            const filtered = allProducts.filter((p) => {
                const matchQ = !q || p.nombre.toLowerCase().includes(q) || p.codigo.toLowerCase().includes(q);
                const matchCat = !state.invCategoria || p.categoria === state.invCategoria;
                const matchEst = !state.invEstado || p.estadoStock === state.invEstado;
                return matchQ && matchCat && matchEst;
            });

            const rows = filtered.length
                ? filtered.map((p) => `
                    <tr>
                        <td>
                            <div class="prod-name">${esc(p.nombre)}</div>
                            <div class="prod-code">${esc(p.codigo)}</div>
                        </td>
                        <td>${esc(p.categoria)}</td>
                        <td><strong>${esc(p.ubicacion)}</strong></td>
                        <td>${money(p.precio)}</td>
                        <td><strong>${p.stock}</strong></td>
                        <td>${p.stockMinimo}</td>
                        <td>${badgeEstado(p.estadoStock)}</td>
                        ${owner ? `
                            <td>
                                <div class="table-actions">
                                    <a href="#detalle-producto?id=${p.id}" class="btn btn-secondary">Ver</a>
                                    <button type="button" class="btn btn-outline-primary btn-reponer-inv" data-id="${p.id}">Reponer</button>
                                </div>
                            </td>
                        ` : ""}
                    </tr>
                `).join("")
                : `<tr><td colspan="${owner ? 8 : 7}">No se encontraron productos con los filtros seleccionados.</td></tr>`;

            document.getElementById("inv-table-area").innerHTML = `
                <div class="table-wrap">
                    <table>
                        <thead>
                            <tr>
                                <th>Producto</th>
                                <th>Categoría</th>
                                <th>Ubicación</th>
                                <th>Precio</th>
                                <th>Stock actual</th>
                                <th>Stock mínimo</th>
                                <th>Estado</th>
                                ${owner ? "<th>Acciones</th>" : ""}
                            </tr>
                        </thead>
                        <tbody>${rows}</tbody>
                    </table>
                </div>
                <div class="pagination">
                    <span>${filtered.length} productos mostrados</span>
                    <span style="color:var(--success-text);font-weight:700;">✓ Inventario sincronizado en tiempo real</span>
                </div>
            `;

            if (owner) {
                document.querySelectorAll(".btn-reponer-inv").forEach((btn) => {
                    btn.addEventListener("click", () => {
                        const prod = allProducts.find((p) => String(p.id) === btn.dataset.id);
                        if (prod) openReponerModal(prod, () => renderInventario());
                    });
                });
            }
        }

        document.getElementById("inv-search").addEventListener("input", (e) => {
            state.invQuery = e.target.value;
            drawTable();
        });
        document.getElementById("inv-cat").addEventListener("change", (e) => {
            state.invCategoria = e.target.value;
            drawTable();
        });
        document.getElementById("inv-estado").addEventListener("change", (e) => {
            state.invEstado = e.target.value;
            drawTable();
        });

        drawTable();
    }

    // ---------- Vista 9: Productos por Reponer (RF07 + 3 Proveedores Fijos) ----------
    async function renderProductosPorReponer() {
        updateChrome("productos-por-reponer");
        const main = document.getElementById("app-main");
        main.innerHTML = `<div class="card">Cargando productos críticos...</div>`;

        try {
            await loadProveedores();
            const criticos = await api("/api/productos/por-reponer");
            const provByName = Object.fromEntries(state.proveedores.map((pr) => [pr.nombre, pr]));

            // Agrupar por proveedor para facilitar el pedido telefónico (entrevista Librería Mariale)
            const grupos = {};
            for (const p of criticos) {
                if (!grupos[p.proveedor]) grupos[p.proveedor] = [];
                grupos[p.proveedor].push(p);
            }

            const gruposHtml = Object.keys(grupos).length
                ? Object.entries(grupos).map(([provNombre, items]) => {
                    const info = provByName[provNombre];
                    return `
                        <div class="card">
                            <div class="card-header">
                                <div>
                                    <h2 class="card-title">🚚 ${esc(provNombre)}</h2>
                                    <p class="card-subtitle">
                                        ${info ? `Teléfono: <strong>${esc(info.telefono)}</strong> · ${esc(info.especialidad)}` : "Proveedor registrado"}
                                        · ${items.length} producto(s) por pedir
                                    </p>
                                </div>
                            </div>
                            <div class="table-wrap">
                                <table>
                                    <thead>
                                        <tr>
                                            <th>Producto</th>
                                            <th>Ubicación</th>
                                            <th>Stock actual</th>
                                            <th>Costo unit.</th>
                                            <th>Estado</th>
                                            <th>Acción</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        ${items.map((p) => `
                                            <tr>
                                                <td><strong>${esc(p.nombre)}</strong> <span class="prod-code">(${esc(p.codigo)})</span></td>
                                                <td>${esc(p.ubicacion)}</td>
                                                <td><strong>${p.stock}</strong> / mín. ${p.stockMinimo}</td>
                                                <td>${money(p.costoUnitario)}</td>
                                                <td>${badgeEstado(p.estadoStock)}</td>
                                                <td>
                                                    <button type="button" class="btn btn-primary btn-rep-crit" data-id="${p.id}">+ Reponer stock</button>
                                                </td>
                                            </tr>
                                        `).join("")}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    `;
                }).join("")
                : `<div class="alert-box alert-success">✓ Excelente: todos tus productos están por encima del umbral mínimo de 4 unidades.</div>`;

            main.innerHTML = `
                <div style="margin-bottom:12px;">
                    <a href="#inventario" class="btn btn-secondary">← Volver a inventario</a>
                </div>
                <div class="page-header">
                    <div>
                        <h1 class="page-title">Productos por reponer</h1>
                        <p class="page-subtitle">Agrupados por proveedor para agilizar tus pedidos telefónicos sin conteos manuales.</p>
                    </div>
                    <span class="badge badge-bajo">${criticos.length} productos críticos</span>
                </div>
                ${gruposHtml}
            `;

            main.querySelectorAll(".btn-rep-crit").forEach((btn) => {
                btn.addEventListener("click", () => {
                    const prod = criticos.find((p) => String(p.id) === btn.dataset.id);
                    if (prod) openReponerModal(prod, () => renderProductosPorReponer());
                });
            });
        } catch (err) {
            main.innerHTML = `<div class="alert-box alert-danger">${esc(err.message)}</div>`;
        }
    }

    // ---------- Vista 10: Reportes (RF08 - Solo Propietaria) ----------
    async function renderReportes() {
        updateChrome("reportes");
        const main = document.getElementById("app-main");
        main.innerHTML = `<div class="card">Generando reporte de ventas...</div>`;

        try {
            const r = await api(`/api/reportes?periodo=${encodeURIComponent(state.reportePeriodo)}`);
            const totalNum = Number(r.ventasPeriodo || 0);
            const efecNum = Number(r.totalEfectivo || 0);
            const yapeNum = Number(r.totalYape || 0);
            const efecPct = totalNum > 0 ? Math.round((efecNum / totalNum) * 100) : 50;
            const yapePct = totalNum > 0 ? (100 - efecPct) : 50;

            const ventasRows = r.ventas.length
                ? r.ventas.map((v) => {
                    const dt = formatDateTime(v.fechaHora);
                    return `
                        <tr>
                            <td><strong>${esc(v.numeroVenta)}</strong><div class="prod-code">${dt.fecha} · ${dt.hora}</div></td>
                            <td>${esc(v.resumenProductos)}<div class="prod-code">${v.totalUnidades} unidades · ${esc(v.vendedor)}</div></td>
                            <td><strong>${money(v.total)}</strong></td>
                            <td>${badgePago(v.medioPago)}</td>
                        </tr>
                    `;
                }).join("")
                : `<tr><td colspan="4">No hay ventas registradas en este periodo.</td></tr>`;

            main.innerHTML = `
                <div class="page-header">
                    <div>
                        <h1 class="page-title">Reportes</h1>
                        <p class="page-subtitle">Resumen de ventas, cuadre de caja (Efectivo vs. Yape) y estado del inventario.</p>
                    </div>
                    <div class="header-actions">
                        <div class="tabs-pill" role="tablist" aria-label="Periodo del reporte">
                            <button type="button" class="tab-btn ${state.reportePeriodo === "hoy" ? "active" : ""}" data-periodo="hoy">Hoy</button>
                            <button type="button" class="tab-btn ${state.reportePeriodo === "semana" ? "active" : ""}" data-periodo="semana">Esta semana</button>
                            <button type="button" class="tab-btn ${state.reportePeriodo === "mes" ? "active" : ""}" data-periodo="mes">Este mes</button>
                        </div>
                        <a href="/api/reportes/exportar?periodo=${encodeURIComponent(state.reportePeriodo)}" class="btn btn-secondary">⬇ Descargar CSV</a>
                    </div>
                </div>

                <div class="kpi-grid">
                    <div class="kpi-card">
                        <div class="kpi-top"><span class="kpi-label">Ventas del periodo</span><span class="kpi-icon primary">💰</span></div>
                        <div class="kpi-value primary">${money(r.ventasPeriodo)}</div>
                        <div class="kpi-note">${formatDateShort(r.fechaInicio)} al ${formatDateShort(r.fechaFin)}</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-top"><span class="kpi-label">Costos de compra</span><span class="kpi-icon">🧾</span></div>
                        <div class="kpi-value">${money(r.costosCompra)}</div>
                        <div class="kpi-note">Costo real de productos vendidos</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-top"><span class="kpi-label">Balance financiero</span><span class="kpi-icon success">📈</span></div>
                        <div class="kpi-value success">${money(r.balanceFinanciero)}</div>
                        <div class="kpi-note">Ganancia bruta del periodo</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-top"><span class="kpi-label">Número de ventas</span><span class="kpi-icon">🛒</span></div>
                        <div class="kpi-value">${r.numeroVentas}</div>
                        <div class="kpi-note">Top: ${esc(r.productoMasVendido)} (${r.unidadesMasVendido} u.)</div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <div>
                            <h2 class="card-title">Cuadre de caja por medio de pago (Efectivo vs. Yape)</h2>
                            <p class="card-subtitle">Verificación directa de ingresos sin sumas manuales en cuaderno.</p>
                        </div>
                    </div>
                    <div class="split-bar-track" aria-label="Distribución Efectivo ${efecPct}% y Yape ${yapePct}%">
                        <div class="split-bar-efectivo" style="width:${efecPct}%"></div>
                        <div class="split-bar-yape" style="width:${yapePct}%"></div>
                    </div>
                    <div class="split-legend">
                        <div class="detail-item">
                            <div class="detail-label">💵 Efectivo (${efecPct}%)</div>
                            <div class="detail-val">${money(r.totalEfectivo)} · <span style="font-weight:600;color:var(--text-secondary);">${r.cantidadEfectivo} ventas</span></div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">📱 Yape (${yapePct}%)</div>
                            <div class="detail-val" style="color:var(--yape-text);">${money(r.totalYape)} · <span style="font-weight:600;color:var(--text-secondary);">${r.cantidadYape} ventas</span></div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <h2 class="card-title">Detalle de ventas (${r.numeroVentas})</h2>
                        <div class="header-actions">
                            <a href="#reporte-semanal" class="btn btn-primary">📊 Ver reporte semanal</a>
                            <a href="#inventario" class="btn btn-secondary">Ver inventario</a>
                        </div>
                    </div>
                    <div class="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>Venta / Fecha</th>
                                    <th>Productos</th>
                                    <th>Total</th>
                                    <th>Medio de pago</th>
                                </tr>
                            </thead>
                            <tbody>${ventasRows}</tbody>
                        </table>
                    </div>
                </div>

                <div class="card">
                    <h2 class="card-title" style="margin-bottom:14px;">Resumen de inventario</h2>
                    <div class="kpi-grid" style="margin-bottom:0;">
                        <div class="detail-item">
                            <div class="detail-label">Total de productos</div>
                            <div class="detail-val">${r.totalProductos}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Productos con stock bajo</div>
                            <div class="detail-val" style="color:var(--warning-text);">${r.productosBajoStock}</div>
                        </div>
                        <div class="detail-item">
                            <div class="detail-label">Productos agotados</div>
                            <div class="detail-val" style="color:var(--danger-text);">${r.productosAgotados}</div>
                        </div>
                    </div>
                </div>
            `;

            main.querySelectorAll(".tab-btn").forEach((btn) => {
                btn.addEventListener("click", () => {
                    state.reportePeriodo = btn.dataset.periodo;
                    renderReportes();
                });
            });
        } catch (err) {
            main.innerHTML = `<div class="alert-box alert-danger">${esc(err.message)}</div>`;
        }
    }

    // ---------- Vista 11: Reporte Semanal con Gráfico de Barras (RF08) ----------
    async function renderReporteSemanal() {
        updateChrome("reporte-semanal");
        const main = document.getElementById("app-main");
        main.innerHTML = `<div class="card">Cargando reporte semanal...</div>`;

        try {
            const s = await api("/api/reportes/semanal");
            const maxVal = Math.max(1, ...s.ventasPorDia.map((d) => Number(d.totalVendido || 0)));

            const barsHtml = s.ventasPorDia.map((d) => {
                const val = Number(d.totalVendido || 0);
                const heightPx = Math.max(8, Math.round((val / maxVal) * 150));
                return `
                    <div class="bar-col">
                        <span class="bar-value">${val > 0 ? money(val) : "S/ 0"}</span>
                        <div class="bar-fill" style="height:${heightPx}px;" title="${esc(d.diaNombre)}: ${money(val)}"></div>
                        <span class="bar-label">${esc(d.diaNombre.slice(0, 3))}</span>
                    </div>
                `;
            }).join("");

            const rowsHtml = s.ventasPorDia.map((d) => `
                <tr>
                    <td><strong>${esc(d.diaNombre)}</strong><div class="prod-code">${formatDateShort(d.fecha)}</div></td>
                    <td>${d.numeroVentas}</td>
                    <td><strong>${money(d.totalVendido)}</strong></td>
                </tr>
            `).join("");

            main.innerHTML = `
                <div style="margin-bottom:12px;">
                    <a href="#reportes" class="btn btn-secondary">← Volver a reportes</a>
                </div>

                <div class="page-header">
                    <div>
                        <h1 class="page-title">Reporte semanal</h1>
                        <p class="page-subtitle">Lunes a Domingo (${formatDateShort(s.fechaInicio)} – ${formatDateShort(s.fechaFin)})</p>
                    </div>
                    <a href="/api/reportes/exportar?periodo=semana" class="btn btn-secondary">⬇ Descargar CSV semanal</a>
                </div>

                <div class="kpi-grid">
                    <div class="kpi-card">
                        <div class="kpi-top"><span class="kpi-label">Total vendido</span><span class="kpi-icon primary">💰</span></div>
                        <div class="kpi-value primary">${money(s.totalVendido)}</div>
                        <div class="kpi-note">Ingresos de la semana</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-top"><span class="kpi-label">Número de ventas</span><span class="kpi-icon">🛒</span></div>
                        <div class="kpi-value">${s.numeroVentas}</div>
                        <div class="kpi-note">Transacciones registradas</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-top"><span class="kpi-label">Producto más vendido</span><span class="kpi-icon success">⭐</span></div>
                        <div class="kpi-value" style="font-size:1.35rem;">${esc(s.productoMasVendido)}</div>
                        <div class="kpi-note">Por cantidad de unidades</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-top"><span class="kpi-label">Promedio diario</span><span class="kpi-icon">📊</span></div>
                        <div class="kpi-value">${money(s.promedioDiario)}</div>
                        <div class="kpi-note">Efectivo: ${money(s.totalEfectivo)} · Yape: ${money(s.totalYape)}</div>
                    </div>
                </div>

                <div class="card">
                    <h2 class="card-title">Ventas por día (gráfico semanal)</h2>
                    <p class="card-subtitle">Compara tus ingresos a lo largo de la semana actual.</p>
                    <div class="bar-chart" role="img" aria-label="Gráfico de barras de ventas semanales de lunes a domingo">
                        ${barsHtml}
                    </div>
                    <div class="table-wrap">
                        <table>
                            <thead>
                                <tr>
                                    <th>Día</th>
                                    <th>Número de ventas</th>
                                    <th>Total vendido</th>
                                </tr>
                            </thead>
                            <tbody>${rowsHtml}</tbody>
                        </table>
                    </div>
                </div>
            `;
        } catch (err) {
            main.innerHTML = `<div class="alert-box alert-danger">${esc(err.message)}</div>`;
        }
    }

    // ---------- Enrutador y Bootstrap ----------
    async function loadProveedores() {
        try {
            state.proveedores = await api("/api/proveedores");
        } catch (_) {
            state.proveedores = [];
        }
    }

    async function renderCurrentRoute() {
        const { route, params } = parseHash();

        if (!state.user) {
            if (route !== "inicio-sesion") {
                window.history.replaceState(null, "", "#inicio-sesion");
            }
            renderLogin();
            return;
        }

        if (route === "inicio-sesion") {
            window.history.replaceState(null, "", "#inicio");
            await renderDashboard();
            return;
        }

        // Guardia estricta de rutas por rol (RF09) + limpieza real de la URL hash
        if (!esPropietaria() && RUTAS_SOLO_PROPIETARIA.has(route)) {
            window.history.replaceState(null, "", "#inicio");
            if (!state._lastDeniedAt || (Date.now() - state._lastDeniedAt) > 1000) {
                state._lastDeniedAt = Date.now();
                showToast("Acceso restringido: esa sección es exclusiva de la propietaria.", "warning");
            }
            await renderDashboard();
            return;
        }

        switch (route) {
            case "inicio":
                await renderDashboard();
                break;
            case "productos":
                await renderProductos();
                break;
            case "nuevo-producto":
                await renderProductoForm(null);
                break;
            case "editar-producto":
                await renderProductoForm(params.get("id"));
                break;
            case "detalle-producto":
                await renderDetalleProducto(params.get("id"));
                break;
            case "registrar-venta":
                await renderRegistrarVenta();
                break;
            case "confirmacion-venta":
                renderConfirmacionVenta();
                break;
            case "inventario":
                await renderInventario();
                break;
            case "productos-por-reponer":
                await renderProductosPorReponer();
                break;
            case "reportes":
                await renderReportes();
                break;
            case "reporte-semanal":
                await renderReporteSemanal();
                break;
            default:
                window.history.replaceState(null, "", "#inicio");
                await renderDashboard();
        }
    }

    async function init() {
        initAccessibility();

        document.getElementById("btn-logout").addEventListener("click", doLogout);
        document.getElementById("btn-footer-logout").addEventListener("click", doLogout);
        document.getElementById("modal-close").addEventListener("click", closeModal);
        document.getElementById("modal-backdrop").addEventListener("click", (e) => {
            if (e.target.id === "modal-backdrop") closeModal();
        });

        // Atajos globales de teclado (RF02: F2 enfoca buscador; Esc cierra modales)
        document.addEventListener("keydown", (e) => {
            if (e.key === "F2") {
                const search = document.querySelector("[data-f2-search='true']");
                if (search) {
                    e.preventDefault();
                    search.focus();
                    search.select();
                }
            } else if (e.key === "Escape") {
                closeModal();
            }
        });

        window.addEventListener("hashchange", renderCurrentRoute);

        try {
            state.user = await api("/api/auth/me");
            await loadProveedores();
        } catch (_) {
            state.user = null;
        }

        await renderCurrentRoute();
    }

    document.addEventListener("DOMContentLoaded", init);
})();
