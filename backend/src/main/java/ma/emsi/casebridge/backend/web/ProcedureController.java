package ma.emsi.casebridge.backend.web;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.ActionProcedureRequest;
import ma.emsi.casebridge.backend.dto.ActionProcedureResponse;
import ma.emsi.casebridge.backend.dto.DossierResponse;
import ma.emsi.casebridge.backend.dto.FraisManuelRequest;
import ma.emsi.casebridge.backend.dto.FraisResponse;
import ma.emsi.casebridge.backend.dto.NoteAgentRequest;
import ma.emsi.casebridge.backend.dto.TransfertRequest;
import ma.emsi.casebridge.backend.service.ProcedureService;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** US-06 (relances), US-08 (transfert au cabinet), historique horodaté et frais d'un dossier. */
@RestController
@RequestMapping("/api/dossiers/{id}")
@RequiredArgsConstructor
public class ProcedureController {

    private final ProcedureService procedureService;

    @GetMapping("/actions")
    public List<ActionProcedureResponse> actions(@PathVariable("id") Long id) {
        return procedureService.listerActions(id);
    }

    @PostMapping("/notes")
    @ResponseStatus(HttpStatus.CREATED)
    public ActionProcedureResponse ajouterNote(@PathVariable("id") Long id,
                                               @Valid @RequestBody NoteAgentRequest requete) {
        return procedureService.ajouterNote(id, requete.commentaire());
    }

    @PostMapping("/actions")
    public ActionProcedureResponse ajouterAction(@PathVariable("id") Long id,
                                                 @Valid @RequestBody ActionProcedureRequest requete) {
        return procedureService.ajouterAction(id, requete);
    }

    @GetMapping("/frais")
    public List<FraisResponse> frais(@PathVariable("id") Long id) {
        return procedureService.listerFrais(id);
    }

    @PostMapping("/frais")
    @ResponseStatus(HttpStatus.CREATED)
    public FraisResponse ajouterFrais(@PathVariable("id") Long id,
                                     @Valid @RequestBody FraisManuelRequest requete) {
        return procedureService.ajouterFrais(id, requete);
    }

    /** Relance suivante (1 puis 2), réservée à l'agent en charge du dossier. */
    @PostMapping("/relances")
    public DossierResponse relancer(@PathVariable("id") Long id) {
        return procedureService.relancer(id);
    }

    @PostMapping("/relances/1")
    public DossierResponse declencherRelance1(@PathVariable("id") Long id) {
        return procedureService.declencherRelance1(id);
    }

    @PostMapping("/relances/2")
    public DossierResponse declencherRelance2(@PathVariable("id") Long id) {
        return procedureService.declencherRelance2(id);
    }

    @PostMapping("/relances/annulation")
    public DossierResponse annulerRelance(@PathVariable("id") Long id) {
        return procedureService.annulerRelance(id);
    }

    /** Passage au contentieux, réservé au Responsable Service. */
    @PostMapping("/transfert")
    public DossierResponse transferer(@PathVariable("id") Long id, @Valid @RequestBody TransfertRequest requete) {
        return procedureService.transfererAuCabinet(id, requete);
    }
}
