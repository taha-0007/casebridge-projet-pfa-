import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Drawer,
  IconButton,
  List,
  ListItemButton,
  ListItemText,
  Toolbar,
  Typography,
  useMediaQuery,
} from '@mui/material'
import { useTheme } from '@mui/material/styles'
import { useAuth } from '../auth/useAuth.js'
import { ROLES, menuPour } from '../constants.js'

const LARGEUR_MENU = 248

function initiales(nom) {
  return nom
    .replace(/^Me\s+/, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0].toUpperCase())
    .join('')
}

/** Cadre commun des pages connectées : barre du haut, menu latéral selon le rôle, contenu. */
export default function AppLayout() {
  const { utilisateur, deconnecter } = useAuth()
  const navigate = useNavigate()
  const theme = useTheme()
  const grandEcran = useMediaQuery(theme.breakpoints.up('md'), { noSsr: true })
  const [menuOuvert, setMenuOuvert] = useState(false)

  const quitter = () => {
    deconnecter()
    navigate('/login', { replace: true })
  }

  const entreesMenu = menuPour(utilisateur.role).filter(
    (entree) =>
      utilisateur.role !== 'ADMIN' || !['/dossiers', '/clients'].includes(entree.to),
  )
  const stylePapier = { width: LARGEUR_MENU, boxSizing: 'border-box', borderRight: '1px solid', borderColor: 'divider' }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar position="fixed" elevation={0} sx={{ zIndex: (t) => t.zIndex.drawer + 1 }}>
        <Toolbar>
          {!grandEcran && (
            <IconButton
              color="inherit"
              edge="start"
              aria-label="Ouvrir le menu"
              onClick={() => setMenuOuvert(true)}
              sx={{ mr: 1, fontSize: 22 }}
            >
              ☰
            </IconButton>
          )}
          <Typography variant="h6" component="div" sx={{ fontWeight: 800, letterSpacing: 0.3, flexGrow: 1 }}>
            CaseBridge
          </Typography>
          <Box sx={{ display: { xs: 'none', sm: 'block' }, textAlign: 'right', mr: 1.5 }}>
            <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
              {utilisateur.nom}
            </Typography>
            <Typography variant="caption" sx={{ opacity: 0.85 }}>
              {ROLES[utilisateur.role]}
              {utilisateur.cabinetNom ? ` · ${utilisateur.cabinetNom}` : ''}
            </Typography>
          </Box>
          <Avatar sx={{ bgcolor: 'secondary.main', width: 36, height: 36, fontSize: 15, mr: 1.5 }}>
            {initiales(utilisateur.nom)}
          </Avatar>
          <Button color="inherit" variant="outlined" size="small" onClick={quitter}>
            Déconnexion
          </Button>
        </Toolbar>
      </AppBar>

      <Drawer
        variant={grandEcran ? 'permanent' : 'temporary'}
        open={grandEcran || menuOuvert}
        onClose={() => setMenuOuvert(false)}
        sx={
          grandEcran
            ? { width: LARGEUR_MENU, flexShrink: 0, '& .MuiDrawer-paper': stylePapier }
            : { '& .MuiDrawer-paper': stylePapier }
        }
      >
        <Toolbar />
        <List sx={{ px: 1.5, py: 2 }}>
          {entreesMenu.map((entree) => (
            <ListItemButton
              key={entree.to}
              component={NavLink}
              to={entree.to}
              onClick={() => setMenuOuvert(false)}
              sx={{
                borderRadius: 2,
                mb: 0.5,
                '&.active': {
                  bgcolor: 'primary.main',
                  color: 'primary.contrastText',
                  '&:hover': { bgcolor: 'primary.dark' },
                },
              }}
            >
              <ListItemText primary={entree.label} />
            </ListItemButton>
          ))}
        </List>
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 4 } }}>
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  )
}
