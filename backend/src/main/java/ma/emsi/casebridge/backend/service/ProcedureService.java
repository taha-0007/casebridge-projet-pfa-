package ma.emsi.casebridge.backend.service;

import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.ActionProcedureRequest;
import ma.emsi.casebridge.backend.dto.ActionProcedureResponse;
import ma.emsi.casebridge.backend.dto.DossierResponse;
import ma.emsi.casebridge.backend.dto.FraisManuelRequest;
import ma.emsi.casebridge.backend.dto.FraisResponse;
import ma.emsi.casebridge.backend.dto.TransfertRequest;
import ma.emsi.casebridge.backend.entity.ActionProcedure;
import ma.emsi.casebridge.backend.entity.CabinetAvocat;
import ma.emsi.casebridge.backend.entity.Dossier;
import ma.emsi.casebridge.backend.entity.Frais;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.enums.RoleUtilisateur;
import ma.emsi.casebridge.backend.enums.StatutDossier;
import ma.emsi.casebridge.backend.enums.TypeAction;
import ma.emsi.casebridge.backend.enums.TypeFrais;
import ma.emsi.casebridge.backend.exception.BusinessException;
import ma.emsi.casebridge.backend.exception.ForbiddenException;
import ma.emsi.casebridge.backend.exception.NotFoundException;
import ma.emsi.casebridge.backend.repository.ActionProcedureRepository;
import ma.emsi.casebridge.backend.repository.CabinetAvocatRepository;
import ma.emsi.casebridge.backend.repository.FraisRepository;
import ma.emsi.casebridge.backend.security.UtilisateurCourant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/**
 * Avancement de la procédure : relances de la phase amiable (US-06) et transfert au cabinet d'avocats (US-08).
 * Chaque étape est horodatée avec son auteur (ActionProcedure) et tracée dans le journal d'audit.
 */
@Service
@RequiredArgsConstructor
public class ProcedureService {

    private final DossierService dossierService;
    private final ParametreService parametreService;
    private final ActionProcedureRepository actionRepository;
    private final FraisRepository fraisRepository;
    private final CabinetAvocatRepository cabinetRepository;
    private final AuditService auditService;
    private final UtilisateurCourant utilisateurCourant;

    /** Historique horodaté des étapes du dossier, la plus récente d'abord. */
    @Transactional(readOnly = true)
    public List<ActionProcedureResponse> listerActions(Long dossierId) {
        dossierService.dossierLisible(dossierId, utilisateurCourant.get());
        return actionRepository.findByDossierIdOrderByDateActionDesc(dossierId).stream()
                .map(ActionProcedureResponse::from)
                .toList();
    }

    /** Ajoute une action de contentieux à un dossier confié au cabinet de l'avocat connecté. */
    @Transactional
    public ActionProcedureResponse ajouterAction(Long dossierId, ActionProcedureRequest requete) {
        Utilisateur avocat = utilisateurCourant.get();
        if (avocat.getRole() != RoleUtilisateur.AVOCAT) {
            throw new ForbiddenException("Seul un avocat peut ajouter une action de procédure");
        }

        Dossier dossier = dossierService.dossierLisible(dossierId, avocat);
        if (dossier.getStatut().estCloture()) {
            throw new BusinessException("Un dossier clôturé ne peut plus recevoir d'action");
        }
        Set<TypeAction> typesAutorises = Set.of(
                TypeAction.RELANCE_HUISSIER,
                TypeAction.ACTION_JUSTICE,
                TypeAction.DECISION_TRIBUNAL);
        if (!typesAutorises.contains(requete.typeAction())) {
            throw new BusinessException("Ce type d'action n'est pas autorisé pour un avocat");
        }

        ActionProcedure action = new ActionProcedure();
        action.setDossier(dossier);
        action.setAuteur(avocat);
        action.setTypeAction(requete.typeAction());
        action.setCommentaire(requete.commentaire().trim());
        action = actionRepository.save(action);
        StatutDossier ancienStatut = dossier.getStatut();
        BigDecimal ancienMontantRestant = dossier.getMontantRestant();
        Frais fraisHuissier = null;
        if (requete.typeAction() == TypeAction.RELANCE_HUISSIER) {
            BigDecimal montantFrais = parametreService.reglesProcedure().fraisHuissier();
            fraisHuissier = ajouterFrais(dossier, TypeFrais.HUISSIER, montantFrais, true);
            dossierService.recalculerMontantRestant(dossier);
        }
        if (requete.typeAction() == TypeAction.ACTION_JUSTICE) {
            dossier.setStatut(StatutDossier.CONTENTIEUX_JUSTICE);
        }
        String details = dossier.getNumeroDossier() + " – " + requete.typeAction() + " – "
                + "action " + action.getId() + ", commentaire: " + requete.commentaire().trim();
        if (requete.typeAction() == TypeAction.ACTION_JUSTICE) {
            details += " – statut " + ancienStatut + " -> " + dossier.getStatut();
        }
        if (fraisHuissier != null) {
            details += " – frais HUISSIER " + fraisHuissier.getId() + " de "
                    + Formats.montant(fraisHuissier.getMontant()) + ", solde "
                    + Formats.montant(ancienMontantRestant) + " -> "
                    + Formats.montant(dossier.getMontantRestant());
        }
        auditService.enregistrer(avocat, "AJOUT_ACTION_PROCEDURE", "ActionProcedure", action.getId(),
                details);
        return ActionProcedureResponse.from(action);
    }

