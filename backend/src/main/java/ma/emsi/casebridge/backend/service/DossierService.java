package ma.emsi.casebridge.backend.service;

import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.AffectationRequest;
import ma.emsi.casebridge.backend.dto.AffectationAvocatRequest;
import ma.emsi.casebridge.backend.dto.AvocatOptionResponse;
import ma.emsi.casebridge.backend.dto.ClotureRequest;
import ma.emsi.casebridge.backend.dto.DossierModificationRequest;
import ma.emsi.casebridge.backend.dto.DossierRequest;
import ma.emsi.casebridge.backend.dto.DossierResponse;
import ma.emsi.casebridge.backend.dto.GarantieRequest;
import ma.emsi.casebridge.backend.dto.GarantieResponse;
import ma.emsi.casebridge.backend.dto.FraisResponse;
import ma.emsi.casebridge.backend.dto.TimerResponse;
import ma.emsi.casebridge.backend.entity.Client;
import ma.emsi.casebridge.backend.entity.Dossier;
import ma.emsi.casebridge.backend.entity.Garantie;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.enums.RoleUtilisateur;
import ma.emsi.casebridge.backend.enums.StatutDossier;
import ma.emsi.casebridge.backend.enums.StatutPaiement;
import ma.emsi.casebridge.backend.exception.BusinessException;
import ma.emsi.casebridge.backend.exception.ForbiddenException;
import ma.emsi.casebridge.backend.exception.NotFoundException;
import ma.emsi.casebridge.backend.repository.ClientRepository;
import ma.emsi.casebridge.backend.repository.DossierRepository;
import ma.emsi.casebridge.backend.repository.FraisRepository;
import ma.emsi.casebridge.backend.repository.GarantieRepository;
import ma.emsi.casebridge.backend.repository.PaiementRepository;
import ma.emsi.casebridge.backend.repository.UtilisateurRepository;
import ma.emsi.casebridge.backend.security.UtilisateurCourant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Year;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;

/**
 * Dossiers de recouvrement (US-04), garanties (US-05) et affectation à un agent (US-15).
 * Un agent ne voit et ne modifie que ses propres dossiers ; un avocat ne voit que ceux de son cabinet.
 * Chaque dossier renvoyé au frontend porte son timer de phase amiable (US-06), calculé à la date du jour.
 */
@Service
@RequiredArgsConstructor
public class DossierService {

    private final DossierRepository dossierRepository;
    private final ClientRepository clientRepository;
    private final UtilisateurRepository utilisateurRepository;
    private final GarantieRepository garantieRepository;
    private final FraisRepository fraisRepository;
    private final PaiementRepository paiementRepository;
    private final AuditService auditService;
    private final ParametreService parametreService;
    private final UtilisateurCourant utilisateurCourant;

    @Transactional(readOnly = true)
    public List<DossierResponse> lister() {
        Utilisateur utilisateur = utilisateurCourant.get();
        List<Dossier> dossiers = switch (utilisateur.getRole()) {
            case AGENT_RECOUVREMENT -> dossierRepository.findByAgentIdOrderByDateCreationDesc(utilisateur.getId());
            case AVOCAT -> utilisateur.getCabinet() == null
                    ? List.of()
                    : dossierRepository.findByCabinetIdOrderByDateCreationDesc(utilisateur.getCabinet().getId());
            case ADMIN -> throw new ForbiddenException("Les dossiers sont réservés aux profils métier");
            default -> dossierRepository.findAllByOrderByDateCreationDesc();
        };
        // Paramètres lus une seule fois pour toute la liste
        ReglesProcedure regles = parametreService.reglesProcedure();
        LocalDate aujourdhui = LocalDate.now();
        Map<Long, List<FraisResponse>> fraisParDossier = fraisParDossier(dossiers);
        return dossiers.stream()
                .map(d -> DossierResponse.from(d, TimerResponse.calculer(d, regles, aujourdhui),
                        fraisParDossier.getOrDefault(d.getId(), List.of())))
                .toList();
    }

    @Transactional(readOnly = true)
    public DossierResponse obtenir(Long id) {
        return reponse(dossierLisible(id, utilisateurCourant.get()));
    }

    /** Réponse envoyée au frontend, avec le timer calculé à la date du jour (US-06). */
    public DossierResponse reponse(Dossier dossier) {
        return DossierResponse.from(dossier,
                TimerResponse.calculer(dossier, parametreService.reglesProcedure(), LocalDate.now()),
                fraisRepository.findByDossierIdOrderByDateFraisDesc(dossier.getId()).stream()
                        .map(FraisResponse::from)
                        .toList());
    }

