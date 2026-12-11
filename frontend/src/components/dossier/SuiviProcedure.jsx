import { forwardRef, useCallback, useEffect, useImperativeHandle, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import api, { messageErreur } from '../../api/client.js'
import { useAuth } from '../../auth/useAuth.js'
import TimerChip from '../TimerChip.jsx'
import { TYPES_ACTION, estCloture, formatDate, formatDateHeure, formatMontant } from '../../constants.js'

const RELANCES = {
  RELANCE_1: {
    numero: 1,
    nom: 'la relance 1',
    titre: 'Relance 1',
    moyen: 'lettre simple',
    statut: 'Amiable – relance 1',
  },
  RELANCE_2: {
    numero: 2,
    nom: 'la relance 2',
    titre: 'Relance 2',
    moyen: 'lettre recommandée avec accusé de réception',
    statut: 'Amiable – relance 2',
  },
}

/** Phrase qui explique où en est le dossier et ce qui est attendu ensuite. */
function explication(dossier) {
  const timer = dossier.timer
  const relance = timer && RELANCES[timer.etape]
  if (relance) {
    const frais = `Frais prévus : ${formatMontant(timer.montantPrevu)} (${relance.moyen}), à la charge du client.`
    if (timer.joursRestants > 0) {
      return `Date limite de ${relance.nom} : ${formatDate(timer.dateLimite)}, dans ${timer.joursRestants} jour(s). Elle sera possible à partir de cette date. ${frais}`
    }
    if (timer.joursRestants === 0) {
      return `${relance.titre} à envoyer aujourd'hui (date limite : ${formatDate(timer.dateLimite)}). ${frais}`
    }
    return `${relance.titre} en retard de ${-timer.joursRestants} jour(s) : la date limite était le ${formatDate(timer.dateLimite)}. ${frais}`
  }
  if (timer?.etape === 'TRANSFERT') {
    return `Les deux relances ont été envoyées sans règlement complet. Le Responsable Service peut transférer le dossier à un cabinet d'avocats. Honoraires prévus : ${formatMontant(timer.montantPrevu)}, calculés sur le montant initial et payés par la banque.`
  }
  if (timer?.etape === 'SOLDE') {
    return 'Le reste à recouvrer est nul : le dossier pourra être clôturé « Soldé » par le Responsable Service.'
  }
  if (estCloture(dossier.statut)) {
    return 'Dossier clôturé.'
  }
  return `Phase contentieuse : le dossier est suivi par ${dossier.cabinetNom ?? "le cabinet d'avocats"}.`
}

/** Timer de la phase amiable, relances (US-06), transfert au cabinet (US-08) et historique horodaté. */
const SuiviProcedure = forwardRef(function SuiviProcedure({ dossier, actions, role, onChange }, ref) {
  const { utilisateur } = useAuth()
  const timer = dossier.timer
  const relance = timer && RELANCES[timer.etape]
  const peutRelancer = role === 'AGENT_RECOUVREMENT' && Boolean(relance)
  const peutTransferer =
    role === 'RESPONSABLE_SERVICE' && !estCloture(dossier.statut) && !dossier.cabinetNom
  const peutAjouterAction = utilisateur.role === 'AVOCAT' && !estCloture(dossier.statut)
  const actionsProcedure = actions.filter((action) => action.typeAction !== 'NOTE_AGENT')
  const typeRelanceActuelle =
    dossier.statut === 'AMIABLE_RELANCE_1'
      ? 'RELANCE_1'
      : dossier.statut === 'AMIABLE_RELANCE_2'
        ? 'RELANCE_2'
        : null
  const derniereRelance =
    actionsProcedure[0]?.typeAction === typeRelanceActuelle ? actionsProcedure[0] : null
  const dateDerniereRelance = derniereRelance ? Date.parse(derniereRelance.dateAction) : NaN

  const [confirmation, setConfirmation] = useState(false)
  const [transfert, setTransfert] = useState(null)
  const [actionFormulaire, setActionFormulaire] = useState(null)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const [chargementCabinets, setChargementCabinets] = useState(false)
  const [maintenant, setMaintenant] = useState(0)

  useEffect(() => {
    if (!Number.isFinite(dateDerniereRelance)) {
      return undefined
    }
    const intervalle = window.setInterval(() => setMaintenant(Date.now()), 1000)
    return () => window.clearInterval(intervalle)
  }, [dateDerniereRelance])

  const ajouterAction = async (event) => {
    event.preventDefault()
    setEnvoi(true)
    setErreur('')
    try {
      await api.post(`/dossiers/${dossier.id}/actions`, {
        typeAction: actionFormulaire.typeAction,
        commentaire: actionFormulaire.commentaire.trim(),
      })
      setActionFormulaire(null)
      onChange("L'action de procédure a été ajoutée à l'historique.")
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  const relancer = async () => {
    setEnvoi(true)
    setErreur('')
    try {
      await api.post(`/dossiers/${dossier.id}/relances/${relance.numero}`)
      setConfirmation(false)
      onChange(`${relance.titre} enregistrée : le dossier passe au statut « ${relance.statut} ».`)
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  const annulerRelance = async () => {
    setEnvoi(true)
    setErreur('')
    try {
      await api.post(`/dossiers/${dossier.id}/relances/annulation`)
      onChange('La dernière relance a été annulée.')
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  const ouvrirTransfert = useCallback(async () => {
    if (!peutTransferer) {
      return
    }
    setErreur('')
    setChargementCabinets(true)
    try {
      const reponse = await api.get('/cabinets')
      setTransfert({
        cabinets: reponse.data,
        cabinetId: '',
        force: timer?.etape !== 'TRANSFERT',
        justification: '',
      })
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setChargementCabinets(false)
    }
  }, [peutTransferer, timer?.etape])

  useImperativeHandle(ref, () => ({ ouvrirTransfert }), [ouvrirTransfert])

  const transferer = async (event) => {
    event.preventDefault()
    setEnvoi(true)
    setErreur('')
    try {
      const reponse = await api.post(`/dossiers/${dossier.id}/transfert`, {
        cabinetId: transfert.cabinetId === '' ? null : Number(transfert.cabinetId),
        justification: transfert.justification.trim() || null,
      })
      setTransfert(null)
      onChange(`Dossier transféré à ${reponse.data.cabinetNom} : il passe en phase contentieuse.`)
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  const fermer = () => {
    setConfirmation(false)
    setTransfert(null)
    setActionFormulaire(null)
    setErreur('')
  }

  const finAnnulation = dateDerniereRelance + 24 * 60 * 60 * 1000
  const resteAnnulation = Math.max(0, finAnnulation - maintenant)
  const peutAnnulerRelance =
    role === 'AGENT_RECOUVREMENT' &&
    maintenant > 0 &&
    derniereRelance !== null &&
    Number.isFinite(dateDerniereRelance) &&
    resteAnnulation > 0
  const heuresAnnulation = String(Math.floor(resteAnnulation / 3_600_000)).padStart(2, '0')
  const minutesAnnulation = String(Math.floor((resteAnnulation % 3_600_000) / 60_000)).padStart(2, '0')
  const secondesAnnulation = String(Math.floor((resteAnnulation % 60_000) / 1000)).padStart(2, '0')

  return (
    <Card variant="outlined" sx={{ mb: 3 }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 2, mb: 1.5 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, flexGrow: 1 }}>
            Suivi de la procédure
          </Typography>
          {timer && <TimerChip timer={timer} size="medium" />}
        </Box>
        {erreur && !confirmation && !transfert && !actionFormulaire && (
          <Alert severity="error" sx={{ mb: 2 }} onClose={() => setErreur('')}>
            {erreur}
          </Alert>
        )}
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {explication(dossier)}
        </Typography>

        {peutRelancer && (
          <Button variant="contained" disabled={!timer.actionPossible} onClick={() => setConfirmation(true)}>
            Déclencher {relance.titre}
          </Button>
        )}
        {peutAnnulerRelance && (
          <>
            <Chip
              color="warning"
              variant="outlined"
              label={`Annulation possible pendant ${heuresAnnulation}:${minutesAnnulation}:${secondesAnnulation}`}
            />
            <Button variant="outlined" color="error" disabled={envoi} onClick={annulerRelance}>
              Annuler la relance
            </Button>
          </>
        )}
        {peutAjouterAction && (
          <Button
            variant="contained"
            onClick={() => setActionFormulaire({ typeAction: 'RELANCE_HUISSIER', commentaire: '' })}
          >
            Ajouter une action de procédure
          </Button>
        )}

        <Typography variant="subtitle1" sx={{ fontWeight: 700, mt: 3, mb: 1 }}>
          Historique des étapes
        </Typography>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date et heure</TableCell>
                <TableCell>Étape</TableCell>
                <TableCell>Détail</TableCell>
                <TableCell>Par</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {actionsProcedure.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} sx={{ color: 'text.secondary', py: 3, textAlign: 'center' }}>
                    Aucune étape pour le moment : aucune relance n'a encore été envoyée.
                  </TableCell>
                </TableRow>
              )}
              {actionsProcedure.map((a) => (
                <TableRow key={a.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateHeure(a.dateAction)}</TableCell>
                  <TableCell sx={{ fontWeight: 600 }}>{TYPES_ACTION[a.typeAction] ?? a.typeAction}</TableCell>
                  <TableCell>{a.commentaire || '—'}</TableCell>
                  <TableCell>{a.auteurNom}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>

      <Dialog open={confirmation} onClose={fermer} fullWidth maxWidth="sm">
        {confirmation && relance && (
          <>
            <DialogTitle>Envoyer {relance.nom} ?</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erreur && <Alert severity="error">{erreur}</Alert>}
                <Typography variant="body2">
                  L'envoi est horodaté et pourra être annulé pendant les 24 heures suivantes. Le dossier passera au
                  statut « {relance.statut} ».
                </Typography>
                <Typography variant="body2">
                  Frais de {relance.moyen} : <strong>{formatMontant(timer.montantPrevu)}</strong>, à la charge du
                  client. Le reste à recouvrer passera de {formatMontant(dossier.montantRestant)} à{' '}
                  <strong>{formatMontant(Number(dossier.montantRestant) + Number(timer.montantPrevu))}</strong>.
                </Typography>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={fermer}>Annuler</Button>
              <Button variant="contained" onClick={relancer} disabled={envoi}>
                Confirmer l'envoi
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Dialog open={Boolean(transfert)} onClose={fermer} fullWidth maxWidth="sm">
        {transfert && (
          <form onSubmit={transferer} noValidate>
            <DialogTitle>Transférer le dossier {dossier.numeroDossier}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erreur && <Alert severity="error">{erreur}</Alert>}
                <TextField
                  select
                  label="Cabinet d'avocats"
                  value={transfert.cabinetId}
                  onChange={(e) => setTransfert((t) => ({ ...t, cabinetId: e.target.value }))}
                  required
                  autoFocus
                  disabled={chargementCabinets || transfert.cabinets.length === 0}
                  helperText={
                    transfert.cabinets.length === 0
                      ? 'Aucun cabinet disponible. Créez un cabinet avant le transfert.'
                      : 'Sélectionnez le cabinet qui prendra en charge le dossier.'
                  }
                >
                  {transfert.cabinets.map((c) => (
                    <MenuItem key={c.id} value={c.id}>
                      {c.nomCabinet} – {c.ville}
                      {c.nombreAvocats === 0 ? ' (aucun compte avocat)' : ''}
                    </MenuItem>
                  ))}
                </TextField>
                {transfert.force && (
                  <>
                    <Alert severity="error">
                      Attention, la phase amiable n'est pas terminée. Une justification est obligatoire pour ce
                      transfert forcé.
                    </Alert>
                    <TextField
                      label="Justification du transfert forcé"
                      value={transfert.justification}
                      onChange={(event) =>
                        setTransfert((courant) => ({ ...courant, justification: event.target.value }))
                      }
                      multiline
                      minRows={3}
                      maxRows={8}
                      required
                      inputProps={{ maxLength: 1000 }}
                      helperText={`${transfert.justification.length}/1000`}
                    />
                  </>
                )}
                <Typography variant="body2" color="text.secondary">
                  Le dossier passera en phase contentieuse (« Contentieux – cabinet ») et sera visible par les avocats
                  de ce cabinet. Les honoraires seront calculés et payés par la banque; ils ne s'ajoutent pas à la dette
                  du client.
                </Typography>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={fermer}>Annuler</Button>
              <Button
                type="submit"
                variant="contained"
                color="secondary"
                disabled={
                  envoi ||
                  chargementCabinets ||
                  !transfert.cabinetId ||
                  transfert.cabinets.length === 0 ||
                  (transfert.force &&
                    (!transfert.justification.trim() || transfert.justification.length > 1000))
                }
              >
                Transférer
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(actionFormulaire)} onClose={fermer} fullWidth maxWidth="sm">
        {actionFormulaire && (
          <form onSubmit={ajouterAction} noValidate>
            <DialogTitle>Ajouter une action de procédure</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erreur && <Alert severity="error">{erreur}</Alert>}
                <TextField
                  select
                  label="Type d'action"
                  value={actionFormulaire.typeAction}
                  onChange={(e) =>
                    setActionFormulaire((f) => ({ ...f, typeAction: e.target.value }))
                  }
                  required
                  autoFocus
                >
                  <MenuItem value="RELANCE_HUISSIER">Huissier</MenuItem>
                  <MenuItem value="ACTION_JUSTICE">Action en justice</MenuItem>
                  <MenuItem value="DECISION_TRIBUNAL">Décision du tribunal</MenuItem>
                </TextField>
                <TextField
                  label="Commentaire"
                  value={actionFormulaire.commentaire}
                  onChange={(e) =>
                    setActionFormulaire((f) => ({ ...f, commentaire: e.target.value }))
                  }
                  multiline
                  minRows={4}
                  required
                />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={fermer}>Annuler</Button>
              <Button
                type="submit"
                variant="contained"
                disabled={envoi || actionFormulaire.commentaire.trim() === ''}
              >
                Ajouter
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </Card>
  )
})

export default SuiviProcedure
