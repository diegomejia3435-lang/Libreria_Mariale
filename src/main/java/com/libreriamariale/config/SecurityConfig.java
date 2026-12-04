package com.libreriamariale.config;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.config.annotation.authentication.configuration.AuthenticationConfiguration;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;

import java.nio.charset.StandardCharsets;

@Configuration
@EnableWebSecurity
public class SecurityConfig {

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public AuthenticationManager authenticationManager(AuthenticationConfiguration configuration) throws Exception {
        return configuration.getAuthenticationManager();
    }

    @Bean
    public SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http,
                                                   SecurityContextRepository securityContextRepository) throws Exception {
        http
            .csrf(csrf -> csrf.disable())
            .securityContext(sc -> sc.securityContextRepository(securityContextRepository))
            .headers(headers -> headers.frameOptions(frame -> frame.sameOrigin()))
            .authorizeHttpRequests(auth -> auth
                // Recursos estáticos de la SPA y endpoints de autenticación
                .requestMatchers("/", "/index.html", "/css/**", "/js/**", "/favicon.ico", "/error").permitAll()
                .requestMatchers("/api/auth/**").permitAll()
                .requestMatchers("/h2-console/**").permitAll()

                // Rutas exclusivas de Propietaria (RF01 gestión catálogo, RF07 reposición, RF08 reportes)
                .requestMatchers("/api/reportes/**").hasRole("PROPIETARIA")
                .requestMatchers(HttpMethod.POST, "/api/productos/**").hasRole("PROPIETARIA")
                .requestMatchers(HttpMethod.PUT, "/api/productos/**").hasRole("PROPIETARIA")
                .requestMatchers(HttpMethod.DELETE, "/api/productos/**").hasRole("PROPIETARIA")
                .requestMatchers(HttpMethod.GET, "/api/productos/por-reponer").hasRole("PROPIETARIA")
                .requestMatchers(HttpMethod.GET, "/api/ventas/**").hasRole("PROPIETARIA")

                // Rutas compartidas por Propietaria y Empleado (RF02, RF03, RF04, RF05, RF06)
                .requestMatchers(HttpMethod.GET, "/api/productos/**").hasAnyRole("PROPIETARIA", "EMPLEADO")
                .requestMatchers(HttpMethod.GET, "/api/proveedores/**").hasAnyRole("PROPIETARIA", "EMPLEADO")
                .requestMatchers(HttpMethod.GET, "/api/dashboard").hasAnyRole("PROPIETARIA", "EMPLEADO")
                .requestMatchers(HttpMethod.POST, "/api/ventas").hasAnyRole("PROPIETARIA", "EMPLEADO")

                .anyRequest().authenticated()
            )
            .exceptionHandling(ex -> ex
                .authenticationEntryPoint((request, response, authException) -> {
                    response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                    response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.getWriter().write("{\"error\":\"Debes iniciar sesión para continuar.\"}");
                })
                .accessDeniedHandler((request, response, accessDeniedException) -> {
                    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.getWriter().write("{\"error\":\"Esta sección está reservada para la propietaria.\"}");
                })
            );

        return http.build();
    }
}
