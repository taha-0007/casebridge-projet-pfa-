package ma.emsi.casebridge.backend.dto;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import ma.emsi.casebridge.backend.enums.TypeFrais;

import java.math.BigDecimal;

/** Frais ajouté manuellement à un dossier par son Agent ou un Avocat du cabinet concerné. */
public record FraisManuelRequest(
        @NotNull(message = "Le type de frais est obligatoire")
        TypeFrais typeFrais,

        @NotNull(message = "Le montant est obligatoire")
        @DecimalMin(value = "0.01", message = "Le montant doit être supérieur à zéro")
        @Digits(integer = 13, fraction = 2, message = "Montant invalide (2 décimales au maximum)")
        BigDecimal montant,

        boolean chargeClient) {
}
