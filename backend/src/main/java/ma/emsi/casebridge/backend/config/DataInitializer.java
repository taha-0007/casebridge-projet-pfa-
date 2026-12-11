package ma.emsi.casebridge.backend.config;

import lombok.extern.slf4j.Slf4j;
import ma.emsi.casebridge.backend.entity.CabinetAvocat;
import ma.emsi.casebridge.backend.entity.Client;
import ma.emsi.casebridge.backend.entity.Dossier;
import ma.emsi.casebridge.backend.entity.Garantie;
import ma.emsi.casebridge.backend.entity.Parametre;
import ma.emsi.casebridge.backend.entity.Utilisateur;
import ma.emsi.casebridge.backend.enums.RoleUtilisateur;
import ma.emsi.casebridge.backend.enums.StatutDossier;
import ma.emsi.casebridge.backend.enums.TypeClient;
import ma.emsi.casebridge.backend.enums.TypeGarantie;
import ma.emsi.casebridge.backend.repository.CabinetAvocatRepository;
import ma.emsi.casebridge.backend.repository.ClientRepository;
import ma.emsi.casebridge.backend.repository.DossierRepository;
import ma.emsi.casebridge.backend.repository.GarantieRepository;
import ma.emsi.casebridge.backend.repository.ParametreRepository;
import ma.emsi.casebridge.backend.repository.UtilisateurRepository;
import ma.emsi.casebridge.backend.service.DossierService;
import ma.emsi.casebridge.backend.service.ParametreService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Au démarrage : crée les paramètres par défaut (frais fixes, taux, délais) s'ils manquent,
 * puis, si la base n'a encore aucun compte, le premier Administrateur et les données de démonstration.
 * Les données fictives sont décrites dans DEMO.md, à la racine du projet.
 */
@Slf4j
@Component
public class DataInitializer implements CommandLineRunner {

    private final ParametreRepository parametreRepository;
    private final UtilisateurRepository utilisateurRepository;
    private final CabinetAvocatRepository cabinetRepository;
    private final ClientRepository clientRepository;
    private final DossierRepository dossierRepository;
    private final GarantieRepository garantieRepository;
    private final DossierService dossierService;
    private final PasswordEncoder passwordEncoder;
    private final boolean demoActive;
    private final String emailAdmin;
    private final String motDePasseAdmin;

    public DataInitializer(ParametreRepository parametreRepository,
                           UtilisateurRepository utilisateurRepository,
                           CabinetAvocatRepository cabinetRepository,
                           ClientRepository clientRepository,
                           DossierRepository dossierRepository,
                           GarantieRepository garantieRepository,
                           DossierService dossierService,
                           PasswordEncoder passwordEncoder,
                           @Value("${casebridge.demo.enabled:false}") boolean demoActive,
                           @Value("${casebridge.admin.email}") String emailAdmin,
                           @Value("${casebridge.admin.password}") String motDePasseAdmin) {
        this.parametreRepository = parametreRepository;
        this.utilisateurRepository = utilisateurRepository;
        this.cabinetRepository = cabinetRepository;
        this.clientRepository = clientRepository;
        this.dossierRepository = dossierRepository;
        this.garantieRepository = garantieRepository;
        this.dossierService = dossierService;
        this.passwordEncoder = passwordEncoder;
        this.demoActive = demoActive;
        this.emailAdmin = emailAdmin;
        this.motDePasseAdmin = motDePasseAdmin;
    }

    @Override
    @Transactional
    public void run(String... args) {
        initialiserParametres();
        if (utilisateurRepository.count() > 0) {
            return;
        }
        creerCompte("Administrateur CaseBridge", emailAdmin, motDePasseAdmin, RoleUtilisateur.ADMIN, null);
        log.info("Premier compte administrateur créé : {}", emailAdmin);
        if (demoActive) {
            creerDonneesDemo();
            log.info("Données de démonstration créées (voir DEMO.md)");
        }
    }

    /** Valeurs fictives modifiables plus tard par l'Admin (décision validée n°6). */
    private void initialiserParametres() {
        Map<String, String> valeursParDefaut = new LinkedHashMap<>();
        valeursParDefaut.put(ParametreService.FRAIS_LETTRE_SIMPLE, "50.00");
        valeursParDefaut.put(ParametreService.FRAIS_LETTRE_AR, "100.00");
        valeursParDefaut.put(ParametreService.FRAIS_HUISSIER, "300.00");
        valeursParDefaut.put(ParametreService.TAUX_HONORAIRES, "0.10");
        valeursParDefaut.put(ParametreService.DELAI_RELANCE_1, "7");
        valeursParDefaut.put(ParametreService.DELAI_RELANCE_2, "15");
        valeursParDefaut.forEach((cle, valeur) -> {
            if (parametreRepository.findByCle(cle).isEmpty()) {
                Parametre parametre = new Parametre();
                parametre.setCle(cle);
                parametre.setValeur(new BigDecimal(valeur));
                parametreRepository.save(parametre);
            }
        });
    }

