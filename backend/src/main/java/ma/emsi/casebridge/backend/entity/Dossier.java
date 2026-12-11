package ma.emsi.casebridge.backend.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import ma.emsi.casebridge.backend.enums.StatutDossier;
import org.hibernate.annotations.CreationTimestamp;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/**
 * Dossier de recouvrement d'une créance impayée (US-04).
 * Le montant restant vaut : montant initial + frais à la charge du client − paiements validés.
 */
@Entity
@Getter
@Setter
@NoArgsConstructor
public class Dossier {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Numéro lisible, par exemple DOS-2026-0001. */
    @Column(nullable = false, unique = true)
    private String numeroDossier;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal montantInitial;

    @Column(nullable = false, precision = 15, scale = 2)
    private BigDecimal montantRestant;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private StatutDossier statut = StatutDossier.AMIABLE;

    /** Première échéance impayée : point de départ des relances J+7 et J+15. */
    @Column(nullable = false)
    private LocalDate dateEcheance;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime dateCreation;

    private LocalDateTime dateCloture;

    @Column(length = 1000)
    private String justificationCloture;

    @Column(length = 1000)
    private String justificationTransfert;

    @ManyToOne
    @JoinColumn(name = "client_id", nullable = false)
    private Client client;

    /** Agent de recouvrement en charge de la phase amiable. */
    @ManyToOne
    @JoinColumn(name = "agent_id")
    private Utilisateur agent;

    /** Cabinet d'avocats, renseigné lors du transfert en contentieux. */
    @ManyToOne
    @JoinColumn(name = "cabinet_id")
    private CabinetAvocat cabinet;

    @ManyToOne
    @JoinColumn(name = "avocat_assigne_id")
    private Utilisateur avocatAssigne;
}
