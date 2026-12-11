/** Libellés et petites fonctions d'affichage partagés par les écrans. */

export const ROLES = {
  ADMIN: 'Administrateur',
  RESPONSABLE_SERVICE: 'Responsable Service Recouvrement',
  RESPONSABLE_RECOUVREMENT: 'Responsable Recouvrement',
  AGENT_RECOUVREMENT: 'Agent de recouvrement',
  CONTROLEUR_FINANCIER: 'Contrôleur financier',
  AVOCAT: 'Avocat (cabinet)',
}

/** Profils internes de la banque qui travaillent sur les données métier (l'Administrateur n'y a pas accès). */
export const PROFILS_METIER = [
  'RESPONSABLE_SERVICE',
  'RESPONSABLE_RECOUVREMENT',
  'AGENT_RECOUVREMENT',
  'CONTROLEUR_FINANCIER',
]

export const TYPES_CLIENT = {
  PERSONNE_PHYSIQUE: 'Personne physique',
  PERSONNE_MORALE: 'Personne morale',
}

/** Statuts du dossier, dans l'ordre du cycle de vie, avec la couleur de leur pastille. */
export const STATUTS_DOSSIER = {
  AMIABLE: { label: 'Amiable', color: 'info' },
  AMIABLE_RELANCE_1: { label: 'Amiable – relance 1', color: 'info' },
  AMIABLE_RELANCE_2: { label: 'Amiable – relance 2', color: 'warning' },
  CONTENTIEUX_CABINET: { label: 'Contentieux – cabinet', color: 'secondary' },
  CONTENTIEUX_JUSTICE: { label: 'Contentieux – justice', color: 'error' },
  CLOTURE_SOLDE: { label: 'Clôturé – soldé', color: 'success' },
  CLOTURE_IRRECOUVRABLE: { label: 'Clôturé – irrécouvrable', color: 'default' },
}

export const estCloture = (statut) => statut?.startsWith('CLOTURE')

export const TYPES_GARANTIE = {
  HYPOTHEQUE: 'Hypothèque',
  DOMICILIATION_SALAIRE: 'Domiciliation de salaire',
  ASSURANCE_CREDIT: 'Assurance crédit',
  NANTISSEMENT_PARTS_SOCIALES: 'Nantissement de parts sociales',
  NANTISSEMENT_FONDS_COMMERCE: 'Nantissement de fonds de commerce',
}

export const ACTIONS_AUDIT = {
  CONNEXION: 'Connexion',
  CREATION_UTILISATEUR: "Création d'utilisateur",
  MODIFICATION_UTILISATEUR: "Modification d'utilisateur",
  ACTIVATION_UTILISATEUR: 'Activation de compte',
  DESACTIVATION_UTILISATEUR: 'Désactivation de compte',
  CREATION_CABINET: 'Création de cabinet',
  MODIFICATION_CABINET: 'Modification de cabinet',
  SUPPRESSION_CABINET: 'Suppression de cabinet',
  CREATION_CLIENT: 'Création de client',
  MODIFICATION_CLIENT: 'Modification de client',
  CREATION_DOSSIER: 'Création de dossier',
  MODIFICATION_DOSSIER: 'Modification de dossier',
  AFFECTATION_AGENT: 'Affectation à un agent',
  AJOUT_GARANTIE: 'Ajout de garantie',
  SUPPRESSION_GARANTIE: 'Suppression de garantie',
  RELANCE_DOSSIER: 'Relance du client',
  SAISIE_PAIEMENT: 'Saisie de paiement',
  VALIDATION_PAIEMENT: 'Validation de paiement',
  REFUS_PAIEMENT: 'Refus de paiement',
  TRANSFERT_CABINET: 'Transfert au cabinet',
}

/** Étapes horodatées de la procédure (historique du dossier). */
export const TYPES_ACTION = {
  RELANCE_1: 'Relance 1 – lettre simple',
  RELANCE_2: 'Relance 2 – lettre recommandée AR',
  TRANSFERT_CABINET: 'Transfert au cabinet',
  RELANCE_HUISSIER: 'Relance par huissier',
  ACTION_JUSTICE: 'Action en justice',
  DECISION_TRIBUNAL: 'Décision du tribunal',
  CLOTURE: 'Clôture',
  NOTE_AGENT: 'Note de l’agent',
}

export const TYPES_FRAIS = {
  LETTRE_SIMPLE: 'Lettre simple (relance 1)',
  LETTRE_AR: 'Lettre recommandée AR (relance 2)',
  HUISSIER: 'Huissier de justice',
  HONORAIRES_AVOCAT: "Honoraires de l'avocat",
}

/** Statuts d'un paiement : saisi par l'agent, puis validé par le Contrôleur financier (principe des 4 yeux). */
export const STATUTS_PAIEMENT = {
  SAISI: { label: 'En attente de validation', color: 'warning' },
  VALIDE: { label: 'Validé', color: 'success' },
}