    private Map<Long, List<FraisResponse>> fraisParDossier(List<Dossier> dossiers) {
        if (dossiers.isEmpty()) {
            return Map.of();
        }
        List<Long> dossierIds = dossiers.stream().map(Dossier::getId).toList();
        return fraisRepository.findByDossierIdInOrderByDateFraisDesc(dossierIds).stream()
                .collect(Collectors.groupingBy(f -> f.getDossier().getId(),
                        Collectors.mapping(FraisResponse::from, Collectors.toList())));
    }

    /** Dossier que l'utilisateur a le droit de consulter (périmètre selon son rôle). */
    public Dossier dossierLisible(Long id, Utilisateur utilisateur) {
        Dossier dossier = trouver(id);
        verifierLecture(utilisateur, dossier);
        return dossier;
    }

    /** Dossier que l'utilisateur peut faire avancer : consultable et pas encore clôturé. */
    public Dossier dossierModifiable(Long id, Utilisateur utilisateur) {
        Dossier dossier = trouver(id);
        verifierEcriture(utilisateur, dossier);
        return dossier;
    }

    /** US-04 : l'agent crée le dossier, qui lui est affecté ; il démarre au statut AMIABLE. */
    @Transactional
    public DossierResponse creer(DossierRequest requete) {
        Utilisateur agent = utilisateurCourant.get();
        Client client = clientRepository.findById(requete.clientId())
                .orElseThrow(() -> new NotFoundException("Client introuvable"));
        Dossier dossier = new Dossier();
        dossier.setNumeroDossier(genererNumero());
        dossier.setClient(client);
        dossier.setMontantInitial(requete.montantInitial());
        dossier.setMontantRestant(requete.montantInitial());
        dossier.setDateEcheance(requete.dateEcheance());
        dossier.setStatut(StatutDossier.AMIABLE);
        dossier.setAgent(agent);
        dossierRepository.save(dossier);
        auditService.enregistrer(agent, "CREATION_DOSSIER", "Dossier", dossier.getId(),
                dossier.getNumeroDossier() + " – " + client.getNomRaisonSociale()
                        + " – " + Formats.montant(dossier.getMontantInitial()));
        return reponse(dossier);
    }

    /** Correction du montant ou de l'échéance, seulement avant la première relance. */
    @Transactional
    public DossierResponse modifier(Long id, DossierModificationRequest requete) {
        Utilisateur agent = utilisateurCourant.get();
        Dossier dossier = trouver(id);
        verifierEcriture(agent, dossier);
        if (dossier.getStatut() != StatutDossier.AMIABLE) {
            throw new BusinessException("Le montant et l'échéance ne sont modifiables qu'avant la première relance");
        }
        BigDecimal ancienMontant = dossier.getMontantInitial();
        LocalDate ancienneEcheance = dossier.getDateEcheance();
        dossier.setMontantInitial(requete.montantInitial());
        dossier.setDateEcheance(requete.dateEcheance());
        recalculerMontantRestant(dossier);
        if (dossier.getMontantRestant().signum() < 0) {
            throw new BusinessException("Le montant initial ne peut pas être inférieur aux paiements déjà validés");
        }
        auditService.enregistrer(agent, "MODIFICATION_DOSSIER", "Dossier", id,
                dossier.getNumeroDossier() + ": montant initial " + Formats.montant(ancienMontant) + " -> "
                        + Formats.montant(dossier.getMontantInitial()) + ", échéance "
                        + Formats.date(ancienneEcheance) + " -> " + Formats.date(dossier.getDateEcheance())
                        + ", montant restant recalculé à " + Formats.montant(dossier.getMontantRestant()));
        return reponse(dossier);
    }

    /** Clôture possible quel que soit le statut et le montant restant du dossier. */
    @Transactional
    public DossierResponse cloturer(Long id, ClotureRequest requete) {
        Utilisateur responsable = utilisateurCourant.get();
        if (responsable.getRole() != RoleUtilisateur.RESPONSABLE_SERVICE) {
            throw new ForbiddenException("Seul le Responsable Service peut clôturer un dossier");
        }
        if (!requete.statutCloture().estCloture()) {
            throw new BusinessException("Le statut demandé doit être un statut de clôture");
        }

        Dossier dossier = trouver(id);
        StatutDossier ancienStatut = dossier.getStatut();
        dossier.setStatut(requete.statutCloture());
        dossier.setDateCloture(LocalDateTime.now());
        dossier.setJustificationCloture(requete.justification().trim());
        auditService.enregistrer(responsable, "CLOTURE_DOSSIER", "Dossier", id,
                dossier.getNumeroDossier() + ": statut " + ancienStatut + " -> " + requete.statutCloture()
                        + ", clôturé le " + dossier.getDateCloture() + ", justification: "
                        + requete.justification().trim());
        return reponse(dossier);
    }

