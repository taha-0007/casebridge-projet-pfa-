package ma.emsi.casebridge.backend.dto;

import ma.emsi.casebridge.backend.entity.Utilisateur;

/** Informations minimales d'un avocat actif proposées dans le sélecteur d'affectation. */
public record AvocatOptionResponse(Long id, String nom) {

    public static AvocatOptionResponse from(Utilisateur utilisateur) {
        return new AvocatOptionResponse(utilisateur.getId(), utilisateur.getNom());
    }
}
