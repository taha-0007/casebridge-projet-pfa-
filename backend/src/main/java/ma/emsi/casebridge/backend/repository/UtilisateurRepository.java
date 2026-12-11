package ma.emsi.casebridge.backend.repository;

import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.enums.RoleUtilisateur;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UtilisateurRepository extends JpaRepository<Utilisateur, Long> {

    Optional<Utilisateur> findByEmail(String email);

    boolean existsByEmail(String email);

    boolean existsByEmailAndIdNot(String email, Long id);

    List<Utilisateur> findAllByOrderByNomAsc();

    List<Utilisateur> findByRoleAndActifTrueOrderByNomAsc(RoleUtilisateur role);

    List<Utilisateur> findByRoleAndActifTrueAndCabinetIdOrderByNomAsc(RoleUtilisateur role, Long cabinetId);

    long countByCabinetId(Long cabinetId);
}
