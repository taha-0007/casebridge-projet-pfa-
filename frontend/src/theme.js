import { createTheme } from '@mui/material/styles'
import { frFR } from '@mui/material/locale'

const theme = createTheme(
  {
    palette: {
      primary: { main: '#2563EB' },
      secondary: { main: '#00897b' },
      background: { default: '#F8F9FA', paper: '#FFFFFF' },
      text: { primary: '#1E293B' },
    },
    typography: {
      fontFamily: '"Inter", "Roboto", "Helvetica Neue", Arial, sans-serif',
      fontVariantNumeric: 'tabular-nums',
    },
    shape: { borderRadius: 12 },
    components: {
      MuiCard: {
        styleOverrides: {
          root: {
            backgroundColor: '#FFFFFF',
            border: '1px solid #E2E8F0',
            borderRadius: 12,
            boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          },
        },
      },
      MuiButton: {
        styleOverrides: {
          root: {
            borderRadius: 8,
            boxShadow: 'none',
            textTransform: 'none',
            '&:hover': { boxShadow: 'none' },
          },
        },
      },
    },
  },
  // Textes internes des composants MUI en français (« Fermer », « Aucune option »…)
  frFR,
)

export default theme
