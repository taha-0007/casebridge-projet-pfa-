package ma.emsi.casebridge.backend.service;

import ma.emsi.casebridge.backend.dto.JournalAuditResponse;
import ma.emsi.casebridge.backend.entity.JournalAudit;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.enums.RoleUtilisateur;
import ma.emsi.casebridge.backend.repository.JournalAuditRepository;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;

class AuditServiceTest {

    @Test
    void enregistrerPersistsAuthorActionTargetAndDetails() {
        JournalAuditRepository repository = mock(JournalAuditRepository.class);
        AuditService service = new AuditService(repository);
        Utilisateur auteur = new Utilisateur();
        auteur.setId(7L);
        auteur.setNom("Amine");
        auteur.setEmail("amine@example.test");
        auteur.setRole(RoleUtilisateur.AGENT_RECOUVREMENT);

        service.enregistrer(auteur, "MODIFICATION_CLIENT", "Client", 42L, "Client mis à jour");

        ArgumentCaptor<JournalAudit> captor = ArgumentCaptor.forClass(JournalAudit.class);
        verify(repository).save(captor.capture());
        JournalAudit audit = captor.getValue();
        assertSame(auteur, audit.getUtilisateur());
        assertEquals("MODIFICATION_CLIENT", audit.getAction());
        assertEquals("Client", audit.getEntite());
        assertEquals(42L, audit.getEntiteId());
        assertEquals("Amine", audit.getNomAuteur());
        assertEquals("amine@example.test", audit.getEmailAuteur());
        assertEquals(RoleUtilisateur.AGENT_RECOUVREMENT, audit.getRoleAuteur());
        org.junit.jupiter.api.Assertions.assertTrue(audit.getDetails().contains(
                "Auteur: Amine (id=7, email=amine@example.test, rôle=AGENT_RECOUVREMENT)"));
        org.junit.jupiter.api.Assertions.assertTrue(audit.getDetails().endsWith("Client mis à jour"));
    }

    @Test
    void enregistrerRejectsMissingAuthor() {
        AuditService service = new AuditService(mock(JournalAuditRepository.class));

        assertThrows(NullPointerException.class,
                () -> service.enregistrer(null, "ACTION", "Dossier", 1L, "Détails"));
    }

    @Test
    void auditResponseUsesAuthorSnapshotAfterAccountChanges() {
        Utilisateur auteur = new Utilisateur();
        auteur.setNom("Nom actuel");
        auteur.setEmail("actuel@example.test");
        auteur.setRole(RoleUtilisateur.ADMIN);
        JournalAudit audit = new JournalAudit();
        audit.setUtilisateur(auteur);
        audit.setNomAuteur("Nom historique");
        audit.setEmailAuteur("historique@example.test");
        audit.setRoleAuteur(RoleUtilisateur.RESPONSABLE_SERVICE);

        JournalAuditResponse response = JournalAuditResponse.from(audit);

        assertEquals("Nom historique", response.utilisateurNom());
        assertEquals("historique@example.test", response.utilisateurEmail());
        assertEquals(RoleUtilisateur.RESPONSABLE_SERVICE, response.utilisateurRole());
    }
}