    /** Enregistre une note interne de l'Agent dans l'historique du dossier. */
    @Transactional
    public ActionProcedureResponse ajouterNote(Long dossierId, String commentaire) {
        Utilisateur agent = utilisateurCourant.get();
        verifierAgent(agent);
        Dossier dossier = dossierService.dossierModifiable(dossierId, agent);
        if (commentaire == null || commentaire.isBlank()) {
            throw new BusinessException("Le commentaire de la note est obligatoire");
        }
        String note = commentaire.trim();
        if (note.length() > 1000) {
            throw new BusinessException("La note ne doit pas dépasser 1000 caractères");
        }

        ActionProcedure action = new ActionProcedure();
        action.setDossier(dossier);
        action.setAuteur(agent);
        action.setTypeAction(TypeAction.NOTE_AGENT);
        action.setCommentaire(note);
        action = actionRepository.save(action);
        auditService.enregistrer(agent, "AJOUT_NOTE_AGENT", "ActionProcedure", action.getId(),
                dossier.getNumeroDossier() + " – " + note);
        return ActionProcedureResponse.from(action);
    }

    /** Frais du dossier : à la charge du client (lettres, huissier) ou de la banque (honoraires). */
    @Transactional(readOnly = true)
    public List<FraisResponse> listerFrais(Long dossierId) {
        dossierService.dossierLisible(dossierId, utilisateurCourant.get());
        return fraisRepository.findByDossierIdOrderByDateFraisDesc(dossierId).stream()
                .map(FraisResponse::from)
                .toList();
    }

    /** Ajoute un frais manuel au dossier et recalcule la dette si le client en est redevable. */
    @Transactional
    public FraisResponse ajouterFrais(Long dossierId, FraisManuelRequest requete) {
        Utilisateur auteur = utilisateurCourant.get();
        if (auteur.getRole() != RoleUtilisateur.AGENT_RECOUVREMENT
                && auteur.getRole() != RoleUtilisateur.AVOCAT) {
            throw new ForbiddenException("Seul l'Agent ou l'Avocat peut ajouter un frais au dossier");
        }
        Dossier dossier = dossierService.dossierModifiable(dossierId, auteur);
        BigDecimal ancienMontantRestant = dossier.getMontantRestant();
        Frais frais = new Frais();
        frais.setDossier(dossier);
        frais.setTypeFrais(requete.typeFrais());
        frais.setMontant(requete.montant());
        frais.setChargeClient(requete.chargeClient());
        fraisRepository.save(frais);
        dossierService.recalculerMontantRestant(dossier);
        auditService.enregistrer(auteur, "AJOUT_FRAIS_MANUEL", "Frais", frais.getId(),
                dossier.getNumeroDossier() + ": frais " + frais.getId() + " de type " + requete.typeFrais()
                        + ", montant " + Formats.montant(requete.montant()) + ", "
                        + (requete.chargeClient() ? "à la charge du client" : "à la charge de la banque")
                        + ", solde " + Formats.montant(ancienMontantRestant) + " -> "
                        + Formats.montant(dossier.getMontantRestant()));
        return FraisResponse.from(frais);
    }