    /** L'avocat affecte son propre compte à un dossier confié à son cabinet. */
    @Transactional
    public DossierResponse affecterAvocat(Long id, AffectationAvocatRequest requete) {
        Utilisateur utilisateur = utilisateurCourant.get();
        if (utilisateur.getRole() != RoleUtilisateur.AVOCAT) {
            throw new ForbiddenException("Seul un avocat peut affecter un avocat au dossier");
        }

        Dossier dossier = dossierModifiable(id, utilisateur);
        if (dossier.getAvocatAssigne() != null) {
            throw new BusinessException("Ce dossier est déjà affecté à un autre avocat");
        }
        Utilisateur avocat = utilisateurRepository.findById(requete.avocatId())
                .orElseThrow(() -> new NotFoundException("Avocat introuvable"));
        if (avocat.getRole() != RoleUtilisateur.AVOCAT || !avocat.isActif()
                || avocat.getCabinet() == null
                || !Objects.equals(avocat.getCabinet().getId(), dossier.getCabinet().getId())) {
            throw new BusinessException("L'avocat doit être actif et rattaché au cabinet du dossier");
        }

        dossier.setAvocatAssigne(avocat);
        auditService.enregistrer(utilisateur, "AFFECTATION_AVOCAT", "Dossier", id,
                dossier.getNumeroDossier() + ": avocat " + avocat.getNom() + " (id=" + avocat.getId()
                        + ", email=" + avocat.getEmail() + ") affecté au cabinet "
                        + dossier.getCabinet().getNomCabinet());
        return reponse(dossier);
    }

    @Transactional(readOnly = true)
    public List<AvocatOptionResponse> avocatsDisponibles(Long id) {
        Utilisateur utilisateur = utilisateurCourant.get();
        if (utilisateur.getRole() != RoleUtilisateur.AVOCAT) {
            throw new ForbiddenException("Seul un avocat peut consulter les avocats de ce dossier");
        }
        Dossier dossier = dossierLisible(id, utilisateur);
        if (dossier.getAvocatAssigne() != null || dossier.getCabinet() == null) {
            return List.of();
        }
        return utilisateurRepository.findByRoleAndActifTrueAndCabinetIdOrderByNomAsc(
                        RoleUtilisateur.AVOCAT, dossier.getCabinet().getId()).stream()
                .map(AvocatOptionResponse::from)
                .toList();
    }

    /** US-15 : le Responsable Recouvrement confie le dossier à un agent actif. */
    @Transactional
    public DossierResponse affecterAgent(Long id, AffectationRequest requete) {
        Utilisateur responsable = utilisateurCourant.get();
        Dossier dossier = trouver(id);
        if (dossier.getStatut().estCloture()) {
            throw new BusinessException("Un dossier clôturé ne peut plus être modifié");
        }
        Utilisateur agent = utilisateurRepository.findById(requete.agentId())
                .orElseThrow(() -> new NotFoundException("Agent introuvable"));
        if (agent.getRole() != RoleUtilisateur.AGENT_RECOUVREMENT || !agent.isActif()) {
            throw new BusinessException("Le dossier doit être confié à un agent de recouvrement actif");
        }
        Utilisateur ancienAgent = dossier.getAgent();
        dossier.setAgent(agent);
        auditService.enregistrer(responsable, "AFFECTATION_AGENT", "Dossier", id,
                dossier.getNumeroDossier() + ": agent "
                        + (ancienAgent == null ? "aucun" : ancienAgent.getNom() + " (id=" + ancienAgent.getId() + ")")
                        + " -> " + agent.getNom() + " (id=" + agent.getId() + ", email=" + agent.getEmail() + ")");
        return reponse(dossier);
    }

    @Transactional(readOnly = true)
    public List<GarantieResponse> listerGaranties(Long dossierId) {
        Dossier dossier = trouver(dossierId);
        verifierLecture(utilisateurCourant.get(), dossier);
        return garantieRepository.findByDossierIdOrderByIdAsc(dossierId).stream().map(GarantieResponse::from).toList();
    }

