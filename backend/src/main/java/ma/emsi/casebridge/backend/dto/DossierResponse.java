package ma.emsi.casebridge.backend.dto;

import ma.emsi.casebridge.backend.entity.CabinetAvocat;
import ma.emsi.casebridge.backend.entity.Client;
import ma.emsi.casebridge.backend.entity.Dossier;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.enums.StatutDossier;
import ma.emsi.casebridge.backend.enums.TypeClient;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public record DossierResponse(
        Long id,
        String numeroDossier,
        BigDecimal montantInitial,
        BigDecimal montantRestant,
        StatutDossier statut,
        LocalDate dateEcheance,
        LocalDateTime dateCreation,
        LocalDateTime dateCloture,
        String justificationCloture,
        String justificationTransfert,
        Long clientId,
        String clientNom,
        String clientCinOuICE,
        TypeClient clientType,
        Long agentId,
        String agentNom,
        Long cabinetId,
        String cabinetNom,
        Long avocatAssigneId,
        String avocatAssigneNom,
        List<FraisResponse> frais,
        TimerResponse timer) {

    /** Le timer est calculé à part (il dépend de la date du jour et des délais paramétrés). */
    public static DossierResponse from(Dossier d, TimerResponse timer, List<FraisResponse> frais) {
        Client client = d.getClient();
        Utilisateur agent = d.getAgent();
        CabinetAvocat cabinet = d.getCabinet();
        Utilisateur avocatAssigne = d.getAvocatAssigne();
        return new DossierResponse(
                d.getId(),
                d.getNumeroDossier(),
                d.getMontantInitial(),
                d.getMontantRestant(),
                d.getStatut(),
                d.getDateEcheance(),
                d.getDateCreation(),
                d.getDateCloture(),
                d.getJustificationCloture(),
                d.getJustificationTransfert(),
                client.getId(),
                client.getNomRaisonSociale(),
                client.getCinOuICE(),
                client.getType(),
                agent != null ? agent.getId() : null,
                agent != null ? agent.getNom() : null,
                cabinet != null ? cabinet.getId() : null,
                cabinet != null ? cabinet.getNomCabinet() : null,
                avocatAssigne != null ? avocatAssigne.getId() : null,
                avocatAssigne != null ? avocatAssigne.getNom() : null,
                frais,
                timer);
    }
}
