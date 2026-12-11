package ma.emsi.casebridge.backend.dto;

import jakarta.validation.constraints.NotNull;

/** Avocat du cabinet à affecter au dossier. */
public record AffectationAvocatRequest(
        @NotNull(message = "L'avocat est obligatoire")
        Long avocatId) {
}
