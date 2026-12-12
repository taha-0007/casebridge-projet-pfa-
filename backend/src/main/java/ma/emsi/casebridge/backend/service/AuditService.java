package ma.emsi.casebridge.backend.service;

import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.JournalAuditResponse;
import ma.emsi.casebridge.backend.entity.JournalAudit;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.repository.JournalAuditRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Objects;

/**
 * Traçabilité : chaque action sensible est horodatée avec son auteur (exigence non fonctionnelle, US-02).
 */
@Service
@RequiredArgsConstructor
public class AuditService {

    private static final int LONGUEUR_MAX_DETAILS = 2000;

    private final JournalAuditRepository journalAuditRepository;

    @Transactional
    public void enregistrer(Utilisateur auteur, String action, String entite, Long entiteId, String details) {
        Objects.requireNonNull(auteur, "L'auteur de l'audit est obligatoire");
        Objects.requireNonNull(auteur.getId(), "L'identifiant de l'auteur est obligatoire");
        Objects.requireNonNull(auteur.getNom(), "Le nom de l'auteur est obligatoire");
        Objects.requireNonNull(auteur.getEmail(), "L'email de l'auteur est obligatoire");
        Objects.requireNonNull(auteur.getRole(), "Le rôle de l'auteur est obligatoire");
        Objects.requireNonNull(action, "L'action d'audit est obligatoire");
        Objects.requireNonNull(entite, "L'entité ciblée par l'audit est obligatoire");
        Objects.requireNonNull(entiteId, "L'identifiant de l'entité auditée est obligatoire");
        Objects.requireNonNull(details, "Les détails de l'audit sont obligatoires");

        String detailsComplets = "Auteur: " + auteur.getNom() + " (id=" + auteur.getId()
                + ", email=" + auteur.getEmail() + ", rôle=" + auteur.getRole() + ") | " + details;
        if (detailsComplets.length() > LONGUEUR_MAX_DETAILS) {
            detailsComplets = detailsComplets.substring(0, LONGUEUR_MAX_DETAILS);
        }

        JournalAudit ligne = new JournalAudit();
        ligne.setUtilisateur(auteur);
        ligne.setAction(action);
        ligne.setEntite(entite);
        ligne.setEntiteId(entiteId);
        ligne.setDetails(detailsComplets);
        ligne.setNomAuteur(auteur.getNom());
        ligne.setEmailAuteur(auteur.getEmail());
        ligne.setRoleAuteur(auteur.getRole());
        journalAuditRepository.save(ligne);
    }

    @Transactional(readOnly = true)
    public List<JournalAuditResponse> derniersEvenements() {
        return journalAuditRepository.findTop300ByOrderByDateActionDesc().stream()
                .map(JournalAuditResponse::from)
                .toList();
    }
}