    private void creerDonneesDemo() {
        CabinetAvocat alaoui = creerCabinet("Cabinet Alaoui & Associés", "Casablanca");
        creerCabinet("Cabinet Benjelloun Avocats", "Rabat");

        Utilisateur agent1 = creerCompteDemo("Yassine El Idrissi", "agent", RoleUtilisateur.AGENT_RECOUVREMENT, null);
        Utilisateur agent2 = creerCompteDemo("Salma Bennani", "agent2", RoleUtilisateur.AGENT_RECOUVREMENT, null);
        creerCompteDemo("Nadia Berrada", "recouvrement", RoleUtilisateur.RESPONSABLE_RECOUVREMENT, null);
        creerCompteDemo("Hicham Tazi", "service", RoleUtilisateur.RESPONSABLE_SERVICE, null);
        creerCompteDemo("Leila Chraibi", "controleur", RoleUtilisateur.CONTROLEUR_FINANCIER, null);
        creerCompteDemo("Me Karim Alaoui", "avocat", RoleUtilisateur.AVOCAT, alaoui);

        Client atlas = creerClient("Atlas Distribution SARL", "001525487000032", TypeClient.PERSONNE_MORALE);
        Client amrani = creerClient("Mohamed Amrani", "BE123456", TypeClient.PERSONNE_PHYSIQUE);
        Client ouazzani = creerClient("Fatima Zahra Ouazzani", "AB987654", TypeClient.PERSONNE_PHYSIQUE);

        LocalDate aujourdhui = LocalDate.now();
        Dossier dossierAtlas = creerDossier(atlas, "250000.00", aujourdhui.minusDays(20), agent1);
        creerGarantie(dossierAtlas, TypeGarantie.NANTISSEMENT_FONDS_COMMERCE, "400000.00",
                "Fonds de commerce de l'entrepôt de Aïn Sebaâ");
        Dossier dossierAmrani = creerDossier(amrani, "45000.00", aujourdhui.minusDays(10), agent1);
        creerGarantie(dossierAmrani, TypeGarantie.DOMICILIATION_SALAIRE, "45000.00",
                "Salaire domicilié à l'agence Maârif");
        creerDossier(ouazzani, "18500.00", aujourdhui.minusDays(3), agent2);
    }

    /**
     * Règle des comptes de démonstration : email « préfixe@gmail.com » et mot de passe « préfixe123 »
     * (exemple : service@gmail.com / service123). Comptes fictifs, réservés à la démonstration.
     */
    private Utilisateur creerCompteDemo(String nom, String prefixe, RoleUtilisateur role, CabinetAvocat cabinet) {
        return creerCompte(nom, prefixe + "@gmail.com", prefixe + "123", role, cabinet);
    }

    private Utilisateur creerCompte(String nom, String email, String motDePasse, RoleUtilisateur role,
                                    CabinetAvocat cabinet) {
        Utilisateur utilisateur = new Utilisateur();
        utilisateur.setNom(nom);
        utilisateur.setEmail(email);
        utilisateur.setRole(role);
        utilisateur.setCabinet(cabinet);
        utilisateur.setMotDePasse(passwordEncoder.encode(motDePasse));
        return utilisateurRepository.save(utilisateur);
    }

    private CabinetAvocat creerCabinet(String nom, String ville) {
        CabinetAvocat cabinet = new CabinetAvocat();
        cabinet.setNomCabinet(nom);
        cabinet.setVille(ville);
        return cabinetRepository.save(cabinet);
    }

    private Client creerClient(String nom, String identifiant, TypeClient type) {
        Client client = new Client();
        client.setNomRaisonSociale(nom);
        client.setCinOuICE(identifiant);
        client.setType(type);
        return clientRepository.save(client);
    }

    private Dossier creerDossier(Client client, String montant, LocalDate echeance, Utilisateur agent) {
        Dossier dossier = new Dossier();
        dossier.setNumeroDossier(dossierService.genererNumero());
        dossier.setClient(client);
        dossier.setMontantInitial(new BigDecimal(montant));
        dossier.setMontantRestant(new BigDecimal(montant));
        dossier.setDateEcheance(echeance);
        dossier.setStatut(StatutDossier.AMIABLE);
        dossier.setAgent(agent);
        return dossierRepository.save(dossier);
    }

    private void creerGarantie(Dossier dossier, TypeGarantie type, String valeur, String description) {
        Garantie garantie = new Garantie();
        garantie.setDossier(dossier);
        garantie.setType(type);
        garantie.setValeurEstimee(new BigDecimal(valeur));
        garantie.setDescription(description);
        garantieRepository.save(garantie);
    }
}
