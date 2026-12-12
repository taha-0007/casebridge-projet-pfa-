package ma.emsi.casebridge.backend.service;

import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.CabinetRequest;
import ma.emsi.casebridge.backend.dto.CabinetResponse;
import ma.emsi.casebridge.backend.entity.CabinetAvocat;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.exception.ConflictException;
import ma.emsi.casebridge.backend.exception.NotFoundException;
import ma.emsi.casebridge.backend.repository.CabinetAvocatRepository;
import ma.emsi.casebridge.backend.repository.DossierRepository;
import ma.emsi.casebridge.backend.repository.UtilisateurRepository;
import ma.emsi.casebridge.backend.security.UtilisateurCourant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/**
 * Gestion des cabinets d'avocats partenaires par l'Administrateur (US-16).
 */
@Service
@RequiredArgsConstructor
public class CabinetService {

    private final CabinetAvocatRepository cabinetRepository;
    private final UtilisateurRepository utilisateurRepository;
    private final DossierRepository dossierRepository;
    private final AuditService auditService;
    private final UtilisateurCourant utilisateurCourant;

    @Transactional(readOnly = true)
    public List<CabinetResponse> lister() {
        return cabinetRepository.findAllByOrderByNomCabinetAsc().stream().map(this::versReponse).toList();
    }

    @Transactional
    public CabinetResponse creer(CabinetRequest requete) {
        Utilisateur admin = utilisateurCourant.get();
        String nom = requete.nomCabinet().trim();
        if (cabinetRepository.existsByNomCabinetIgnoreCase(nom)) {
            throw new ConflictException("Un cabinet porte déjà ce nom");
        }
        CabinetAvocat cabinet = new CabinetAvocat();
        cabinet.setNomCabinet(nom);
        cabinet.setVille(requete.ville().trim());
        cabinetRepository.save(cabinet);
        auditService.enregistrer(admin, "CREATION_CABINET", "CabinetAvocat", cabinet.getId(),
                "Création du cabinet " + nom + " à " + cabinet.getVille());
        return versReponse(cabinet);
    }

    @Transactional
    public CabinetResponse modifier(Long id, CabinetRequest requete) {
        Utilisateur admin = utilisateurCourant.get();
        CabinetAvocat cabinet = trouver(id);
        String ancienNom = cabinet.getNomCabinet();
        String ancienneVille = cabinet.getVille();
        String nom = requete.nomCabinet().trim();
        if (cabinetRepository.existsByNomCabinetIgnoreCaseAndIdNot(nom, id)) {
            throw new ConflictException("Un autre cabinet porte déjà ce nom");
        }
        cabinet.setNomCabinet(nom);
        cabinet.setVille(requete.ville().trim());
        auditService.enregistrer(admin, "MODIFICATION_CABINET", "CabinetAvocat", id,
                "Cabinet " + id + " modifié: nom '" + ancienNom + "' -> '" + cabinet.getNomCabinet()
                        + "', ville '" + ancienneVille + "' -> '" + cabinet.getVille() + "'");
        return versReponse(cabinet);
    }

    /** Un cabinet qui a des avocats ou des dossiers ne peut pas être supprimé. */
    @Transactional
    public void supprimer(Long id) {
        Utilisateur admin = utilisateurCourant.get();
        CabinetAvocat cabinet = trouver(id);
        if (utilisateurRepository.countByCabinetId(id) > 0 || dossierRepository.countByCabinetId(id) > 0) {
            throw new ConflictException("Impossible de supprimer ce cabinet : des avocats ou des dossiers y sont rattachés");
        }
        cabinetRepository.delete(cabinet);
        auditService.enregistrer(admin, "SUPPRESSION_CABINET", "CabinetAvocat", id,
                "Suppression du cabinet " + cabinet.getNomCabinet() + " à " + cabinet.getVille());
    }

    private CabinetAvocat trouver(Long id) {
        return cabinetRepository.findById(id).orElseThrow(() -> new NotFoundException("Cabinet introuvable"));
    }

    private CabinetResponse versReponse(CabinetAvocat cabinet) {
        return CabinetResponse.from(cabinet,
                utilisateurRepository.countByCabinetId(cabinet.getId()),
                dossierRepository.countByCabinetId(cabinet.getId()));
    }
}