    /**
     * US-06 : l'agent en charge déclenche la relance suivante. La relance 1 (lettre simple) est possible
     * à partir de J+7, la relance 2 (lettre recommandée AR) à partir de J+15. Le bouton horodate l'étape,
     * fige le nouveau statut et ajoute un frais fixe à la charge du client.
     */
    @Transactional
    public DossierResponse relancer(Long dossierId) {
        Utilisateur agent = utilisateurCourant.get();
        verifierAgent(agent);
        Dossier dossier = dossierService.dossierModifiable(dossierId, agent);
        return switch (dossier.getStatut()) {
            case AMIABLE -> declencherRelance1(dossierId);
            case AMIABLE_RELANCE_1 -> declencherRelance2(dossierId);
            case AMIABLE_RELANCE_2 -> throw new BusinessException(
                    "Les deux relances ont déjà été envoyées : le dossier attend son transfert au contentieux");
            default -> throw new BusinessException("Les relances amiables ne sont plus possibles pour ce dossier");
        };
    }

    @Transactional
    public DossierResponse declencherRelance1(Long dossierId) {
        return declencherRelance(dossierId, 1);
    }

    @Transactional
    public DossierResponse declencherRelance2(Long dossierId) {
        return declencherRelance(dossierId, 2);
    }

    @Transactional
    public DossierResponse annulerRelance(Long dossierId) {
        Utilisateur agent = utilisateurCourant.get();
        verifierAgent(agent);
        Dossier dossier = dossierService.dossierModifiable(dossierId, agent);
        TypeAction typeRelanceAttendu = switch (dossier.getStatut()) {
            case AMIABLE_RELANCE_1 -> TypeAction.RELANCE_1;
            case AMIABLE_RELANCE_2 -> TypeAction.RELANCE_2;
            default -> throw new BusinessException("Aucune relance amiable ne peut être annulée");
        };

        List<ActionProcedure> actions = actionRepository.findByDossierIdOrderByDateActionDesc(dossierId);
        ActionProcedure derniereAction = actions.isEmpty() ? null : actions.getFirst();
        if (derniereAction == null || derniereAction.getTypeAction() != typeRelanceAttendu) {
            throw new BusinessException("La dernière action du dossier ne correspond pas à la relance à annuler");
        }
        LocalDateTime maintenant = LocalDateTime.now();
        if (derniereAction.getDateAction() == null
                || derniereAction.getDateAction().isAfter(maintenant)
                || Duration.between(derniereAction.getDateAction(), maintenant).toHours() >= 24) {
            throw new BusinessException("Une relance ne peut être annulée que dans les 24 heures");
        }

        TypeFrais typeFrais = typeRelanceAttendu == TypeAction.RELANCE_1
                ? TypeFrais.LETTRE_SIMPLE
                : TypeFrais.LETTRE_AR;
        StatutDossier ancienStatut = dossier.getStatut();
        BigDecimal ancienMontantRestant = dossier.getMontantRestant();
        Frais fraisRelance = fraisRepository.findByDossierIdOrderByDateFraisDesc(dossierId).stream()
                .filter(f -> f.getTypeFrais() == typeFrais && f.isChargeClient())
                .findFirst()
                .orElseThrow(() -> new BusinessException("Les frais de la relance à annuler sont introuvables"));

        actionRepository.delete(derniereAction);
        fraisRepository.delete(fraisRelance);
        dossier.setStatut(StatutDossier.AMIABLE);
        dossierService.recalculerMontantRestant(dossier);
        auditService.enregistrer(agent, "ANNULATION_RELANCE", "ActionProcedure", derniereAction.getId(),
                dossier.getNumeroDossier() + ": action " + derniereAction.getId() + " (" + typeRelanceAttendu
                        + ") et frais " + fraisRelance.getId() + " (" + fraisRelance.getTypeFrais() + ", "
                        + Formats.montant(fraisRelance.getMontant()) + ") supprimés dans les 24 heures; statut "
                        + ancienStatut + " -> " + dossier.getStatut() + ", solde "
                        + Formats.montant(ancienMontantRestant) + " -> "
                        + Formats.montant(dossier.getMontantRestant()));
        return dossierService.reponse(dossier);
    }

