import { forwardRef, useImperativeHandle, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'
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
import {
  STATUTS_PAIEMENT,
  aujourdhui,
  estCloture,
  formatDate,
  formatDateHeure,
  formatMontant,
  somme,
} from '../../constants.js'

function Trace({ nom, date }) {
  if (!nom) {
    return '—'
  }
  return (
    <>
      {nom}
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>
        {formatDateHeure(date)}
      </Typography>
    </>
  )
}

/** Paiements du dossier : saisie par l'agent (US-07) et suivi de leur validation par le Contrôleur (US-12). */
const PaiementsDossier = forwardRef(function PaiementsDossier({ dossier, paiements, role, onChange }, ref) {
  const [saisie, setSaisie] = useState(null)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)

  const enAttente = somme(
    paiements.filter((p) => p.statut === 'SAISI'),
    'montant',
  )
  // Ce que l'agent peut encore saisir : reste à recouvrer moins les paiements qui attendent leur validation
  const maximum = Math.max(0, Number(dossier.montantRestant) - enAttente)
  const peutSaisir = role === 'AGENT_RECOUVREMENT' && !estCloture(dossier.statut) && maximum > 0

  useImperativeHandle(
    ref,
    () => ({
      ouvrirSaisie() {
        if (peutSaisir) {
          setErreur('')
          setSaisie((courante) => courante ?? { montant: '', datePaiement: aujourdhui() })
        }
      },
    }),
    [peutSaisir],
  )

  const maximumPourSaisie = saisie?.paiement
    ? Math.max(0, maximum + Number(saisie.paiement.montant))
    : maximum

  const enregistrer = async (event) => {
    event.preventDefault()
    setEnvoi(true)
    setErreur('')
    try {
      const payload = {
        montant: saisie.montant === '' ? null : Number(saisie.montant),
        datePaiement: saisie.datePaiement || null,
      }

      if (saisie.paiement) {
        await api.put(`/paiements/${saisie.paiement.id}`, payload)
      } else {
        await api.post(`/dossiers/${dossier.id}/paiements`, payload)
      }
      setSaisie(null)
      onChange(saisie.paiement
        ? 'Le paiement en attente a été modifié.'
        : "Le paiement est enregistré. Il diminuera le reste à recouvrer dès que le Contrôleur financier l'aura validé.")
    } catch (err) {
      setErreur(messageErreur(err))
    } finally {
      setEnvoi(false)
    }
  }

  return (
    <Card variant="outlined" sx={{ height: '100%' }}>
      <CardContent>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, mb: 1 }}>
          <Typography variant="h6" sx={{ fontWeight: 700, flexGrow: 1 }}>
            Paiements du client
          </Typography>
        </Box>
        {role === 'CONTROLEUR_FINANCIER' && enAttente > 0 && (
          <Alert
            severity="warning"
            sx={{ mb: 2 }}
            action={
              <Button color="inherit" size="small" component={RouterLink} to="/paiements">
                Valider
              </Button>
            }
          >
            Des paiements de ce dossier attendent votre validation.
          </Alert>
        )}
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Payé le</TableCell>
                <TableCell align="right">Montant</TableCell>
                <TableCell>Statut</TableCell>
                <TableCell>Saisi par</TableCell>
                <TableCell>Validé par</TableCell>
                {role === 'AGENT_RECOUVREMENT' && <TableCell align="right">Actions</TableCell>}
              </TableRow>
            </TableHead>
            <TableBody>
              {paiements.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={role === 'AGENT_RECOUVREMENT' ? 6 : 5}
                    sx={{ color: 'text.secondary', py: 3, textAlign: 'center' }}
                  >
                    Aucun paiement enregistré.
                  </TableCell>
                </TableRow>
              )}
              {paiements.map((p) => (
                <TableRow key={p.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDate(p.datePaiement)}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                    {formatMontant(p.montant)}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      label={STATUTS_PAIEMENT[p.statut].label}
                      color={STATUTS_PAIEMENT[p.statut].color}
                      variant="outlined"
                    />
                  </TableCell>
                  <TableCell>
                    <Trace nom={p.saisiParNom} date={p.dateSaisie} />
                  </TableCell>
                  <TableCell>
                    <Trace nom={p.valideParNom} date={p.dateValidation} />
                  </TableCell>
                  {role === 'AGENT_RECOUVREMENT' && (
                    <TableCell align="right">
                      {p.statut === 'SAISI' && (
                        <Button
                          size="small"
                          onClick={() => {
                            setErreur('')
                            setSaisie({
                              paiement: p,
                              montant: String(p.montant),
                              datePaiement: p.datePaiement,
                            })
                          }}
                        >
                          Modifier
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>

      <Dialog open={Boolean(saisie)} onClose={() => setSaisie(null)} fullWidth maxWidth="sm">
        {saisie && (
          <form onSubmit={enregistrer} noValidate>
            <DialogTitle>{saisie.paiement ? 'Modifier le paiement' : 'Saisir un paiement reçu'}</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erreur && <Alert severity="error">{erreur}</Alert>}
                <TextField
                  label="Montant payé (MAD)"
                  type="number"
                  value={saisie.montant}
                  onChange={(e) => setSaisie((s) => ({ ...s, montant: e.target.value }))}
                  required
                  autoFocus
                  helperText={`Paiement partiel accepté. Maximum : ${formatMontant(maximumPourSaisie)}.`}
                  slotProps={{ htmlInput: { min: 0.01, max: maximumPourSaisie, step: 0.01 } }}
                />
                <TextField
                  label="Date du paiement"
                  type="date"
                  value={saisie.datePaiement}
                  onChange={(e) => setSaisie((s) => ({ ...s, datePaiement: e.target.value }))}
                  required
                  slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: aujourdhui() } }}
                />
                <Box sx={{ color: 'text.secondary', typography: 'body2' }}>
                  Principe des 4 yeux : le reste à recouvrer ne diminue qu'après la validation du paiement par le
                  Contrôleur financier.
                </Box>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setSaisie(null)}>Annuler</Button>
              <Button type="submit" variant="contained" disabled={envoi}>
                {saisie.paiement ? 'Enregistrer les modifications' : 'Enregistrer'}
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </Card>
  )
})

export default PaiementsDossier
