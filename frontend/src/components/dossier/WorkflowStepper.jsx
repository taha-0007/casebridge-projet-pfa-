import { Stack, Step, StepLabel, Stepper, Typography } from '@mui/material'
import { formatDateHeure } from '../../constants.js'

const ETAPES = ['Amiable', 'Relance 1', 'Relance 2', 'Cabinet', 'Justice', 'Clôturé']

function etapeActive(statut) {
  switch (statut) {
    case 'AMIABLE_RELANCE_1':
      return 1
    case 'AMIABLE_RELANCE_2':
      return 2
    case 'CONTENTIEUX_CABINET':
      return 3
    case 'CONTENTIEUX_JUSTICE':
      return 4
    case 'CLOTURE_SOLDE':
    case 'CLOTURE_IRRECOUVRABLE':
      return 5
    default:
      return 0
  }
}

export default function WorkflowStepper({ dossier }) {
  return (
    <Stack spacing={2} sx={{ pt: 1 }}>
      <Stepper activeStep={etapeActive(dossier.statut)} orientation="vertical">
        {ETAPES.map((etape) => (
          <Step key={etape}>
            <StepLabel>{etape}</StepLabel>
          </Step>
        ))}
      </Stepper>
      <Typography variant="body2" color="text.secondary">
        Créé le {formatDateHeure(dossier.dateCreation)}
      </Typography>
    </Stack>
  )
}
