package ma.emsi.casebridge.backend.dto;

import ma.emsi.casebridge.backend.entity.JournalAudit;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.enums.RoleUtilisateur;

import java.time.LocalDateTime;

public record JournalAuditResponse(
        Long id,
        LocalDateTime dateAction,
        String action,
        String entite,
        Long entiteId,
        String details,
        String utilisateurNom,
        String utilisateurEmail,
        RoleUtilisateur utilisateurRole) {

    public static JournalAuditResponse from(JournalAudit j) {
        Utilisateur u = j.getUtilisateur();
        return new JournalAuditResponse(
                j.getId(),
                j.getDateAction(),
                j.getAction(),
                j.getEntite(),
                j.getEntiteId(),
                j.getDetails(),
                j.getNomAuteur() != null ? j.getNomAuteur() : u != null ? u.getNom() : "Système",
                j.getEmailAuteur() != null ? j.getEmailAuteur() : u != null ? u.getEmail() : null,
                j.getRoleAuteur() != null ? j.getRoleAuteur() : u != null ? u.getRole() : null);
    }
}
