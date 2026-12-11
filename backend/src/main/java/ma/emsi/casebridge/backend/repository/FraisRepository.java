package ma.emsi.casebridge.backend.repository;

import ma.emsi.casebridge.backend.entity.Frais;
import ma.emsi.casebridge.backend.enums.TypeFrais;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.util.Collection;
import java.util.List;

public interface FraisRepository extends JpaRepository<Frais, Long> {

    List<Frais> findByDossierIdOrderByDateFraisDesc(Long dossierId);

    List<Frais> findByDossierIdInOrderByDateFraisDesc(Collection<Long> dossierIds);

    /** Sert à garantir que les honoraires de l'avocat ne sont créés qu'une seule fois par dossier. */
    boolean existsByDossierIdAndTypeFrais(Long dossierId, TypeFrais typeFrais);

    /** Somme des frais à la charge du client (null s'il n'y en a aucun). */
    @Query("select sum(f.montant) from Frais f where f.dossier.id = :dossierId and f.chargeClient = true")
    BigDecimal totalFraisClient(@Param("dossierId") Long dossierId);
}
