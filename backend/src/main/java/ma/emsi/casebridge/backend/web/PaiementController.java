package ma.emsi.casebridge.backend.web;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.PaiementRequest;
import ma.emsi.casebridge.backend.dto.PaiementResponse;
import ma.emsi.casebridge.backend.dto.RefusPaiementRequest;
import ma.emsi.casebridge.backend.service.PaiementService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** US-07 (saisie des paiements par l'Agent) et US-12 (contrôle par le Contrôleur financier). */
@RestController
@RequiredArgsConstructor
public class PaiementController {

    private final PaiementService paiementService;

    @GetMapping("/api/dossiers/{id}/paiements")
    public List<PaiementResponse> listerParDossier(@PathVariable("id") Long id) {
        return paiementService.listerParDossier(id);
    }

    @PostMapping("/api/dossiers/{id}/paiements")
    @ResponseStatus(HttpStatus.CREATED)
    public PaiementResponse saisir(@PathVariable("id") Long id, @Valid @RequestBody PaiementRequest requete) {
        return paiementService.saisir(id, requete);
    }

    @PutMapping("/api/paiements/{id}")
    public PaiementResponse modifier(@PathVariable("id") Long id, @Valid @RequestBody PaiementRequest requete) {
        return paiementService.modifierPaiement(id, requete);
    }

    @GetMapping("/api/paiements/en-attente")
    public List<PaiementResponse> enAttente() {
        return paiementService.listerEnAttente();
    }

    @PutMapping("/api/paiements/{id}/validation")
    public PaiementResponse valider(@PathVariable("id") Long id) {
        return paiementService.validerPaiement(id);
    }

    @PostMapping("/api/paiements/{id}/refus")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void refuser(@PathVariable("id") Long id, @Valid @RequestBody RefusPaiementRequest requete) {
        paiementService.refuser(id, requete);
    }
}
