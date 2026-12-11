import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  AppBar,
  Avatar,
  Box,
  Button,
  Chip,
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
import MenuIcon from '@mui/icons-material/Menu'
import DashboardIcon from '@mui/icons-material/Dashboard'
import FolderIcon from '@mui/icons-material/Folder'
import PeopleIcon from '@mui/icons-material/People'
import ManageAccountsIcon from '@mui/icons-material/ManageAccounts'
import BusinessIcon from '@mui/icons-material/Business'
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong'
import FactCheckIcon from '@mui/icons-material/FactCheck'
import LogoutIcon from '@mui/icons-material/Logout'
import { useAuth } from '../auth/useAuth.js'
import { ROLES, menuPour } from '../constants.js'

const LARGEUR_MENU = 248

const ICONES_MENU = {
  '/dashboard': DashboardIcon,
  '/dossiers': FolderIcon,
  '/clients': PeopleIcon,
  '/utilisateurs': ManageAccountsIcon,
  '/cabinets': BusinessIcon,
  '/paiements': ReceiptLongIcon,
  '/audit': FactCheckIcon,
}

function initiales(nom) {
  return nom
    .replace(/^Me\s+/, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((mot) => mot[0].toUpperCase())
    .join('')
}

function couleurRole(role) {
  if (role === 'ADMIN') return 'error'
  if (role === 'AGENT_RECOUVREMENT') return 'primary'
  if (role === 'RESPONSABLE_SERVICE' || role === 'RESPONSABLE_RECOUVREMENT') return 'secondary'
  if (role === 'CONTROLEUR_FINANCIER') return 'success'
  return 'default'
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

  const entreesMenu = menuPour(utilisateur.role).filter((entree) => {
    if (utilisateur.role === 'ADMIN' && ['/dashboard', '/dossiers', '/clients'].includes(entree.to)) {
      return false
    }
    return true
  })
  const stylePapier = {
    width: LARGEUR_MENU,
    boxSizing: 'border-box',
    bgcolor: 'background.paper',
    borderRight: '1px solid',
    borderColor: 'divider',
  }

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh' }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          zIndex: (t) => t.zIndex.drawer + 1,
          bgcolor: 'background.paper',
          color: 'text.primary',
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Toolbar>
          {!grandEcran && (
            <IconButton
              edge="start"
              aria-label="Ouvrir le menu"
              onClick={() => setMenuOuvert(true)}
              sx={{ mr: 1 }}
            >
              <MenuIcon />
            </IconButton>
          )}
          <Typography variant="h6" component="div" sx={{ fontWeight: 800, letterSpacing: 0.3, flexGrow: 1 }}>
            CaseBridge
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mr: { xs: 1, sm: 2 } }}>
            <Avatar sx={{ bgcolor: 'primary.main', width: 36, height: 36, fontSize: 15 }}>
              {initiales(utilisateur.nom)}
            </Avatar>
            <Box sx={{ display: { xs: 'none', sm: 'block' } }}>
              <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3 }}>
                {utilisateur.nom}
              </Typography>
              {utilisateur.cabinetNom && (
                <Typography variant="caption" color="text.secondary">
                  {utilisateur.cabinetNom}
                </Typography>
              )}
            </Box>
            <Chip
              label={ROLES[utilisateur.role]}
              color={couleurRole(utilisateur.role)}
              size="small"
              sx={{
                maxWidth: { xs: 120, sm: 'none' },
                fontWeight: 600,
                '& .MuiChip-label': {
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                },
              }}
            />
          </Box>
          <Button
            color="inherit"
            variant="outlined"
            size="small"
            startIcon={<LogoutIcon />}
            onClick={quitter}
          >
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
          {entreesMenu.map((entree) => {
            const Icone = ICONES_MENU[entree.to]
            return (
              <ListItemButton
                key={entree.to}
                component={NavLink}
                to={entree.to}
                onClick={() => setMenuOuvert(false)}
                sx={{
                  borderRadius: 2,
                  mb: 0.5,
                  color: 'text.secondary',
                  '&.active': {
                    bgcolor: '#EFF6FF',
                    color: 'primary.main',
                    '&:hover': { bgcolor: '#DBEAFE' },
                  },
                }}
              >
                {Icone && <Icone sx={{ mr: 1.5, color: 'inherit', fontSize: 21 }} />}
                <ListItemText primary={entree.label} />
              </ListItemButton>
            )
          })}
        </List>
      </Drawer>

      <Box component="main" sx={{ flexGrow: 1, minWidth: 0, p: { xs: 2, md: 4 } }}>
        <Toolbar />
        <Outlet />
      </Box>
    </Box>
  )
}
