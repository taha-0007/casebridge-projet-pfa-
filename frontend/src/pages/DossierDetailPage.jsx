import { useEffect, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import api, { messageErreur } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import PageTitre from '../components/PageTitre.jsx'
import StatutChip from '../components/StatutChip.jsx'
import FraisDossier from '../components/dossier/FraisDossier.jsx'
import PaiementsDossier from '../components/dossier/PaiementsDossier.jsx'
import SuiviProcedure from '../components/dossier/SuiviProcedure.jsx'
import {
  TYPES_CLIENT,
  TYPES_GARANTIE,
  aujourdhui,
  estCloture,
  formatDate,
  formatDateHeure,
  formatMontant,
  somme,
} from '../constants.js'

function Info({ libelle, children, detail }) {
  return (
    <Box>
      <Typography variant="caption" color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.6 }}>
        {libelle}
      </Typography>
      <Typography variant="body1" sx={{ fontWeight: 600 }}>
        {children}
      </Typography>
      {detail && (
        <Typography variant="body2" color="text.secondary">
          {detail}
        </Typography>
      )}
    </Box>
  )
}

/** Ligne « libellé … montant » de la carte des montants. */
function LigneMontant({ libelle, valeur, couleur }) {
  return (
    <Box sx={{ display: 'flex', justifyContent: 'space-between', gap: 2 }}>
      <Typography variant="body2" color="text.secondary">
        {libelle}
      </Typography>
      <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap', color: couleur }}>
        {valeur}
      </Typography>
    </Box>
  )
}

/**
 * Fiche d'un dossier : informations, modification (US-04), timer et relances (US-06), paiements (US-07),
 * transfert au cabinet (US-08), affectation (US-15) et garanties (US-05).
 */
