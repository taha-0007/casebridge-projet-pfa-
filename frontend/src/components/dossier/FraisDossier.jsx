import { useState } from 'react'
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
import { TYPES_FRAIS, estCloture, formatDateHeure, formatMontant, somme } from '../../constants.js'

/** Frais générés par la procédure ou ajoutés manuellement, avec leur partie responsable du paiement. */
export default function FraisDossier({ dossier, frais, role, onChange }) {
  const [formulaire, setFormulaire] = useState(null)
  const [erreur, setErreur] = useState('')
  const [envoi, setEnvoi] = useState(false)
  const peutAjouter = ['AGENT_RECOUVREMENT', 'AVOCAT'].includes(role) && !estCloture(dossier.statut)
  const fraisClient = somme(
    frais.filter((f) => f.chargeClient),
    'montant',
  )
  const fraisBanque = somme(
    frais.filter((f) => !f.chargeClient),
    'montant',
  )

  const ajouterFrais = async (event) => {
    event.preventDefault()
    setEnvoi(true)
    setErreur('')
    try {
      await api.post(`/dossiers/${dossier.id}/frais`, {
        typeFrais: formulaire.typeFrais,
        montant: formulaire.montant === '' ? null : Number(formulaire.montant),
        chargeClient: formulaire.chargeClient,
      })
      setFormulaire(null)
      onChange('Le frais a été ajouté au dossier.')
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
            Frais et honoraires
          </Typography>
          {peutAjouter && (
            <Button
              variant="outlined"
              onClick={() => {
                setErreur('')
                setFormulaire({ typeFrais: 'HUISSIER', montant: '', chargeClient: true })
              }}
            >
              Ajouter un frais
            </Button>
          )}
        </Box>
        <TableContainer>
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Date</TableCell>
                <TableCell>Type</TableCell>
                <TableCell align="right">Montant</TableCell>
                <TableCell>Payé par</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {frais.length === 0 && (
                <TableRow>
                  <TableCell colSpan={4} sx={{ color: 'text.secondary', py: 3, textAlign: 'center' }}>
                    Aucun frais : les relances et le transfert au cabinet en génèrent automatiquement.
                  </TableCell>
                </TableRow>
              )}
              {frais.map((f) => (
                <TableRow key={f.id}>
                  <TableCell sx={{ whiteSpace: 'nowrap' }}>{formatDateHeure(f.dateFrais)}</TableCell>
                  <TableCell>{TYPES_FRAIS[f.typeFrais] ?? f.typeFrais}</TableCell>
                  <TableCell align="right" sx={{ whiteSpace: 'nowrap', fontWeight: 600 }}>
                    {formatMontant(f.montant)}
                  </TableCell>
                  <TableCell>
                    <Chip
                      size="small"
                      variant="outlined"
                      label={f.chargeClient ? 'Payé par le client' : 'Payé par la banque'}
                      color={f.chargeClient ? 'primary' : 'secondary'}
                    />
                  </TableCell>
                </TableRow>
              ))}
              {frais.length > 0 && (
                <>
                  <TableRow>
                    <TableCell colSpan={2} sx={{ fontWeight: 700 }}>
                      Total à la charge du client
                    </TableCell>
                    <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                      {formatMontant(fraisClient)}
                    </TableCell>
                    <TableCell />
                  </TableRow>
                  {fraisBanque > 0 && (
                    <TableRow>
                      <TableCell colSpan={2} sx={{ fontWeight: 700 }}>
                        Total à la charge de la banque
                      </TableCell>
                      <TableCell align="right" sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {formatMontant(fraisBanque)}
                      </TableCell>
                      <TableCell />
                    </TableRow>
                  )}
                </>
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </CardContent>

      <Dialog open={Boolean(formulaire)} onClose={() => setFormulaire(null)} fullWidth maxWidth="sm">
        {formulaire && (
          <form onSubmit={ajouterFrais} noValidate>
            <DialogTitle>Ajouter un frais au dossier</DialogTitle>
            <DialogContent>
              <Stack spacing={2} sx={{ pt: 1 }}>
                {erreur && <Alert severity="error">{erreur}</Alert>}
                <TextField
                  select
                  label="Type de frais"
                  value={formulaire.typeFrais}
                  onChange={(event) =>
                    setFormulaire((valeurs) => ({ ...valeurs, typeFrais: event.target.value }))
                  }
                  required
                  autoFocus
                >
                  {Object.entries(TYPES_FRAIS).map(([code, libelle]) => (
                    <MenuItem key={code} value={code}>
                      {libelle}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  label="Montant (MAD)"
                  type="number"
                  value={formulaire.montant}
                  onChange={(event) =>
                    setFormulaire((valeurs) => ({ ...valeurs, montant: event.target.value }))
                  }
                  required
                  slotProps={{ htmlInput: { min: 0.01, step: 0.01 } }}
                />
                <TextField
                  select
                  label="À payer par"
                  value={formulaire.chargeClient ? 'client' : 'banque'}
                  onChange={(event) =>
                    setFormulaire((valeurs) => ({
                      ...valeurs,
                      chargeClient: event.target.value === 'client',
                    }))
                  }
                >
                  <MenuItem value="client">Le client</MenuItem>
                  <MenuItem value="banque">La banque</MenuItem>
                </TextField>
                <Typography variant="body2" color="text.secondary">
                  Un frais à la charge du client est ajouté au reste à payer du dossier.
                </Typography>
              </Stack>
            </DialogContent>
            <DialogActions sx={{ px: 3, pb: 2 }}>
              <Button onClick={() => setFormulaire(null)}>Annuler</Button>
              <Button type="submit" variant="contained" disabled={envoi || formulaire.montant === ''}>
                Enregistrer le frais
              </Button>
            </DialogActions>
          </form>
        )}
      </Dialog>
    </Card>
  )
}
