import { Navigate, Outlet } from 'react-router-dom'
import { Box, CircularProgress } from '@mui/material'
import { useAuth } from './useAuth.js'

/**
 * Protège un groupe de routes : il faut être connecté et, si `roles` est fourni, avoir l'un de ces rôles.
 * Le backend vérifie aussi les droits : cette protection sert seulement l'ergonomie.
 */
export default function RequireAuth({ roles, adminRedirectToDashboard = false }) {
  const { utilisateur, chargement } = useAuth()

  if (chargement) {
    return (
      <Box sx={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <CircularProgress />
      </Box>
    )
  }
  if (!utilisateur) {
    return <Navigate to="/login" replace />
  }
  if (roles && !roles.includes(utilisateur.role)) {
    const destination =
      adminRedirectToDashboard && utilisateur.role === 'ADMIN' ? '/dashboard' : '/'
    return <Navigate to={destination} replace />
  }
  return <Outlet />
}
