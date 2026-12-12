package ma.emsi.casebridge.backend.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import ma.emsi.casebridge.backend.enums.RoleUtilisateur;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

/**
 * Trace horodatée d'une action sensible : qui a fait quoi, sur quel élément, et quand (US-02).
 */
@Entity
@Getter
@Setter
@NoArgsConstructor
public class JournalAudit {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private LocalDateTime dateAction;

    /** Code de l'action, par exemple CREATION_DOSSIER. */
    @Column(nullable = false)
    private String action;

    /** Type d'élément concerné, par exemple Dossier. */
    @Column(nullable = false)
    private String entite;

    private Long entiteId;

    @Column(length = 2000)
    private String details;

    @ManyToOne
    @JoinColumn(name = "utilisateur_id")
    private Utilisateur utilisateur;

    @Column(name = "nom_auteur")
    private String nomAuteur;

    @Column(name = "email_auteur")
    private String emailAuteur;

    @Enumerated(EnumType.STRING)
    @Column(name = "role_auteur")
    private RoleUtilisateur roleAuteur;
}
