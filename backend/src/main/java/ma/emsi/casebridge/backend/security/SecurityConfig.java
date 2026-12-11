package ma.emsi.casebridge.backend.security;

import com.nimbusds.jose.jwk.source.ImmutableSecret;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.oauth2.jose.jws.MacAlgorithm;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtEncoder;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.security.oauth2.jwt.NimbusJwtEncoder;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationConverter;
import org.springframework.security.oauth2.server.resource.authentication.JwtGrantedAuthoritiesConverter;
import org.springframework.security.web.SecurityFilterChain;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.util.Base64;

/**
 * Sécurité de l'API : authentification par jeton JWT (signé HS256) et matrice des droits (RBAC).
 * Chaque règle ci-dessous correspond à une ou plusieurs User Stories du cahier des charges.
 */
@Configuration
@EnableWebSecurity
public class SecurityConfig {

    /** Profils métier internes de la banque (sans l'Admin, séparation des tâches). */
    private static final String[] PROFILS_METIER = {
            "RESPONSABLE_SERVICE", "RESPONSABLE_RECOUVREMENT", "AGENT_RECOUVREMENT", "CONTROLEUR_FINANCIER"
    };

    /** Profils qui consultent les dossiers : les profils métier, plus l'avocat pour son cabinet. */
    private static final String[] LECTEURS_DOSSIERS = {
            "RESPONSABLE_SERVICE", "RESPONSABLE_RECOUVREMENT", "AGENT_RECOUVREMENT", "CONTROLEUR_FINANCIER", "AVOCAT"
    };

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                // API sans session ni cookie : le jeton JWT est envoyé à chaque requête, la protection CSRF est inutile
                .csrf(AbstractHttpConfigurer::disable)
                .sessionManagement(session -> session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.POST, "/api/auth/login").permitAll()
                        .requestMatchers("/error").permitAll()

                        // US-01 et US-16 : comptes utilisateurs (dont le rattachement avocat → cabinet)
                        .requestMatchers("/api/utilisateurs/**").hasRole("ADMIN")
                        // US-02 : journal d'audit
                        .requestMatchers("/api/audit/**").hasRole("ADMIN")
                        // Tableau de bord Responsable Service, puis celui de l'Administrateur
                        .requestMatchers("/api/dashboard/responsable").hasRole("RESPONSABLE_SERVICE")
                        .requestMatchers("/api/dashboard/**").hasRole("ADMIN")

                        // US-16 : cabinets d'avocats (consultés aussi par le Responsable Service pour le transfert)
                        .requestMatchers(HttpMethod.GET, "/api/cabinets/**").hasAnyRole("ADMIN", "RESPONSABLE_SERVICE")
                        .requestMatchers("/api/cabinets/**").hasRole("ADMIN")

                        // US-03 : clients (créés et modifiés par l'Agent)
                        .requestMatchers(HttpMethod.GET, "/api/clients/**").hasAnyRole(PROFILS_METIER)
                        .requestMatchers("/api/clients/**").hasRole("AGENT_RECOUVREMENT")

                        // US-15 : affectation d'un dossier à un agent
                        .requestMatchers("/api/agents").hasRole("RESPONSABLE_RECOUVREMENT")
                        .requestMatchers(HttpMethod.PUT, "/api/dossiers/*/agent").hasRole("RESPONSABLE_RECOUVREMENT")

                        // Clôture d'un dossier par le Responsable Service
                        .requestMatchers(HttpMethod.PUT, "/api/dossiers/*/cloture").hasRole("RESPONSABLE_SERVICE")

                        // Affectation de l'avocat connecté à un dossier de son cabinet
                        .requestMatchers(HttpMethod.PUT, "/api/dossiers/*/avocat").hasRole("AVOCAT")

                        // Actions de procédure ajoutées par l'avocat du cabinet concerné
                        .requestMatchers(HttpMethod.POST, "/api/dossiers/*/actions").hasRole("AVOCAT")

                        // US-08 : transfert d'un dossier au cabinet d'avocats
                        .requestMatchers(HttpMethod.POST, "/api/dossiers/*/transfert").hasRole("RESPONSABLE_SERVICE")

                        // Frais manuels ajoutés par l'Agent en charge ou l'Avocat du cabinet
                        .requestMatchers(HttpMethod.POST, "/api/dossiers/*/frais")
                        .hasAnyRole("AGENT_RECOUVREMENT", "AVOCAT")

                        // Notes internes créées par l'Agent de recouvrement
                        .requestMatchers(HttpMethod.POST, "/api/dossiers/*/notes").hasRole("AGENT_RECOUVREMENT")

                        // US-04 à US-07 : dossiers, garanties, relances et saisie des paiements
                        // (lecture selon le périmètre de chaque rôle, écriture par l'Agent en charge du dossier)
                        // ADMIN est volontairement absent de ces rôles et n'accède à aucune route dossier.
                        .requestMatchers(HttpMethod.GET, "/api/dossiers/**").hasAnyRole(LECTEURS_DOSSIERS)
                        .requestMatchers("/api/dossiers/**").hasRole("AGENT_RECOUVREMENT")

                        // US-12 : contrôle des paiements par le Contrôleur financier (principe des 4 yeux)
                        .requestMatchers(HttpMethod.PUT, "/api/paiements/*").hasRole("AGENT_RECOUVREMENT")
                        .requestMatchers("/api/paiements/**").hasRole("CONTROLEUR_FINANCIER")

                        .anyRequest().authenticated())
                .oauth2ResourceServer(oauth -> oauth.jwt(jwt -> jwt.jwtAuthenticationConverter(jwtAuthenticationConverter())));
        return http.build();
    }

    /** Hachage des mots de passe avec BCrypt. */
    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    /** Clé secrète partagée qui signe et vérifie les jetons (au moins 256 bits, encodée en Base64). */
    @Bean
    public SecretKey jwtSecretKey(@Value("${casebridge.jwt.secret}") String secretBase64) {
        byte[] octets = Base64.getDecoder().decode(secretBase64);
        if (octets.length < 32) {
            throw new IllegalStateException("casebridge.jwt.secret doit contenir au moins 256 bits");
        }
        return new SecretKeySpec(octets, "HmacSHA256");
    }

    @Bean
    public JwtEncoder jwtEncoder(SecretKey jwtSecretKey) {
        return new NimbusJwtEncoder(new ImmutableSecret<>(jwtSecretKey));
    }

    @Bean
    public JwtDecoder jwtDecoder(SecretKey jwtSecretKey) {
        return NimbusJwtDecoder.withSecretKey(jwtSecretKey).macAlgorithm(MacAlgorithm.HS256).build();
    }

    /** Le claim « role » du jeton devient l'autorité Spring Security « ROLE_xxx ». */
    private JwtAuthenticationConverter jwtAuthenticationConverter() {
        JwtGrantedAuthoritiesConverter roles = new JwtGrantedAuthoritiesConverter();
        roles.setAuthoritiesClaimName("role");
        roles.setAuthorityPrefix("ROLE_");
        JwtAuthenticationConverter converter = new JwtAuthenticationConverter();
        converter.setJwtGrantedAuthoritiesConverter(roles);
        return converter;
    }
}
