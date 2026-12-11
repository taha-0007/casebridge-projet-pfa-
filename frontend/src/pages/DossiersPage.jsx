import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  Alert,
  Autocomplete,
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Checkbox,
  FormControlLabel,
  MenuItem,
  Paper,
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
import api, { messageErreur } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import PageTitre from '../components/PageTitre.jsx'
import StatutChip from '../components/StatutChip.jsx'
import TimerChip from '../components/TimerChip.jsx'
import WorkflowStepper from '../components/dossier/WorkflowStepper.jsx'
import {
  STATUTS_DOSSIER,
  TYPES_GARANTIE,
  aujourdhui,
  estCloture,
  formatDate,
  formatMontant,
  somme,
} from '../constants.js'

const TITRES = {
  AGENT_RECOUVREMENT: ['Mes dossiers', 'Dossiers de recouvrement dont vous avez la charge.'],
  AVOCAT: ['Dossiers du cabinet', 'Dossiers transférés à votre cabinet en phase contentieuse.'],
}
const TITRE_PAR_DEFAUT = ['Dossiers', "Portefeuille des dossiers de recouvrement de la banque."]

function Indicateur({ libelle, valeur, alerte = false }) {
  return (
    <Card variant="outlined" sx={{ flex: 1, borderColor: alerte ? 'error.main' : undefined }}>
      <CardContent>
        <Typography variant="body2" color="text.secondary">
          {libelle}
        </Typography>
        <Typography variant="h6" sx={{ fontWeight: 700, color: alerte ? 'error.main' : undefined }}>
          {valeur}
        </Typography>
      </CardContent>
    </Card>
  )
}

