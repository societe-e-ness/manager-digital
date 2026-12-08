import { createBrowserRouter, Navigate } from 'react-router'
import { AdministrationPage } from './pages/AdministrationPage.tsx'
import { AgencePage } from './pages/AgencePage.tsx'
import { AutoriserPage } from './pages/AutoriserPage.tsx'
import { ConfidentialitePage } from './pages/ConfidentialitePage.tsx'
import { ConnexionPage } from './pages/ConnexionPage.tsx'
import { HomePage } from './pages/HomePage.tsx'
import { ReseauxSociauxPage } from './pages/ReseauxSociauxPage.tsx'

export const router = createBrowserRouter([
  {
    path: '/',
    element: <HomePage />,
  },
  {
    path: '/connexion',
    element: <ConnexionPage />,
  },
  {
    // autorisation du Plugin WP (OAuth) : l'API y envoie l'utilisateur
    path: '/autoriser',
    element: <AutoriserPage />,
  },
  {
    // publique : politique de confidentialité et instructions de suppression (#suppression) de l'app Meta
    path: '/confidentialite',
    element: <ConfidentialitePage />,
  },
  {
    path: '/reseaux-sociaux',
    element: <ReseauxSociauxPage />,
  },
  // l'Administration, réservée à l'agence (l'API refuse les autres en 403) : deux pages, Clients et Agence
  {
    path: '/administration',
    element: <Navigate to="/administration/clients" replace />,
  },
  {
    path: '/administration/clients',
    element: <AdministrationPage />,
  },
  {
    path: '/administration/agence',
    element: <AgencePage />,
  },
])
