import { Stack, Step, StepLabel, Stepper, Typography } from '@mui/material'
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined'
import BusinessCenterOutlinedIcon from '@mui/icons-material/BusinessCenterOutlined'
import GavelIcon from '@mui/icons-material/Gavel'
import CheckCircleIcon from '@mui/icons-material/CheckCircle'
import { formatDateHeure } from '../../constants.js'

const ETAPES = [
  { label: 'Amiable', Icone: EmailOutlinedIcon },
  { label: 'Relance 1', Icone: EmailOutlinedIcon },
  { label: 'Relance 2', Icone: EmailOutlinedIcon },
  { label: 'Cabinet', Icone: BusinessCenterOutlinedIcon },
  { label: 'Justice', Icone: GavelIcon },
  { label: 'Clôturé', Icone: CheckCircleIcon },
]

function IconeEtape({ icon, active, completed }) {
  const { Icone } = ETAPES[Number(icon) - 1]
  return (
    <Icone
      sx={{
        fontSize: 22,
        color: active || completed ? 'primary.main' : 'action.disabled',
      }}
    />
  )
}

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
          <Step key={etape.label}>
            <StepLabel StepIconComponent={IconeEtape}>{etape.label}</StepLabel>
          </Step>
        ))}
      </Stepper>
      <Typography variant="body2" color="text.secondary">
        Créé le {formatDateHeure(dossier.dateCreation)}
      </Typography>
    </Stack>
  )
}
