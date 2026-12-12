package ma.emsi.casebridge.backend.service;

import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.LoginRequest;
import ma.emsi.casebridge.backend.dto.LoginResponse;
import ma.emsi.casebridge.backend.dto.UtilisateurResponse;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.exception.ForbiddenException;
import ma.emsi.casebridge.backend.exception.UnauthorizedException;
import ma.emsi.casebridge.backend.repository.UtilisateurRepository;
import ma.emsi.casebridge.backend.security.JwtService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Locale;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UtilisateurRepository utilisateurRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AuditService auditService;

    /**
     * Vérifie l'email et le mot de passe (comparés au hachage BCrypt), puis délivre un jeton JWT.
     * Le message d'erreur est le même que l'email soit inconnu ou le mot de passe faux.
     */
    @Transactional
    public LoginResponse connecter(LoginRequest requete) {
        String email = requete.email().trim().toLowerCase(Locale.ROOT);
        Utilisateur utilisateur = utilisateurRepository.findByEmail(email)
                .filter(u -> passwordEncoder.matches(requete.motDePasse(), u.getMotDePasse()))
                .orElseThrow(() -> new UnauthorizedException("Email ou mot de passe incorrect"));
        if (!utilisateur.isActif()) {
            throw new ForbiddenException("Ce compte est désactivé. Contactez l'administrateur.");
        }
        auditService.enregistrer(utilisateur, "CONNEXION", "Utilisateur", utilisateur.getId(),
                "Connexion de l'utilisateur " + utilisateur.getEmail());
        return new LoginResponse(jwtService.genererToken(utilisateur), UtilisateurResponse.from(utilisateur));
    }
}
