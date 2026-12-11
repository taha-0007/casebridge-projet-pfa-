import { Navigate, Route, Routes } from 'react-router-dom'
import RequireAuth from './auth/RequireAuth.jsx'
import { useAuth } from './auth/useAuth.js'
import AppLayout from './components/AppLayout.jsx'
import { PROFILS_METIER, accueilPour } from './constants.js'
import AuditPage from './pages/AuditPage.jsx'
import CabinetsPage from './pages/CabinetsPage.jsx'
import ClientsPage from './pages/ClientsPage.jsx'
import DossierDetailPage from './pages/DossierDetailPage.jsx'
import DossiersPage from './pages/DossiersPage.jsx'
import DashboardPage from './pages/DashboardPage.jsx'
import LoginPage from './pages/LoginPage.jsx'
import PaiementsPage from './pages/PaiementsPage.jsx'
import UtilisateursPage from './pages/UtilisateursPage.jsx'

function Accueil() {
  const { utilisateur } = useAuth()
  return <Navigate to={accueilPour(utilisateur.role)} replace />
}

/** Routes de l'application : chaque groupe n'est ouvert qu'aux rôles indiqués. */
export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<RequireAuth />}>
        <Route path="/" element={<AppLayout />}>
          <Route index element={<Accueil />} />
          <Route element={<RequireAuth roles={['RESPONSABLE_SERVICE']} adminRedirectTo="/utilisateurs" />}>
            <Route path="dashboard" element={<DashboardPage />} />
          </Route>
          <Route element={<RequireAuth roles={['ADMIN']} />}>
            <Route path="utilisateurs" element={<UtilisateursPage />} />
            <Route path="audit" element={<AuditPage />} />
          </Route>
          <Route element={<RequireAuth roles={['ADMIN', 'RESPONSABLE_SERVICE']} />}>
            <Route path="cabinets" element={<CabinetsPage />} />
          </Route>
          <Route element={<RequireAuth roles={PROFILS_METIER} adminRedirectTo="/dashboard" />}>
            <Route path="clients" element={<ClientsPage />} />
          </Route>
          <Route element={<RequireAuth roles={['CONTROLEUR_FINANCIER']} />}>
            <Route path="paiements" element={<PaiementsPage />} />
          </Route>
          <Route element={<RequireAuth roles={[...PROFILS_METIER, 'AVOCAT']} adminRedirectTo="/dashboard" />}>
            <Route path="dossiers" element={<DossiersPage />} />
            <Route path="dossiers/:id" element={<DossierDetailPage />} />
          </Route>
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
