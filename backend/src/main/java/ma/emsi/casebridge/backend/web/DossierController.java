package ma.emsi.casebridge.backend.web;

import jakarta.validation.Valid;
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
import ma.emsi.casebridge.backend.service.DossierService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** US-04 (dossiers), US-05 (garanties) et US-15 (affectation à un agent). */
@RestController
@RequestMapping("/api/dossiers")
@RequiredArgsConstructor
public class DossierController {

    private final DossierService dossierService;

    @GetMapping
    public List<DossierResponse> lister() {
        return dossierService.lister();
    }

    @GetMapping("/{id}")
    public DossierResponse obtenir(@PathVariable("id") Long id) {
        return dossierService.obtenir(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public DossierResponse creer(@Valid @RequestBody DossierRequest requete) {
        return dossierService.creer(requete);
    }

    @PutMapping("/{id}")
    public DossierResponse modifier(@PathVariable("id") Long id,
                                    @Valid @RequestBody DossierModificationRequest requete) {
        return dossierService.modifier(id, requete);
    }

    @PutMapping("/{id}/cloture")
    public DossierResponse cloturer(@PathVariable("id") Long id,
                                    @Valid @RequestBody ClotureRequest requete) {
        return dossierService.cloturer(id, requete);
    }

    @PutMapping("/{id}/avocat")
    public DossierResponse affecterAvocat(@PathVariable("id") Long id,
                                         @Valid @RequestBody AffectationAvocatRequest requete) {
        return dossierService.affecterAvocat(id, requete);
    }

    @GetMapping("/{id}/avocats")
    public List<AvocatOptionResponse> avocatsDisponibles(@PathVariable("id") Long id) {
        return dossierService.avocatsDisponibles(id);
    }

    @PutMapping("/{id}/agent")
    public DossierResponse affecterAgent(@PathVariable("id") Long id, @Valid @RequestBody AffectationRequest requete) {
        return dossierService.affecterAgent(id, requete);
    }

    @GetMapping("/{id}/garanties")
    public List<GarantieResponse> listerGaranties(@PathVariable("id") Long id) {
        return dossierService.listerGaranties(id);
    }

    @PostMapping("/{id}/garanties")
    @ResponseStatus(HttpStatus.CREATED)
    public GarantieResponse ajouterGarantie(@PathVariable("id") Long id, @Valid @RequestBody GarantieRequest requete) {
        return dossierService.ajouterGarantie(id, requete);
    }

    @DeleteMapping("/{id}/garanties/{garantieId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void supprimerGarantie(@PathVariable("id") Long id, @PathVariable("garantieId") Long garantieId) {
        dossierService.supprimerGarantie(id, garantieId);
    }
}