    private DossierResponse declencherRelance(Long dossierId, int numero) {
        Utilisateur agent = utilisateurCourant.get();
        verifierAgent(agent);
        Dossier dossier = dossierService.dossierModifiable(dossierId, agent);
        ReglesProcedure regles = parametreService.reglesProcedure();
        Relance relance = switch (numero) {
            case 1 -> {
                if (dossier.getStatut() != StatutDossier.AMIABLE) {
                    throw new BusinessException("La relance 1 n'est possible que pour un dossier au statut amiable");
                }
                yield new Relance(1, TypeAction.RELANCE_1, StatutDossier.AMIABLE_RELANCE_1,
                        TypeFrais.LETTRE_SIMPLE, regles.fraisLettreSimple(), regles.dateRelance1(dossier),
                        regles.delaiRelance1(), "lettre simple");
            }
            case 2 -> {
                if (dossier.getStatut() != StatutDossier.AMIABLE_RELANCE_1) {
                    throw new BusinessException("La relance 2 n'est possible qu'après la relance 1");
                }
                yield new Relance(2, TypeAction.RELANCE_2, StatutDossier.AMIABLE_RELANCE_2,
                        TypeFrais.LETTRE_AR, regles.fraisLettreAR(), regles.dateRelance2(dossier),
                        regles.delaiRelance2(), "lettre recommandée avec accusé de réception");
            }
            default -> throw new IllegalArgumentException("Numéro de relance inconnu : " + numero);
        };
        if (dossier.getMontantRestant().signum() <= 0) {
            throw new BusinessException("Le dossier est soldé : aucune relance n'est nécessaire");
        }
        if (LocalDate.now().isBefore(relance.dateLimite())) {
            throw new BusinessException("La relance " + relance.numero() + " n'est possible qu'à partir du "
                    + Formats.date(relance.dateLimite()) + " (échéance + " + relance.delai() + " jours)");
        }
        StatutDossier ancienStatut = dossier.getStatut();
        BigDecimal ancienMontantRestant = dossier.getMontantRestant();
        ActionProcedure action = enregistrerAction(dossier, relance.typeAction(), agent,
                "Relance " + relance.numero() + " envoyée par " + relance.moyen());
        Frais frais = ajouterFrais(dossier, relance.typeFrais(), relance.frais(), true);
        dossier.setStatut(relance.nouveauStatut());
        dossierService.recalculerMontantRestant(dossier);
        auditService.enregistrer(agent, "RELANCE_DOSSIER", "Dossier", dossierId,
                dossier.getNumeroDossier() + ": relance " + relance.numero() + " (" + relance.moyen()
                        + "), action " + action.getId() + ", frais " + frais.getId() + " de type "
                        + frais.getTypeFrais() + " (" + Formats.montant(relance.frais())
                        + ", à la charge du client), statut " + ancienStatut + " -> " + dossier.getStatut()
                        + ", solde " + Formats.montant(ancienMontantRestant) + " -> "
                        + Formats.montant(dossier.getMontantRestant()));
        return dossierService.reponse(dossier);
    }

    private static void verifierAgent(Utilisateur utilisateur) {
        if (utilisateur.getRole() != RoleUtilisateur.AGENT_RECOUVREMENT) {
            throw new ForbiddenException("Cette opération est réservée à l'Agent de recouvrement");
        }
    }

