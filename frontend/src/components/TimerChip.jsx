import { Chip, Typography } from '@mui/material'
import AccessTimeIcon from '@mui/icons-material/AccessTime'
import WarningIcon from '@mui/icons-material/Warning'
import { decrireTimer } from '../constants.js'

/** Indicateur du timer de la phase amiable (US-06) : vert dans les temps, rouge en retard. */
export default function TimerChip({ timer, size = 'small' }) {
  const info = decrireTimer(timer)
  if (!info) {
    return (
      <Typography variant="body2" color="text.secondary" component="span">
        —
      </Typography>
    )
  }
  const enRetard = info.couleur === 'error'

  return (
    <Chip
      size={size}
      label={
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <AccessTimeIcon sx={{ fontSize: 16 }} />
          {enRetard && <WarningIcon sx={{ fontSize: 16 }} />}
          {info.libelle}
        </span>
      }
      color={info.couleur}
      variant="outlined"
      sx={{ fontWeight: 600 }}
    />
  )
}
