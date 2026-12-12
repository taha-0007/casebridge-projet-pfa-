import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Chip,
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
  Checkbox,
  Typography,
} from '@mui/material'
import api, { messageErreur } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import PageTitre from '../components/PageTitre.jsx'
import { ACTIONS_AUDIT, ENTITES_AUDIT, ROLES, aujourdhui, formatDate } from '../constants.js'

const COULEURS_ROLE = {
  ADMIN: 'error',
  RESPONSABLE_SERVICE: 'secondary',
  RESPONSABLE_RECOUVREMENT: 'info',
  AGENT_RECOUVREMENT: 'primary',
  CONTROLEUR_FINANCIER: 'success',
  AVOCAT: 'warning',
}

/** US-02 : journal d'audit consulté par l'Administrateur (qui a fait quoi, et quand). */
export default function AuditPage() {
  const { utilisateur } = useAuth()
  const [evenements, setEvenements] = useState([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')
  const [recherche, setRecherche] = useState('')
  const [action, setAction] = useState('')
  const [role, setRole] = useState('')
  const [periode, setPeriode] = useState('')
  const [mesActionsUniquement, setMesActionsUniquement] = useState(false)

  // Incrémenter `version` relance le chargement du journal
  const [version, setVersion] = useState(0)
  const actualiser = () => {
    setChargement(true)
    setErreur('')
    setVersion((v) => v + 1)
  }

  useEffect(() => {
    api
      .get('/audit')
      .then((reponse) => setEvenements(reponse.data))
      .catch((err) => setErreur(messageErreur(err)))
      .finally(() => setChargement(false))
  }, [version])

  const aujourdHui = aujourdhui()
  const [annee, mois, jour] = aujourdHui.split('-').map(Number)
  const dateDebut = new Date(Date.UTC(annee, mois - 1, jour - 6)).toISOString().slice(0, 10)

  const terme = recherche.trim().toLowerCase()
  const evenementsAffiches = evenements.filter(
    (e) =>
      (!action || e.action === action) &&
      (!role || e.utilisateurRole === role) &&
      (!periode ||
        (periode === 'aujourdhui'
          ? e.dateAction?.slice(0, 10) === aujourdHui
          : e.dateAction?.slice(0, 10) >= dateDebut && e.dateAction?.slice(0, 10) <= aujourdHui)) &&
      (!mesActionsUniquement || e.utilisateurEmail === utilisateur.email) &&
      (!terme ||
        (e.utilisateurNom ?? '').toLowerCase().includes(terme) ||
        (e.utilisateurEmail ?? '').toLowerCase().includes(terme) ||
        (e.details ?? '').toLowerCase().includes(terme) ||
        (ACTIONS_AUDIT[e.action] ?? e.action).toLowerCase().includes(terme) ||
        (ENTITES_AUDIT[e.entite] ?? e.entite).toLowerCase().includes(terme) ||
        String(e.entiteId ?? '').includes(terme)),
  )

  return (
    <>
      <PageTitre
        titre="Journal d'audit"
        sousTitre="Les 300 dernières actions enregistrées : connexions, créations et modifications."
        actions={
          <Button variant="outlined" onClick={actualiser} disabled={chargement}>
            Actualiser
          </Button>
        }
      />
      {erreur && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {erreur}
        </Alert>
      )}

      <Stack
        direction={{ xs: 'column', md: 'row' }}
        spacing={2}
        sx={{ mb: 2, alignItems: { md: 'center' }, flexWrap: { md: 'wrap' } }}
      >
        <TextField
          label="Rechercher (utilisateur, action, entité, détails)"
          value={recherche}
          onChange={(e) => setRecherche(e.target.value)}
          size="small"
          sx={{ width: { xs: '100%', md: 360 }, bgcolor: 'background.paper' }}
        />
        <TextField
          select
          label="Action"
          value={action}
          onChange={(e) => setAction(e.target.value)}
          size="small"
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          sx={{ width: { xs: '100%', md: 260 }, bgcolor: 'background.paper' }}
        >
          <MenuItem value="">Toutes les actions</MenuItem>
          {Object.entries(ACTIONS_AUDIT).map(([code, libelle]) => (
            <MenuItem key={code} value={code}>
              {libelle}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Rôle"
          value={role}
          onChange={(e) => setRole(e.target.value)}
          size="small"
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          sx={{ width: { xs: '100%', md: 280 }, bgcolor: 'background.paper' }}
        >
          <MenuItem value="">Tous les rôles</MenuItem>
          {Object.entries(ROLES).map(([code, libelle]) => (
            <MenuItem key={code} value={code}>
              {libelle}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          select
          label="Période"
          value={periode}
          onChange={(e) => setPeriode(e.target.value)}
          size="small"
          slotProps={{ select: { displayEmpty: true }, inputLabel: { shrink: true } }}
          sx={{ width: { xs: '100%', md: 200 }, bgcolor: 'background.paper' }}
        >
          <MenuItem value="">Toutes les dates</MenuItem>
          <MenuItem value="aujourdhui">Aujourd'hui</MenuItem>
          <MenuItem value="7jours">7 derniers jours</MenuItem>
        </TextField>
        <FormControlLabel
          control={
            <Checkbox
              checked={mesActionsUniquement}
              onChange={(e) => setMesActionsUniquement(e.target.checked)}
            />
          }
          label="Mes actions uniquement"
          sx={{ whiteSpace: 'nowrap', mr: 0 }}
        />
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
              <TableCell>Date et heure</TableCell>
              <TableCell>Utilisateur</TableCell>
              <TableCell>Action effectuée</TableCell>
              <TableCell>Entité</TableCell>
              <TableCell>Détails</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {evenementsAffiches.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} sx={{ color: 'text.secondary', py: 4, textAlign: 'center' }}>
                  {chargement ? 'Chargement…' : 'Aucune action ne correspond aux filtres.'}
                </TableCell>
              </TableRow>
            )}
            {evenementsAffiches.map((e) => (
              <TableRow key={e.id} hover sx={{ '&:hover': { bgcolor: '#F8FAFC' } }}>
                <TableCell sx={{ whiteSpace: 'nowrap', fontVariantNumeric: 'tabular-nums' }}>
                  {e.dateAction
                    ? `${formatDate(e.dateAction)} ${e.dateAction.slice(11, 19)}`
                    : '—'}
                </TableCell>
                <TableCell>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>
                    {e.utilisateurNom ?? 'Système'}
                  </Typography>
                  {e.utilisateurEmail && (
                    <Stack direction="row" spacing={0.75} sx={{ mt: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Typography variant="caption" color="text.secondary">
                        {e.utilisateurEmail}
                      </Typography>
                      {e.utilisateurRole && (
                        <Chip
                          size="small"
                          variant="outlined"
                          color={COULEURS_ROLE[e.utilisateurRole] ?? 'default'}
                          label={ROLES[e.utilisateurRole] ?? e.utilisateurRole}
                        />
                      )}
                    </Stack>
                  )}
                </TableCell>
                <TableCell>
                  <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                    <Chip size="small" variant="outlined" label={e.action} />
                    <Typography variant="caption" color="text.secondary">
                      {ACTIONS_AUDIT[e.action] ?? e.action}
                    </Typography>
                  </Stack>
                </TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                  {ENTITES_AUDIT[e.entite] ?? e.entite}
                  {e.entiteId && (
                    <>
                      {' n° '}
                      <Box component="span" sx={{ fontWeight: 800, fontVariantNumeric: 'tabular-nums' }}>
                        {e.entiteId}
                      </Box>
                    </>
                  )}
                </TableCell>
                <TableCell>{e.details || '—'}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </>
  )
}
