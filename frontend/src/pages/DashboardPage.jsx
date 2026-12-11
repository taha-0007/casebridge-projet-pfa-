import { useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Card,
  CardActionArea,
  CardContent,
  CircularProgress,
  Grid,
  Typography,
} from '@mui/material'
import { useNavigate } from 'react-router-dom'
import api, { messageErreur } from '../api/client.js'
import { useAuth } from '../auth/useAuth.js'
import PageTitre from '../components/PageTitre.jsx'
import { formatMontant } from '../constants.js'

export default function DashboardPage() {
  const { utilisateur } = useAuth()
  const navigate = useNavigate()
  const estResponsableService = utilisateur.role === 'RESPONSABLE_SERVICE'
  const [stats, setStats] = useState(null)
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState('')

  useEffect(() => {
    api
      .get(estResponsableService ? '/dashboard/responsable' : '/dashboard/stats')
      .then((reponse) => setStats(reponse.data))
      .catch((err) => setErreur(messageErreur(err)))
      .finally(() => setChargement(false))
  }, [estResponsableService])

  const cartes = stats
    ? estResponsableService
      ? [
          {
            titre: 'Dossiers amiables',
            valeur: stats.dossiersAmiables,
            icone: '📁',
            statut: 'AMIABLE',
          },
          {
            titre: 'Dossiers contentieux',
            valeur: stats.dossiersContentieux,
            icone: '⚖️',
            statut: 'CONTENTIEUX_CABINET',
          },
          {
            titre: 'Dossiers clôturés',
            valeur: stats.dossiersClotures,
            icone: '✅',
            statut: 'CLOTURE_SOLDE',
          },
          {
            titre: 'Montant initial total',
            valeur: formatMontant(stats.montantInitialTotal),
            icone: '📊',
            statut: 'TOUS',
          },
          {
            titre: 'Montant total recouvré',
            valeur: formatMontant(stats.montantTotalRecouvre),
            icone: '💰',
            statut: 'TOUS',
          },
        ]
      : [
          { titre: 'Dossiers totaux', valeur: stats.totalDossiers, icone: '📁' },
          {
            titre: 'Dossiers en contentieux',
            valeur: stats.dossiersContentieux,
            icone: '⚖️',
          },
          {
            titre: 'Montant total recouvré',
            valeur: formatMontant(stats.montantTotalRecouvre),
            icone: '💰',
          },
          { titre: 'Dossiers clôturés', valeur: stats.dossiersClotures, icone: '✅' },
        ]
    : []

  return (
    <>
      <PageTitre
        titre={estResponsableService ? 'Tableau de bord Responsable Service' : 'Tableau de bord Admin'}
        sousTitre={
          estResponsableService
            ? 'Suivi des dossiers amiables, contentieux et clôturés.'
            : 'Synthèse des dossiers et des performances de recouvrement.'
        }
      />
      {erreur && (
        <Alert severity="error" sx={{ mb: 2 }}>
          {erreur}
        </Alert>
      )}
      {chargement ? (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 8 }}>
          <CircularProgress />
        </Box>
      ) : (
        <Grid container spacing={2}>
          {cartes.map((carte) => (
            <Grid key={carte.titre} size={{ xs: 12, sm: 6, md: 3 }}>
              <Card variant="outlined" sx={{ height: '100%' }}>
                <CardActionArea
                  disabled={!estResponsableService}
                  onClick={() => navigate(`/dossiers?statut=${carte.statut}`)}
                  sx={{ height: '100%' }}
                >
                  <CardContent>
                    <Typography sx={{ fontSize: 30, mb: 1 }} aria-hidden="true">
                      {carte.icone}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {carte.titre}
                    </Typography>
                    <Typography variant="h5" sx={{ mt: 0.5, fontWeight: 800 }}>
                      {carte.valeur}
                    </Typography>
                  </CardContent>
                </CardActionArea>
              </Card>
            </Grid>
          ))}
        </Grid>
      )}
    </>
  )
}
