package ma.emsi.casebridge.backend.service;

import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.UtilisateurRequest;
import ma.emsi.casebridge.backend.dto.UtilisateurResponse;
import ma.emsi.casebridge.backend.entity.CabinetAvocat;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.enums.RoleUtilisateur;
import ma.emsi.casebridge.backend.exception.BusinessException;
import ma.emsi.casebridge.backend.exception.ConflictException;
import ma.emsi.casebridge.backend.exception.NotFoundException;
import ma.emsi.casebridge.backend.repository.CabinetAvocatRepository;
import ma.emsi.casebridge.backend.repository.UtilisateurRepository;
import ma.emsi.casebridge.backend.security.UtilisateurCourant;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;

/**
 * Gestion des comptes par l'Administrateur (US-01) et rattachement d'un avocat à son cabinet (US-16).
 * Un compte n'est jamais supprimé : il est désactivé, pour garder l'historique des actions.
 */
@Service
@RequiredArgsConstructor
public class UtilisateurService {

    private final UtilisateurRepository utilisateurRepository;
    private final CabinetAvocatRepository cabinetRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuditService auditService;
    private final UtilisateurCourant utilisateurCourant;

    @Transactional(readOnly = true)
    public List<UtilisateurResponse> lister() {
        return utilisateurRepository.findAllByOrderByNomAsc().stream().map(UtilisateurResponse::from).toList();
    }

    @Transactional(readOnly = true)
    public List<UtilisateurResponse> agentsActifs() {
        return utilisateurRepository.findByRoleAndActifTrueOrderByNomAsc(RoleUtilisateur.AGENT_RECOUVREMENT).stream()
                .map(UtilisateurResponse::from)
                .toList();
    }

    @Transactional
    public UtilisateurResponse creer(UtilisateurRequest requete) {
        Utilisateur admin = utilisateurCourant.get();
        String email = normaliserEmail(requete.email());
        if (utilisateurRepository.existsByEmail(email)) {
            throw new ConflictException("Un compte existe déjà avec cet email");
        }
        if (requete.motDePasse() == null || requete.motDePasse().isBlank()) {
            throw new BusinessException("Le mot de passe est obligatoire pour un nouveau compte");
        }
        Utilisateur utilisateur = new Utilisateur();
        utilisateur.setNom(requete.nom().trim());
        utilisateur.setEmail(email);
        utilisateur.setRole(requete.role());
        utilisateur.setCabinet(cabinetPour(requete.role(), requete.cabinetId()));
        utilisateur.setMotDePasse(passwordEncoder.encode(requete.motDePasse()));
        utilisateurRepository.save(utilisateur);
        auditService.enregistrer(admin, "CREATION_UTILISATEUR", "Utilisateur", utilisateur.getId(),
                "Création de l'utilisateur " + utilisateur.getNom() + " <" + email + "> avec le rôle "
                        + requete.role() + ", cabinet "
                        + (utilisateur.getCabinet() == null ? "aucun" : utilisateur.getCabinet().getNomCabinet()));
        return UtilisateurResponse.from(utilisateur);
    }

    @Transactional
    public UtilisateurResponse modifier(Long id, UtilisateurRequest requete) {
        Utilisateur admin = utilisateurCourant.get();
        Utilisateur utilisateur = trouver(id);
        String ancienNom = utilisateur.getNom();
        String ancienEmail = utilisateur.getEmail();
        RoleUtilisateur ancienRole = utilisateur.getRole();
        String ancienCabinet = utilisateur.getCabinet() == null
                ? null : utilisateur.getCabinet().getNomCabinet();
        String email = normaliserEmail(requete.email());
        if (utilisateurRepository.existsByEmailAndIdNot(email, id)) {
            throw new ConflictException("Un autre compte utilise déjà cet email");
        }
        if (utilisateur.getId().equals(admin.getId()) && requete.role() != RoleUtilisateur.ADMIN) {
            throw new BusinessException("Vous ne pouvez pas retirer votre propre rôle d'administrateur");
        }
        utilisateur.setNom(requete.nom().trim());
        utilisateur.setEmail(email);
        utilisateur.setRole(requete.role());
        utilisateur.setCabinet(cabinetPour(requete.role(), requete.cabinetId()));
        boolean nouveauMotDePasse = requete.motDePasse() != null && !requete.motDePasse().isBlank();
        if (nouveauMotDePasse) {
            utilisateur.setMotDePasse(passwordEncoder.encode(requete.motDePasse()));
        }
        auditService.enregistrer(admin, "MODIFICATION_UTILISATEUR", "Utilisateur", id,
                "Utilisateur " + id + " modifié: nom '" + ancienNom + "' -> '" + utilisateur.getNom()
                        + "', email '" + ancienEmail + "' -> '" + email + "', rôle " + ancienRole
                        + " -> " + requete.role() + ", cabinet "
                        + (ancienCabinet == null ? "aucun" : ancienCabinet) + " -> "
                        + (utilisateur.getCabinet() == null ? "aucun" : utilisateur.getCabinet().getNomCabinet())
                        + (nouveauMotDePasse ? ", mot de passe réinitialisé" : ", mot de passe inchangé"));
        return UtilisateurResponse.from(utilisateur);
    }

    @Transactional
    public UtilisateurResponse changerActivation(Long id, boolean actif) {
        Utilisateur admin = utilisateurCourant.get();
        Utilisateur utilisateur = trouver(id);
        if (utilisateur.getId().equals(admin.getId()) && !actif) {
            throw new BusinessException("Vous ne pouvez pas désactiver votre propre compte");
        }
        boolean ancienActif = utilisateur.isActif();
        utilisateur.setActif(actif);
        auditService.enregistrer(admin, actif ? "ACTIVATION_UTILISATEUR" : "DESACTIVATION_UTILISATEUR",
                "Utilisateur", id, "Utilisateur " + id + " (" + utilisateur.getEmail() + "): actif "
                        + ancienActif + " -> " + actif);
        return UtilisateurResponse.from(utilisateur);
    }

    private Utilisateur trouver(Long id) {
        return utilisateurRepository.findById(id).orElseThrow(() -> new NotFoundException("Utilisateur introuvable"));
    }

    /** Seul un compte AVOCAT est rattaché à un cabinet, et il doit l'être. */
    private CabinetAvocat cabinetPour(RoleUtilisateur role, Long cabinetId) {
        if (role != RoleUtilisateur.AVOCAT) {
            return null;
        }
        if (cabinetId == null) {
            throw new BusinessException("Un compte Avocat doit être rattaché à un cabinet");
        }
        return cabinetRepository.findById(cabinetId).orElseThrow(() -> new NotFoundException("Cabinet introuvable"));
    }

    private static String normaliserEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }
}