    /**
     * US-08 : le Responsable Service transfère au cabinet un dossier dont les deux relances ont échoué.
     * Les honoraires (10 % du montant initial) sont créés une seule fois ; payés par la banque,
     * ils ne s'ajoutent pas au reste à recouvrer du client.
     */
    @Transactional
    public DossierResponse transfererAuCabinet(Long dossierId, TransfertRequest requete) {
        Utilisateur responsable = utilisateurCourant.get();
        if (responsable.getRole() != RoleUtilisateur.RESPONSABLE_SERVICE) {
            throw new ForbiddenException("Seul le Responsable Service peut transférer un dossier au cabinet");
        }
        Dossier dossier = dossierService.dossierLisible(dossierId, responsable);
        if (dossier.getStatut().estCloture()) {
            throw new BusinessException("Un dossier clôturé ne peut pas être transféré");
        }
        if (dossier.getCabinet() != null || dossier.getStatut() == StatutDossier.CONTENTIEUX_CABINET) {
            throw new BusinessException("Ce dossier est déjà confié à un cabinet");
        }
        String justification = requete.justification() == null ? null : requete.justification().trim();
        if (justification != null && justification.isBlank()) {
            justification = null;
        }
        if (dossier.getStatut() != StatutDossier.AMIABLE_RELANCE_2
                && (justification == null || justification.isBlank())) {
            throw new BusinessException("Une justification est obligatoire pour un transfert forcé");
        }
        if (fraisRepository.existsByDossierIdAndTypeFrais(dossierId, TypeFrais.HONORAIRES_AVOCAT)) {
            throw new BusinessException("Les honoraires de ce dossier ont déjà été créés");
        }
        StatutDossier ancienStatut = dossier.getStatut();
        BigDecimal ancienMontantRestant = dossier.getMontantRestant();
        CabinetAvocat cabinet = cabinetRepository.findById(requete.cabinetId())
                .orElseThrow(() -> new NotFoundException("Cabinet d'avocats introuvable"));
        BigDecimal honoraires = parametreService.reglesProcedure().honoraires(dossier);

        dossier.setCabinet(cabinet);
        dossier.setStatut(StatutDossier.CONTENTIEUX_CABINET);
        dossier.setJustificationTransfert(justification);
        ActionProcedure action = enregistrerAction(dossier, TypeAction.TRANSFERT_CABINET, responsable,
                "Transfert au cabinet : " + cabinet.getNomCabinet()
                        + (justification != null && !justification.isBlank()
                        ? " – justification : " + justification : ""));
        Frais frais = ajouterFrais(dossier, TypeFrais.HONORAIRES_AVOCAT, honoraires, false);
        dossierService.recalculerMontantRestant(dossier);
        auditService.enregistrer(responsable, "TRANSFERT_CABINET", "Dossier", dossierId,
                dossier.getNumeroDossier() + ": transfert du statut " + ancienStatut + " à "
                        + dossier.getStatut() + ", cabinet " + cabinet.getNomCabinet() + " (id="
                        + cabinet.getId() + "), action " + action.getId() + ", frais " + frais.getId()
                        + " HONORAIRES_AVOCAT de " + Formats.montant(honoraires)
                        + " à la charge de la banque, solde " + Formats.montant(ancienMontantRestant)
                        + " -> " + Formats.montant(dossier.getMontantRestant())
                        + (justification != null && !justification.isBlank()
                        ? ", justification: " + justification : ""));
        return dossierService.reponse(dossier);
    }

    /** Alias conservé pour les appelants existants. */
    @Transactional
    public DossierResponse transferer(Long dossierId, TransfertRequest requete) {
        return transfererAuCabinet(dossierId, requete);
    }

    private ActionProcedure enregistrerAction(Dossier dossier, TypeAction type, Utilisateur auteur, String commentaire) {
        ActionProcedure action = new ActionProcedure();
        action.setDossier(dossier);
        action.setTypeAction(type);
        action.setAuteur(auteur);
        action.setCommentaire(commentaire);
        return actionRepository.save(action);
    }

    private Frais ajouterFrais(Dossier dossier, TypeFrais type, BigDecimal montant, boolean chargeClient) {
        Frais frais = new Frais();
        frais.setDossier(dossier);
        frais.setTypeFrais(type);
        frais.setMontant(montant);
        frais.setChargeClient(chargeClient);
        return fraisRepository.save(frais);
    }

    /** Caractéristiques de la relance à déclencher (1 ou 2). */
    private record Relance(int numero, TypeAction typeAction, StatutDossier nouveauStatut, TypeFrais typeFrais,
                           BigDecimal frais, LocalDate dateLimite, int delai, String moyen) {
    }
}
