package ma.emsi.casebridge.backend.dto;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Transfert d'un dossier à un cabinet d'avocats (US-08). */
public record TransfertRequest(
        @NotNull(message = "Le cabinet d'avocats est obligatoire")
        Long cabinetId,

        @Size(max = 1000, message = "La justification ne doit pas dépasser 1000 caractères")
        String justification) {
}