export default function DossierDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { utilisateur } = useAuth()
  const estAgent = utilisateur.role === 'AGENT_RECOUVREMENT'
  const estAvocat = utilisateur.role === 'AVOCAT'
  const estResponsableRecouvrement = utilisateur.role === 'RESPONSABLE_RECOUVREMENT'
  const estResponsableService = utilisateur.role === 'RESPONSABLE_SERVICE'

  const [dossier, setDossier] = useState(null)
  const [garanties, setGaranties] = useState([])
  const [actions, setActions] = useState([])
  const [frais, setFrais] = useState([])
  const [paiements, setPaiements] = useState([])
  const [agents, setAgents] = useState([])
  const [avocatsResultat, setAvocatsResultat] = useState(null)
  const [erreurChargement, setErreurChargement] = useState('')
  const [erreur, setErreur] = useState('')
  // Message transmis par la page précédente (ex. : « dossier créé »)
  const [succes, setSucces] = useState(location.state?.message ?? '')
  const [erreurNavigation, setErreurNavigation] = useState(location.state?.erreur ?? '')
  const [agentChoisi, setAgentChoisi] = useState('')
  const [avocatChoisi, setAvocatChoisi] = useState('')
  const [modification, setModification] = useState(null)
  const [nouvelleGarantie, setNouvelleGarantie] = useState(null)
  const [clotureFormulaire, setClotureFormulaire] = useState(null)
  const [erreurFormulaire, setErreurFormulaire] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const dossierId = dossier?.id
  const avocatAssigneId = dossier?.avocatAssigneId

  // On efface le message de l'historique pour qu'il ne réapparaisse pas si on recharge la page
  useEffect(() => {
    if (location.state?.message) {
      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location, navigate])

  // Incrémenter `version` recharge toute la fiche (après une relance, un paiement, un transfert…)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    Promise.all([
      api.get(`/dossiers/${id}`),
      api.get(`/dossiers/${id}/garanties`),
      api.get(`/dossiers/${id}/actions`),
      api.get(`/dossiers/${id}/frais`),
      api.get(`/dossiers/${id}/paiements`),
    ])
      .then(([reponseDossier, reponseGaranties, reponseActions, reponseFrais, reponsePaiements]) => {
        setDossier(reponseDossier.data)
        setGaranties(reponseGaranties.data)
        setActions(reponseActions.data)
        setFrais(reponseFrais.data)
        setPaiements(reponsePaiements.data)
      })
      .catch((err) => setErreurChargement(messageErreur(err)))
  }, [id, version])

  /** Après une action d'un des blocs de la fiche : message de succès en haut de page et rechargement. */
  const apresAction = (message) => {
    setErreur('')
    setSucces(message)
    setVersion((v) => v + 1)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  useEffect(() => {
    if (estResponsableRecouvrement) {
      api
        .get('/agents')
        .then((reponse) => setAgents(reponse.data))
        .catch((err) => setErreur(messageErreur(err)))
    }
  }, [estResponsableRecouvrement])

  useEffect(() => {
    if (!dossierId || !estAvocat || avocatAssigneId) {
      return
    }
    let actif = true
    api
      .get(`/dossiers/${id}/avocats`)
      .then((reponse) => {
        if (actif) {
          setAvocatsResultat({ dossierId: Number(id), avocats: reponse.data })
        }
      })
      .catch((err) => {
        if (actif) {
          setErreur(messageErreur(err))
        }
      })
    return () => {
      actif = false
    }
  }, [avocatAssigneId, dossierId, estAvocat, id])

  if (erreurChargement) {
    return (
      <Stack spacing={2} sx={{ alignItems: 'flex-start' }}>
        <Alert severity="error">{erreurChargement}</Alert>
        <Button onClick={() => navigate('/dossiers')}>← Retour aux dossiers</Button>
      </Stack>
    )
  }
  if (!dossier) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
        <CircularProgress />
      </Box>
    )
  }

  const cloture = estCloture(dossier.statut)
  const avocats = avocatsResultat?.dossierId === Number(id) ? avocatsResultat.avocats : []
  const chargementAvocats =
    estAvocat && !dossier.avocatAssigneId && avocatsResultat?.dossierId !== Number(id)
  const peutModifier = estAgent && dossier.statut === 'AMIABLE'
  const peutGererGaranties = estAgent && !cloture
  const totalGaranties = somme(garanties, 'valeurEstimee')
  const restant = Number(dossier.montantRestant)
  const couverture = restant > 0 ? Math.round((totalGaranties / restant) * 100) : null
  const fraisClient = somme(
    frais.filter((f) => f.chargeClient),
    'montant',
  )
  const honoraires = somme(
    frais.filter((f) => !f.chargeClient),
    'montant',
  )
  const paiementsValides = somme(
    paiements.filter((p) => p.statut === 'VALIDE'),
    'montant',
  )
  const paiementsEnAttente = somme(
    paiements.filter((p) => p.statut === 'SAISI'),
    'montant',
  )

  const ouvrirModification = () => {
    setErreurFormulaire('')
    setModification({ montantInitial: String(dossier.montantInitial), dateEcheance: dossier.dateEcheance })
  }

  const enregistrerModification = async (event) => {
    event.preventDefault()
    setEnvoi(true)
    setErreurFormulaire('')
    try {
      const reponse = await api.put(`/dossiers/${id}`, {
        montantInitial: modification.montantInitial === '' ? null : Number(modification.montantInitial),
        dateEcheance: modification.dateEcheance || null,
      })
      setDossier(reponse.data)
      setModification(null)
      setSucces('Le dossier a été modifié.')
    } catch (err) {
      setErreurFormulaire(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  const affecter = async () => {
    setErreur('')
    try {
      const reponse = await api.put(`/dossiers/${id}/agent`, { agentId: Number(agentChoisi) })
      setDossier(reponse.data)
      setAgentChoisi('')
      setSucces(`Le dossier est maintenant confié à ${reponse.data.agentNom}.`)
    } catch (err) {
      setErreur(messageErreur(err))
    }
  }

  const affecterAvocat = async () => {
    setErreur('')
    setEnvoi(true)
    try {
      const reponse = await api.put(`/dossiers/${id}/avocat`, { avocatId: Number(avocatChoisi) })
      setDossier(reponse.data)
      setAvocatChoisi('')
      setSucces(`Le dossier est maintenant confié à ${reponse.data.avocatAssigneNom}.`)
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  const ouvrirGarantie = () => {
    setErreurFormulaire('')
    setNouvelleGarantie({ type: 'HYPOTHEQUE', valeurEstimee: '', description: '' })
  }

  const ajouterGarantie = async (event) => {
    event.preventDefault()
    setEnvoi(true)
    setErreurFormulaire('')
    try {
      await api.post(`/dossiers/${id}/garanties`, {
        type: nouvelleGarantie.type,
        valeurEstimee: nouvelleGarantie.valeurEstimee === '' ? null : Number(nouvelleGarantie.valeurEstimee),
        description: nouvelleGarantie.description.trim() || null,
      })
      const reponse = await api.get(`/dossiers/${id}/garanties`)
      setGaranties(reponse.data)
      setNouvelleGarantie(null)
      setSucces('La garantie a été ajoutée au dossier.')
    } catch (err) {
      setErreurFormulaire(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  const supprimerGarantie = async (garantie) => {
    if (!window.confirm(`Retirer la garantie « ${TYPES_GARANTIE[garantie.type]} » de ce dossier ?`)) {
      return
    }
    setErreur('')
    try {
      await api.delete(`/dossiers/${id}/garanties/${garantie.id}`)
      setGaranties((liste) => liste.filter((g) => g.id !== garantie.id))
      setSucces('La garantie a été retirée du dossier.')
    } catch (err) {
      setErreur(messageErreur(err))
    }
  }

  const ouvrirCloture = () => {
    setErreurFormulaire('')
    setClotureFormulaire({ statutCloture: 'CLOTURE_SOLDE', justification: '' })
  }

  const cloturer = async (event) => {
    event.preventDefault()
    setEnvoi(true)
    setErreurFormulaire('')
    try {
      const reponse = await api.put(`/dossiers/${id}/cloture`, {
        statutCloture: clotureFormulaire.statutCloture,
        justification: clotureFormulaire.justification.trim(),
      })
      setDossier(reponse.data)
      setClotureFormulaire(null)
      setSucces('Le dossier a été clôturé.')
      setVersion((v) => v + 1)
    } catch (err) {
      setErreurFormulaire(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <>
      <PageTitre
        titre={`Dossier ${dossier.numeroDossier}`}
        sousTitre={`Client : ${dossier.clientNom}`}
        actions={
          <>
            <StatutChip statut={dossier.statut} size="medium" />
            {peutModifier && (
              <Button variant="contained" onClick={ouvrirModification}>
                Modifier
              </Button>
            )}
            {estResponsableService && !cloture && (
              <Button variant="contained" color="error" onClick={ouvrirCloture}>
                Clôturer le dossier
              </Button>
            )}
            <Button variant="outlined" onClick={() => navigate('/dossiers')}>
              ← Retour
            </Button>
          </>
        }
      />
      {erreur && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErreur('')}>
          {erreur}
        </Alert>
      )}
      {erreurNavigation && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErreurNavigation('')}>
          {erreurNavigation}
        </Alert>
      )}
      {succes && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setSucces('')}>
          {succes}
        </Alert>
      )}

      <Card variant="outlined" sx={{ mb: 3 }}>
        <CardContent>
          <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
            Résumé financier
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: { xs: 'repeat(2, minmax(0, 1fr))', lg: 'repeat(4, minmax(0, 1fr))' },
              gap: 2,
            }}
          >
            {[
              { libelle: 'Montant initial', valeur: formatMontant(dossier.montantInitial) },
              { libelle: 'Total des frais (client)', valeur: formatMontant(fraisClient) },
              { libelle: 'Total encaissé', valeur: formatMontant(paiementsValides) },
              {
                libelle: 'Reste à payer',
                valeur: formatMontant(dossier.montantRestant),
                important: true,
              },
            ].map((indicateur) => (
              <Box
                key={indicateur.libelle}
                sx={{
                  p: 2,
                  borderRadius: 2,
                  bgcolor: indicateur.important ? 'primary.main' : 'action.hover',
                  color: indicateur.important ? 'primary.contrastText' : 'text.primary',
                }}
              >
                <Typography
                  variant="body2"
                  color={indicateur.important ? 'inherit' : 'text.secondary'}
                  sx={{ opacity: indicateur.important ? 0.85 : 1 }}
                >
                  {indicateur.libelle}
                </Typography>
                <Typography variant={indicateur.important ? 'h4' : 'h6'} sx={{ fontWeight: 800, mt: 0.5 }}>
                  {indicateur.valeur}
                </Typography>
              </Box>
            ))}
          </Box>
        </CardContent>
      </Card>

      {estAvocat && !dossier.avocatAssigneId && !cloture && (
        <Card variant="outlined" sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
              Affectation à un avocat
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Choisissez l'avocat actif de votre cabinet qui suivra ce dossier.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                label="Avocat"
                value={avocatChoisi}
                onChange={(e) => setAvocatChoisi(e.target.value)}
                size="small"
                sx={{ minWidth: 280 }}
                disabled={chargementAvocats || avocats.length === 0}
                helperText={chargementAvocats ? 'Chargement des avocats…' : ''}
              >
                {avocats.map((avocat) => (
                  <MenuItem key={avocat.id} value={avocat.id}>
                    {avocat.nom}
                  </MenuItem>
                ))}
              </TextField>
              <Button
                variant="contained"
                onClick={affecterAvocat}
                disabled={!avocatChoisi || envoi || chargementAvocats}
              >
                Assigner
              </Button>
            </Stack>
            {!chargementAvocats && avocats.length === 0 && (
              <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                Aucun avocat actif n'est disponible dans ce cabinet.
              </Typography>
            )}
          </CardContent>
        </Card>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '2fr 1fr' }, gap: 3, mb: 3 }}>
        <Card variant="outlined">
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Informations du dossier
            </Typography>
            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2.5 }}>
              <Info
                libelle="Client débiteur"
                detail={`${TYPES_CLIENT[dossier.clientType]} · ${
                  dossier.clientType === 'PERSONNE_MORALE' ? 'ICE' : 'CIN'
                } ${dossier.clientCinOuICE}`}
              >
                {dossier.clientNom}
              </Info>
              <Info libelle="Échéance impayée">{formatDate(dossier.dateEcheance)}</Info>
              <Info libelle="Ouverture du dossier">{formatDateHeure(dossier.dateCreation)}</Info>
              <Info libelle="Agent en charge">{dossier.agentNom ?? 'Non affecté'}</Info>
              <Info libelle="Cabinet d'avocats">{dossier.cabinetNom ?? 'Pas encore transféré'}</Info>
              {dossier.avocatAssigneNom && <Info libelle="Avocat en charge">{dossier.avocatAssigneNom}</Info>}
              {cloture && (
                <Info libelle="Clôture" detail={dossier.justificationCloture}>
                  {formatDateHeure(dossier.dateCloture)}
                </Info>
              )}
            </Box>
          </CardContent>
        </Card>

        <Card variant="outlined">
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 2 }}>
              Autres montants
            </Typography>
            <Stack spacing={1.5}>
              {paiementsEnAttente > 0 && (
                <LigneMontant
                  libelle="Paiements en attente de validation"
                  valeur={formatMontant(paiementsEnAttente)}
                  couleur="warning.main"
                />
              )}
              {honoraires > 0 && (
                <LigneMontant libelle="Honoraires de l'avocat (payés par la banque)" valeur={formatMontant(honoraires)} />
              )}
              <Info libelle="Couverture par les garanties">
                {couverture === null ? '—' : `${couverture} %`}
              </Info>
            </Stack>
          </CardContent>
        </Card>
      </Box>

      <SuiviProcedure dossier={dossier} actions={actions} role={utilisateur.role} onChange={apresAction} />

      {estResponsableRecouvrement && !cloture && (
        <Card variant="outlined" sx={{ mb: 3 }}>
          <CardContent>
            <Typography variant="h6" sx={{ fontWeight: 700, mb: 0.5 }}>
              Affectation à un agent
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
              Agent actuel : {dossier.agentNom ?? 'aucun'}. Choisissez l'agent de recouvrement qui suivra ce dossier.
            </Typography>
            <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2}>
              <TextField
                select
                label="Agent de recouvrement"
                value={agentChoisi}
                onChange={(e) => setAgentChoisi(e.target.value)}
                size="small"
                sx={{ minWidth: 280 }}
              >
                {agents.map((a) => (
                  <MenuItem key={a.id} value={a.id} disabled={a.id === dossier.agentId}>
                    {a.nom}
                    {a.id === dossier.agentId ? ' (agent actuel)' : ''}
                  </MenuItem>
                ))}
              </TextField>
              <Button variant="contained" onClick={affecter} disabled={!agentChoisi}>
                Affecter
              </Button>
            </Stack>
          </CardContent>
        </Card>
      )}

      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', xl: '3fr 2fr' }, gap: 3, mb: 3 }}>
        <PaiementsDossier dossier={dossier} paiements={paiements} role={utilisateur.role} onChange={apresAction} />
        <FraisDossier dossier={dossier} frais={frais} role={utilisateur.role} onChange={apresAction} />
      </Box>

      <Card variant="outlined">
        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
            <Typography variant="h6" sx={{ fontWeight: 700, flexGrow: 1 }}>
              Garanties
            </Typography>
            {peutGererGaranties && (
              <Button variant="outlined" onClick={ouvrirGarantie}>
                Ajouter une garantie
              </Button>
            )}
          </Box>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Type</TableCell>
                <TableCell align="right">Valeur estimée</TableCell>
                <TableCell>Description</TableCell>
                {peutGererGaranties && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {garanties.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} sx={{ color: 'text.secondary', py: 3, textAlign: 'center' }}>
                    Aucune garantie enregistrée pour ce dossier.
                  </TableCell>
                </TableRow>
              )}
              {garanties.map((g) => (
                <TableRow key={g.id}>
                  <TableCell sx={{ fontWeight: 600 }}>{TYPES_GARANTIE[g.type]}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                    {formatMontant(g.valeurEstimee)}
                  </TableCell>
                  <TableCell>{g.description || '—'}</TableCell>
                  {peutGererGaranties && (
                    <TableCell align="right">
                      <Button size="small" color="error" onClick={() => supprimerGarantie(g)}>
                        Retirer
                      </Button>
                    </TableCell>
                  )}
                </TableRow>
              ))}
              {garanties.length > 0 && (
                <TableRow>
                  <TableCell sx={{ fontWeight: 700 }}>Total</TableCell>
                  <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                    {formatMontant(totalGaranties)}
                  </TableCell>
                  <TableCell colSpan={2} />
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={Boolean(modification)} onClose={() => setModification(null)} fullWidth maxWidth="sm">
        {modification && (
          <form onSubmit={enregistrerModification} noValidate>
            <DialogTitle>Modifier le dossier {dossier.numeroDossier}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erreurFormulaire && <Alert severity="error">{erreurFormulaire}</Alert>}
                <TextField
                  label="Montant impayé initial (MAD)"
                  type="number"
                  value={modification.montantInitial}
                  onChange={(e) => setModification((m) => ({ ...m, montantInitial: e.target.value }))}
                  required
                  autoFocus
                  slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                />
                <TextField
                  label="Date de l'échéance impayée"
                  type="date"
                  value={modification.dateEcheance}
                  onChange={(e) => setModification((m) => ({ ...m, dateEcheance: e.target.value }))}
                  required
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: aujourdhui() } }}
                />
                <Box sx={{ color: 'text.secondary', typography: 'body2' }}>
                  La modification n'est possible que tant que le dossier est en phase amiable, avant la première
                  relance. Le reste à recouvrer est recalculé automatiquement.
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setModification(null)}>Annuler</Button>
              <Button type="submit" variant="contained" disabled={envoi}>
                Enregistrer
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(nouvelleGarantie)} onClose={() => setNouvelleGarantie(null)} fullWidth maxWidth="sm">
        {nouvelleGarantie && (
          <form onSubmit={ajouterGarantie} noValidate>
            <DialogTitle>Ajouter une garantie</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erreurFormulaire && <Alert severity="error">{erreurFormulaire}</Alert>}
                <TextField
                  select
                  label="Type de garantie"
                  value={nouvelleGarantie.type}
                  onChange={(e) => setNouvelleGarantie((g) => ({ ...g, type: e.target.value }))}
                >
                  {Object.entries(TYPES_GARANTIE).map(([code, libelle]) => (
                    <MenuItem key={code} value={code}>
                      {libelle}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Valeur estimée (MAD)"
                  type="number"
                  value={nouvelleGarantie.valeurEstimee}
                  onChange={(e) => setNouvelleGarantie((g) => ({ ...g, valeurEstimee: e.target.value }))}
                  required
                  slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
                />
                <TextField
                  label="Description"
                  value={nouvelleGarantie.description}
                  onChange={(e) => setNouvelleGarantie((g) => ({ ...g, description: e.target.value }))}
                  multiline
                  minRows={2}
                  helperText="Ex. : titre foncier, employeur, police d'assurance…"
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setNouvelleGarantie(null)}>Annuler</Button>
              <Button type="submit" variant="contained" disabled={envoi}>
                Ajouter
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(clotureFormulaire)} onClose={() => setClotureFormulaire(null)} fullWidth maxWidth="sm">
        {clotureFormulaire && (
          <form onSubmit={cloturer} noValidate>
            <DialogTitle>Clôturer le dossier {dossier.numeroDossier}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erreurFormulaire && <Alert severity="error">{erreurFormulaire}</Alert>}
                <TextField
                  select
                  label="Statut de clôture"
                  value={clotureFormulaire.statutCloture}
                  onChange={(e) =>
                    setClotureFormulaire((f) => ({ ...f, statutCloture: e.target.value }))
                  }
                  required
                >
                  <MenuItem value="CLOTURE_SOLDE">Soldé</MenuItem>
                  <MenuItem value="CLOTURE_IRRECOUVRABLE">Irrécouvrable</MenuItem>
                </TextField>
                <TextField
                  label="Justification"
                  value={clotureFormulaire.justification}
                  onChange={(e) =>
                    setClotureFormulaire((f) => ({ ...f, justification: e.target.value }))
                  }
                  multiline
                  minRows={4}
                  required
                  autoFocus
                  helperText="Cette justification sera enregistrée dans la fiche du dossier."
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setClotureFormulaire(null)}>Annuler</Button>
              <Button
                type="submit"
                variant="contained"
                color="error"
                disabled={envoi || clotureFormulaire.justification.trim() === ''}
              >
                Confirmer la clôture
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </>
  )
}