/** Liste des dossiers (filtrée par le backend selon le rôle) et création d'un dossier (US-04). */
export default function DossiersPage() {
  const { utilisateur } = useAuth()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const estAgent = utilisateur.role === 'AGENT_RECOUVREMENT'
  const [titre, sousTitre] = TITRES[utilisateur.role] ?? TITRE_PAR_DEFAUT

  const [dossiers, setDossiers] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [recherche, setRecherche] = useState('')
  const statut = searchParams.get('statut') ?? ''
  const [creation, setCreation] = useState(null)
  const [workflow, setWorkflow] = useState(null)
  const [clients, setClients] = useState([])
  const [erreurFormulaire, setErreurFormulaire] = useState('')
  const [envoi, setEnvoi] = useState(false)

  const changerStatut = (nouveauStatut) => {
    setSearchParams((courants) => {
      const suivants = new URLSearchParams(courants)
      if (nouveauStatut) {
        suivants.set('statut', nouveauStatut)
      } else {
        suivants.delete('statut')
      }
      return suivants
    })
  }

  useEffect(() => {
    api
      .get('/dossiers')
      .then((reponse) => setDossiers(reponse.data))
      .catch((err) => setErreur(messageErreur(err)))
      .finally(() => setChargement(false))
  }, [])

  const ouvrirCreation = async () => {
    setErreurFormulaire('')
    setCreation({
      client: null,
      montantInitial: '',
      dateEcheance: '',
      ajouterGarantie: true,
      typeGarantie: 'HYPOTHEQUE',
      valeurGarantie: '',
      descriptionGarantie: '',
    })
    try {
      const reponse = await api.get('/clients')
      setClients(reponse.data)
    } catch (err) {
      setErreurFormulaire(messageErreur(err))
    }
  }

  const creer = async (event) => {
    event.preventDefault()
    setEnvoi(true)
    setErreurFormulaire('')
    try {
      const reponse = await api.post('/dossiers', {
        clientId: creation.client?.id ?? null,
        montantInitial: creation.montantInitial === '' ? null : Number(creation.montantInitial),
        dateEcheance: creation.dateEcheance || null,
      })
      if (creation.ajouterGarantie) {
        try {
          await api.post(`/dossiers/${reponse.data.id}/garanties`, {
            type: creation.typeGarantie,
            valeurEstimee: creation.valeurGarantie === '' ? null : Number(creation.valeurGarantie),
            description: creation.descriptionGarantie.trim() || null,
          })
        } catch (err) {
          navigate(`/dossiers/${reponse.data.id}`, {
            state: {
              erreur: `Le dossier a été créé, mais la garantie n'a pas pu être enregistrée : ${messageErreur(err)}`,
            },
          })
          return
        }
      }
      navigate(`/dossiers/${reponse.data.id}`, {
        state: {
          message: creation.ajouterGarantie
            ? `Le dossier ${reponse.data.numeroDossier} a été créé en phase amiable avec sa garantie.`
            : `Le dossier ${reponse.data.numeroDossier} a été créé en phase amiable.`,
        },
      })
    } catch (err) {
      setErreurFormulaire(messageErreur(err))
      setEnvoi(false)
    }
  }

  const terme = recherche.trim().toLowerCase()
  const dossiersAffiches = dossiers.filter(
    (d) =>
      (!statut ||
        statut === 'TOUS' ||
        (statut === 'AMIABLE'
          ? d.statut.startsWith('AMIABLE')
          : statut === 'CONTENTIEUX_CABINET'
            ? d.statut.startsWith('CONTENTIEUX')
            : statut === 'CLOTURE_SOLDE'
              ? estCloture(d.statut)
              : d.statut === statut)) &&
      (!terme ||
        d.numeroDossier.toLowerCase().includes(terme) ||
        d.clientNom.toLowerCase().includes(terme) ||
        d.clientCinOuICE.toLowerCase().includes(terme)),
  )
  const enCours = dossiers.filter((d) => !estCloture(d.statut))
  const enRetard = dossiers.filter((d) => d.timer?.enRetard).length

  let messageVide = 'Aucun dossier ne correspond aux filtres.'
  if (chargement) {
    messageVide = 'Chargement…'
  } else if (dossiers.length === 0) {
    messageVide =
      utilisateur.role === 'AVOCAT'
        ? "Aucun dossier n'a encore été transféré à votre cabinet."
        : estAgent
          ? 'Aucun dossier pour le moment : créez-en un avec « Nouveau dossier ».'
          : 'Aucun dossier pour le moment.'
  }

  return (
    <>
      <PageTitre
        titre={titre}
        sousTitre={sousTitre}
        actions={
          estAgent && (
            <Button variant="contained" onClick={ouvrirCreation}>
              Nouveau dossier
            </Button>
          )
        }
      />
      {erreur && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {erreur}
        </Alert>
      )}

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', sm: 'repeat(2, 1fr)', lg: 'repeat(4, 1fr)' },
          gap: 2,
          mb: 3,
        }}
      >
        <Indicateur libelle="Dossiers en cours" valeur={enCours.length} />
        <Indicateur libelle="Impayés initiaux (en cours)" valeur={formatMontant(somme(enCours, 'montantInitial'))} />
        <Indicateur libelle="Reste à recouvrer" valeur={formatMontant(somme(enCours, 'montantRestant'))} />
        <Indicateur libelle="Relances en retard" valeur={enRetard} alerte={enRetard > 0} />
      </Box>

      <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} sx={{ mb: 2 }}>
        <TextField
          label="Rechercher (n° de dossier, client, CIN/ICE)"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          size="small"
          sx={{ width: { xs: '100%', sm: 360 }, bgcolor: 'background.paper' }}
        />
        <TextField
          select
          label="Statut"
          value={statut}
          onChange={(e) => changerStatut(e.target.value)}
          size="small"
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          sx={{ width: { xs: '100%', sm: 240 }, bgcolor: 'background.paper' }}
        >
          <MenuItem value="">Tous les statuts</MenuItem>
          <MenuItem value="TOUS">Tous les dossiers</MenuItem>
          <MenuItem value="AMIABLE">Tous les dossiers amiables</MenuItem>
          <MenuItem value="CONTENTIEUX_CABINET">Tous les dossiers contentieux</MenuItem>
          <MenuItem value="CLOTURE_SOLDE">Tous les dossiers clôturés</MenuItem>
          {Object.entries(STATUTS_DOSSIER)
            .filter(([code]) => !['AMIABLE', 'CONTENTIEUX_CABINET', 'CLOTURE_SOLDE'].includes(code))
            .map(([code, info]) => (
            <MenuItem key={code} value={code}>
              {info.label}
            </MenuItem>
            ))}
        </TextField>
      </Stack>

      <TableContainer
        component={Paper}
        elevation={0}
        variant="outlined"
        sx={{ borderColor: '#E2E8F0' }}
      >
        <Table size="small">
          <TableHead
            sx={{
              bgcolor: '#F8FAFC',
              '& .MuiTableCell-root': {
                color: '#64748B',
                fontSize: '0.75rem',
                fontWeight: 600,
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
              },
            }}
          >
            <TableRow>
              <TableCell>N° de dossier</TableCell>
              <TableCell>Client</TableCell>
              <TableCell align="right">Montant initial</TableCell>
              <TableCell align="right">Reste à recouvrer</TableCell>
              <TableCell>Échéance impayée</TableCell>
              <TableCell>Statut</TableCell>
              <TableCell>Timer</TableCell>
              {!estAgent && <TableCell>Agent</TableCell>}
              <TableCell>Workflow</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {dossiersAffiches.length === 0 && (
              <TableRow>
                <TableCell colSpan={estAgent ? 8 : 9} sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>
                  {messageVide}
                </TableCell>
              </TableRow>
            )}
            {dossiersAffiches.map((d) => (
              <TableRow
                key={d.id}
                hover
                tabIndex={0}
                onClick={() => navigate(`/dossiers/${d.id}`)}
                onKeyDown={(e) => e.key === 'Enter' && navigate(`/dossiers/${d.id}`)}
                sx={{
                  cursor: 'pointer',
                  '&:hover': { bgcolor: '#F8FAFC' },
                }}
              >
                <TableCell sx={{ fontWeight: 700, color: 'primary.main', whiteSpace: 'nowrap' }}>
                  {d.numeroDossier}
                </TableCell>
                <TableCell>{d.clientNom}</TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  {formatMontant(d.montantInitial)}
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                  {formatMontant(d.montantRestant)}
                </TableCell>
                <TableCell>{formatDate(d.dateEcheance)}</TableCell>
                <TableCell>
                  <StatutChip statut={d.statut} />
                </TableCell>
                <TableCell>
                  <TimerChip timer={d.timer} />
                </TableCell>
                {!estAgent && <TableCell>{d.agentNom ?? 'Non affecté'}</TableCell>}
                <TableCell>
                  <Button
                    size="small"
                    variant="outlined"
                    onClick={(event) => {
                      event.stopPropagation()
                      setWorkflow(d)
                    }}
                  >
                    Voir l'étape
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>

      <Dialog open={Boolean(creation)} onClose={() => setCreation(null)} fullWidth maxWidth="sm">
        {creation && (
          <form onSubmit={creer} noValidate>
            <DialogTitle>Nouveau dossier de recouvrement</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erreurFormulaire && <Alert severity="error">{erreurFormulaire}</Alert>}
                <Autocomplete
                  options={clients}
                  value={creation.client}
                  onChange={(_, client) => setCreation((c) => ({ ...c, client }))}
                  getOptionLabel={(c) => `${c.nomRaisonSociale} (${c.cinOuICE})`}
                  isOptionEqualToValue={(a, b) => a.id === b.id}
                  noOptionsText="Aucun client trouvé : enregistrez-le d'abord dans « Clients »."
                  renderInput={(params) => <TextField {...params} label="Client débiteur" required autoFocus />}
                />
                <TextField
                  label="Montant impayé initial (MAD)"
                  type="number"
                  value={creation.montantInitial}
                  onChange={(e) => setCreation((c) => ({ ...c, montantInitial: e.target.value }))}
                  required
                  slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                />
                <TextField
                  label="Date de l'échéance impayée"
                  type="date"
                  value={creation.dateEcheance}
                  onChange={(e) => setCreation((c) => ({ ...c, dateEcheance: e.target.value }))}
                  required
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: aujourdhui() } }}
                />
                <Box
                  sx={{
                    p: 2,
                    border: '1px solid',
                    borderColor: 'primary.main',
                    borderRadius: 2,
                    bgcolor: 'action.hover',
                  }}
                >
                  <Typography variant="subtitle1" sx={{ fontWeight: 700, mb: 0.5 }}>
                    Garantie du dossier
                  </Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
                    L'ajout d'une garantie est fortement recommandé pour documenter les sûretés associées au dossier.
                  </Typography>
                  <FormControlLabel
                    control={
                      <Checkbox
                        checked={creation.ajouterGarantie}
                        onChange={(e) =>
                          setCreation((c) => ({ ...c, ajouterGarantie: e.target.checked }))
                        }
                      />
                    }
                    label="Ajouter une garantie maintenant"
                  />
                  {creation.ajouterGarantie && (
                    <Stack spacing={2} sx={{ mt: 1 }}>
                      <TextField
                        select
                        label="Type de garantie"
                        value={creation.typeGarantie}
                        onChange={(e) =>
                          setCreation((c) => ({ ...c, typeGarantie: e.target.value }))
                        }
                        required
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
                        value={creation.valeurGarantie}
                        onChange={(e) =>
                          setCreation((c) => ({ ...c, valeurGarantie: e.target.value }))
                        }
                        required
                        slotProps={{ htmlInput: { min: 0, step: 0.01 } }}
                      />
                      <TextField
                        label="Description"
                        value={creation.descriptionGarantie}
                        onChange={(e) =>
                          setCreation((c) => ({ ...c, descriptionGarantie: e.target.value }))
                        }
                        multiline
                        minRows={2}
                      />
                    </Stack>
                  )}
                </Box>
                <Box sx={{ color: 'text.secondary', typography: 'body2' }}>
                  Le numéro du dossier est attribué automatiquement, le dossier démarre en phase amiable et vous en
                  êtes l'agent responsable.
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setCreation(null)}>Annuler</Button>
              <Button type="submit" variant="contained" disabled={envoi}>
                Créer le dossier
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>

      <Dialog open={Boolean(workflow)} onClose={() => setWorkflow(null)} fullWidth maxWidth="sm">
        {workflow && (
          <>
            <DialogTitle>Workflow du dossier {workflow.numeroDossier}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                <WorkflowStepper dossier={workflow} />
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setWorkflow(null)}>Fermer</Button>
            </DialogActions>
          </>
        )}
      </Dialog>
    </>
  )
}
