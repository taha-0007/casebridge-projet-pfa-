package ma.emsi.casebridge.backend.web;

import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.DashboardResponsableResponse;
import ma.emsi.casebridge.backend.dto.DashboardStatsResponse;
import ma.emsi.casebridge.backend.service.DashboardService;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/dashboard")
@RequiredArgsConstructor
public class DashboardController {

    private final DashboardService dashboardService;

    @GetMapping("/stats")
    public DashboardStatsResponse statistiques() {
        return dashboardService.obtenirStatistiques();
    }

    @GetMapping("/responsable")
    public DashboardResponsableResponse statistiquesResponsable() {
        return dashboardService.obtenirStatistiquesResponsable();
    }
}
