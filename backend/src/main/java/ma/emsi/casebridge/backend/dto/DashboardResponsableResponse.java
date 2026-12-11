package ma.emsi.casebridge.backend.dto;

import java.math.BigDecimal;

/** Indicateurs du tableau de bord Responsable Service. */
public record DashboardResponsableResponse(
        long dossiersAmiables,
        long dossiersContentieux,
        long dossiersClotures,
        BigDecimal montantInitialTotal,
        BigDecimal montantTotalRecouvre) {
}
