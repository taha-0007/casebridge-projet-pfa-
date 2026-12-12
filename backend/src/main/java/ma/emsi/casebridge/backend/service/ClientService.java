package ma.emsi.casebridge.backend.service;

import lombok.RequiredArgsConstructor;
import ma.emsi.casebridge.backend.dto.ClientRequest;
import ma.emsi.casebridge.backend.dto.ClientResponse;
import ma.emsi.casebridge.backend.entity.Client;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.enums.TypeClient;
import ma.emsi.casebridge.backend.exception.BusinessException;
import ma.emsi.casebridge.backend.exception.ConflictException;
import ma.emsi.casebridge.backend.exception.NotFoundException;
import ma.emsi.casebridge.backend.repository.ClientRepository;
import ma.emsi.casebridge.backend.repository.DossierRepository;
import ma.emsi.casebridge.backend.security.UtilisateurCourant;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

/**
 * Fiches clients débiteurs créées par l'Agent de recouvrement (US-03).
 */
@Service
@RequiredArgsConstructor
public class ClientService {

    /** CIN marocaine : 1 ou 2 lettres suivies de chiffres, par exemple BE123456. */
    private static final Pattern FORMAT_CIN = Pattern.compile("^[A-Z]{1,2}[0-9]{1,7}$");
    /** ICE : identifiant commun de l'entreprise, 15 chiffres. */
    private static final Pattern FORMAT_ICE = Pattern.compile("^[0-9]{15}$");

    private final ClientRepository clientRepository;
    private final DossierRepository dossierRepository;
    private final AuditService auditService;
    private final UtilisateurCourant utilisateurCourant;

    @Transactional(readOnly = true)
    public List<ClientResponse> lister() {
        return clientRepository.findAllByOrderByNomRaisonSocialeAsc().stream().map(this::versReponse).toList();
    }

    @Transactional(readOnly = true)
    public ClientResponse obtenir(Long id) {
        return versReponse(trouver(id));
    }

    @Transactional
    public ClientResponse creer(ClientRequest requete) {
        Utilisateur agent = utilisateurCourant.get();
        String identifiant = verifierIdentifiant(requete.type(), requete.cinOuICE());
        if (clientRepository.existsByCinOuICE(identifiant)) {
            throw new ConflictException("Un client existe déjà avec ce " + libelleIdentifiant(requete.type()));
        }
        Client client = new Client();
        client.setNomRaisonSociale(requete.nomRaisonSociale().trim());
        client.setCinOuICE(identifiant);
        client.setType(requete.type());
        clientRepository.save(client);
        auditService.enregistrer(agent, "CREATION_CLIENT", "Client", client.getId(),
                "Client créé: " + client.getNomRaisonSociale() + ", type " + client.getType()
                        + ", identifiant " + masquer(identifiant));
        return versReponse(client);
    }

    @Transactional
    public ClientResponse modifier(Long id, ClientRequest requete) {
        Utilisateur agent = utilisateurCourant.get();
        Client client = trouver(id);
        String identifiant = verifierIdentifiant(requete.type(), requete.cinOuICE());
        if (clientRepository.existsByCinOuICEAndIdNot(identifiant, id)) {
            throw new ConflictException("Un autre client a déjà ce " + libelleIdentifiant(requete.type()));
        }
        String ancienNom = client.getNomRaisonSociale();
        String ancienIdentifiant = client.getCinOuICE();
        TypeClient ancienType = client.getType();
        client.setNomRaisonSociale(requete.nomRaisonSociale().trim());
        client.setCinOuICE(identifiant);
        client.setType(requete.type());
        auditService.enregistrer(agent, "MODIFICATION_CLIENT", "Client", id,
                "Client " + id + " modifié: nom '" + ancienNom + "' -> '" + client.getNomRaisonSociale()
                        + "', type " + ancienType + " -> " + client.getType()
                        + ", identifiant " + masquer(ancienIdentifiant) + " -> " + masquer(identifiant));
        return versReponse(client);
    }

    private Client trouver(Long id) {
        return clientRepository.findById(id).orElseThrow(() -> new NotFoundException("Client introuvable"));
    }

    /** Normalise l'identifiant (majuscules, sans espaces) et vérifie son format selon le type de client. */
    private static String verifierIdentifiant(TypeClient type, String saisie) {
        String identifiant = saisie.replaceAll("\\s", "").toUpperCase(Locale.ROOT);
        if (type == TypeClient.PERSONNE_PHYSIQUE && !FORMAT_CIN.matcher(identifiant).matches()) {
            throw new BusinessException("CIN invalide : 1 ou 2 lettres suivies de chiffres (exemple : BE123456)");
        }
        if (type == TypeClient.PERSONNE_MORALE && !FORMAT_ICE.matcher(identifiant).matches()) {
            throw new BusinessException("ICE invalide : il doit contenir exactement 15 chiffres");
        }
        return identifiant;
    }

    private static String libelleIdentifiant(TypeClient type) {
        return type == TypeClient.PERSONNE_MORALE ? "ICE" : "CIN";
    }

    private static String masquer(String identifiant) {
        return "*".repeat(Math.max(0, identifiant.length() - 4))
                + identifiant.substring(Math.max(0, identifiant.length() - 4));
    }

    private ClientResponse versReponse(Client client) {
        return ClientResponse.from(client, dossierRepository.countByClientId(client.getId()));
    }
}
