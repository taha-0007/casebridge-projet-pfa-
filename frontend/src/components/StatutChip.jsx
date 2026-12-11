import { Chip } from '@mui/material'
import { STATUTS_DOSSIER } from '../constants.js'

/** Pastille colorée du statut d'un dossier. */
export default function StatutChip({ statut, size = 'small' }) {
  const info = STATUTS_DOSSIER[statut] ?? { label: statut, color: 'default' }
  const couleur = statut?.startsWith('AMIABLE')
    ? 'warning'
    : statut?.startsWith('CONTENTIEUX')
      ? 'error'
      : statut?.startsWith('CLOTURE')
        ? 'success'
        : info.color

  return (
    <Chip
      size={size}
      label={info.label}
      color={couleur}
      variant="outlined"
      sx={{ fontWeight: 600 }}
    />
  )
}