    /** US-05 : l'agent enregistre une garantie sur son dossier. */
    @Transactional
    public GarantieResponse ajouterGarantie(Long dossierId, GarantieRequest requete) {
        Utilisateur agent = utilisateurCourant.get();
        Dossier dossier = trouver(dossierId);
        verifierEcriture(agent, dossier);
        Garantie garantie = new Garantie();
        garantie.setDossier(dossier);
        garantie.setType(requete.type());
        garantie.setValeurEstimee(requete.valeurEstimee());
        garantie.setDescription(requete.description() == null || requete.description().isBlank()
                ? null : requete.description().trim());
        garantieRepository.save(garantie);
        auditService.enregistrer(agent, "AJOUT_GARANTIE", "Garantie", garantie.getId(),
                dossier.getNumeroDossier() + ": garantie " + garantie.getType() + ", valeur estimée "
                        + Formats.montant(garantie.getValeurEstimee()) + ", description "
                        + (garantie.getDescription() == null ? "aucune" : garantie.getDescription()));
        return GarantieResponse.from(garantie);
    }

    @Transactional
    public void supprimerGarantie(Long dossierId, Long garantieId) {
        Utilisateur agent = utilisateurCourant.get();
        Dossier dossier = trouver(dossierId);
        verifierEcriture(agent, dossier);
        Garantie garantie = garantieRepository.findById(garantieId)
                .filter(g -> g.getDossier().getId().equals(dossierId))
                .orElseThrow(() -> new NotFoundException("Garantie introuvable"));
        garantieRepository.delete(garantie);
        auditService.enregistrer(agent, "SUPPRESSION_GARANTIE", "Garantie", garantieId,
                dossier.getNumeroDossier() + ": garantie " + garantie.getType() + ", valeur estimée "
                        + Formats.montant(garantie.getValeurEstimee()) + ", description "
                        + (garantie.getDescription() == null ? "aucune" : garantie.getDescription()) + " supprimée");
    }

    /**
     * Règle validée : montant restant = montant initial + frais à la charge du client − paiements validés.
     * Il est toujours recalculé, jamais saisi à la main.
     */
    void recalculerMontantRestant(Dossier dossier) {
        BigDecimal frais = Optional.ofNullable(fraisRepository.totalFraisClient(dossier.getId())).orElse(BigDecimal.ZERO);
        BigDecimal paiements = Optional.ofNullable(
                paiementRepository.totalPaiements(dossier.getId(), StatutPaiement.VALIDE)).orElse(BigDecimal.ZERO);
        dossier.setMontantRestant(dossier.getMontantInitial().add(frais).subtract(paiements));
    }

    /** Numéro lisible et unique par année : DOS-2026-0001, DOS-2026-0002… */
    public String genererNumero() {
        String prefixe = "DOS-" + Year.now().getValue() + "-";
        long suivant = dossierRepository.countByNumeroDossierStartingWith(prefixe) + 1;
        return prefixe + String.format("%04d", suivant);
    }

    private Dossier trouver(Long id) {
        return dossierRepository.findById(id).orElseThrow(() -> new NotFoundException("Dossier introuvable"));
    }

    private void verifierLecture(Utilisateur utilisateur, Dossier dossier) {
        switch (utilisateur.getRole()) {
            case AGENT_RECOUVREMENT -> {
                if (dossier.getAgent() == null || !Objects.equals(dossier.getAgent().getId(), utilisateur.getId())) {
                    throw new ForbiddenException("Ce dossier ne vous est pas affecté");
                }
            }
            case AVOCAT -> {
                if (utilisateur.getCabinet() == null || dossier.getCabinet() == null
                        || !Objects.equals(dossier.getCabinet().getId(), utilisateur.getCabinet().getId())) {
                    throw new ForbiddenException("Ce dossier n'est pas confié à votre cabinet");
                }
            }
            case ADMIN -> throw new ForbiddenException("Les dossiers sont réservés aux profils métier");
            default -> {
                // Responsables et Contrôleur : consultation de tous les dossiers
            }
        }
    }

    private void verifierEcriture(Utilisateur agent, Dossier dossier) {
        verifierLecture(agent, dossier);
        if (dossier.getStatut().estCloture()) {
            throw new BusinessException("Un dossier clôturé ne peut plus être modifié");
        }
    }
}