export const ENTITES_AUDIT = {
  Utilisateur: 'Utilisateur',
  CabinetAvocat: 'Cabinet',
  Client: 'Client',
  Dossier: 'Dossier',
}

const FORMAT_MONTANT = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'MAD',
  currencyDisplay: 'code',
})

export function formatMontant(valeur) {
  if (valeur === null || valeur === undefined || valeur === '') {
    return '—'
  }
  // Espace insécable normale entre les milliers (l'espace fine par défaut est peu visible)
  return FORMAT_MONTANT.format(Number(valeur)).replace(/ /g, ' ')
}

/** "2026-11-12" → "12/11/2026" (sans passer par Date, pour éviter tout décalage de fuseau horaire). */
export function formatDate(valeur) {
  if (!valeur) {
    return '—'
  }
  const [annee, mois, jour] = valeur.slice(0, 10).split('-')
  return `${jour}/${mois}/${annee}`
}

/** "2026-12-02T09:15:42.123" → "02/12/2026 09:15". */
export function formatDateHeure(valeur) {
  if (!valeur) {
    return '—'
  }
  return `${formatDate(valeur)} ${valeur.slice(11, 16)}`
}

/** Date du jour au format des champs date (AAAA-MM-JJ), selon l'heure locale. */
export function aujourdhui() {
  const date = new Date()
  const mois = String(date.getMonth() + 1).padStart(2, '0')
  const jour = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${mois}-${jour}`
}

/** Somme d'un champ numérique sur une liste d'objets (montants reçus de l'API sous forme de texte). */
export const somme = (liste, champ) => liste.reduce((total, element) => total + Number(element[champ] ?? 0), 0)

/**
 * Libellé et couleur du timer de la phase amiable (US-06), calculé par le serveur :
 * vert tant que la date limite de la relance n'est pas dépassée, rouge ensuite.
 */
export function decrireTimer(timer) {
  if (!timer) {
    return null
  }
  if (timer.etape === 'RELANCE_1' || timer.etape === 'RELANCE_2') {
    const relance = timer.etape === 'RELANCE_1' ? 'Relance 1' : 'Relance 2'
    if (timer.joursRestants > 0) {
      return { libelle: `${relance} dans ${timer.joursRestants} j (${formatDate(timer.dateLimite)})`, couleur: 'success' }
    }
    if (timer.joursRestants === 0) {
      return { libelle: `${relance} à faire aujourd'hui`, couleur: 'success' }
    }
    return { libelle: `${relance} en retard de ${-timer.joursRestants} j`, couleur: 'error' }
  }
  if (timer.etape === 'TRANSFERT') {
    return { libelle: 'À transférer au contentieux', couleur: 'warning' }
  }
  if (timer.etape === 'SOLDE') {
    return { libelle: 'Soldé', couleur: 'success' }
  }
  return null
}

/** Entrées du menu latéral selon le rôle (principe du moindre privilège). */
export function menuPour(role) {
  switch (role) {
    case 'ADMIN':
      return [
        { to: '/dashboard', label: 'Tableau de bord' },
        { to: '/utilisateurs', label: 'Utilisateurs' },
        { to: '/cabinets', label: "Cabinets d'avocats" },
        { to: '/audit', label: "Journal d'audit" },
      ]
    case 'AGENT_RECOUVREMENT':
      return [
        { to: '/dossiers', label: 'Mes dossiers' },
        { to: '/clients', label: 'Clients' },
      ]
    case 'AVOCAT':
      return [{ to: '/dossiers', label: 'Dossiers du cabinet' }]
    case 'RESPONSABLE_SERVICE':
      return [
        { to: '/dashboard', label: 'Tableau de bord' },
        { to: '/dossiers', label: 'Dossiers' },
        { to: '/clients', label: 'Clients' },
        { to: '/cabinets', label: "Cabinets d'avocats" },
      ]
    case 'CONTROLEUR_FINANCIER':
      return [
        { to: '/paiements', label: 'Paiements à valider' },
        { to: '/dossiers', label: 'Dossiers' },
        { to: '/clients', label: 'Clients' },
      ]
    default:
      return [
        { to: '/dossiers', label: 'Dossiers' },
        { to: '/clients', label: 'Clients' },
      ]
  }
}

/** Page d'accueil après connexion : le Contrôleur financier arrive sur sa file de validation. */
export function accueilPour(role) {
  if (role === 'ADMIN') {
    return '/dashboard'
  }
  if (role === 'RESPONSABLE_SERVICE') {
    return '/dashboard'
  }
  if (role === 'CONTROLEUR_FINANCIER') {
    return '/paiements'
  }
  return '/dossiers'
}
