/** Tests des gardes de routes : redirection vers la connexion sans session,
 * restriction par rôle, accès accordé au rôle autorisé. */

import { describe, it, expect, beforeEach } from 'vitest'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { FournisseurAuth } from '../context/AuthContext'
import { RouteProtegee, RouteRoles } from './RouteProtegee'
import { connexionDemo, deconnecter, MDP_DEMO } from '../test/helpers'
import { reinitialiserDb } from '../api/mock/db'

function rendre(routes) {
  return render(
    <FournisseurAuth>
      <MemoryRouter initialEntries={['/test']}>
        <Routes>
          <Route path="/test" element={routes.protégée} />
          <Route path="/connexion" element={<p>Page de connexion</p>} />
          <Route path="/explorateur" element={<p>Explorateur</p>} />
          {routes.autres}
        </Routes>
      </MemoryRouter>
    </FournisseurAuth>
  )
}

beforeEach(() => {
  reinitialiserDb()
  deconnecter()
})

describe('RouteProtegee', () => {
  it('redirige vers la connexion sans session', async () => {
    rendre({ protégée: <RouteProtegee><p>Zone protégée</p></RouteProtegee> })
    await waitFor(() => expect(screen.getByText('Page de connexion')).toBeInTheDocument())
    expect(screen.queryByText('Zone protégée')).not.toBeInTheDocument()
  })

  it('affiche la zone protégée avec une session valide', async () => {
    await connexionDemo('ENSPD-2023-0154', MDP_DEMO)
    rendre({ protégée: <RouteProtegee><p>Zone protégée</p></RouteProtegee> })
    await waitFor(() => expect(screen.getByText('Zone protégée')).toBeInTheDocument(), { timeout: 4000 })
  })
})

describe('RouteRoles', () => {
  it('redirige vers l\u2019explorateur si le rôle ne correspond pas', async () => {
    await connexionDemo('ENSPD-2023-0154', MDP_DEMO) // étudiant
    rendre({
      protégée: <RouteRoles roles={['ADMINISTRATEUR']}><p>Espace administrateur</p></RouteRoles>,
    })
    await waitFor(() => expect(screen.getByText('Explorateur')).toBeInTheDocument(), { timeout: 4000 })
    expect(screen.queryByText('Espace administrateur')).not.toBeInTheDocument()
  })

  it('autorise l\u2019accès au rôle correspondant', async () => {
    await connexionDemo('MOD-0017', MDP_DEMO) // modérateur
    rendre({
      protégée: <RouteRoles roles={['MODERATEUR']}><p>Espace modération</p></RouteRoles>,
    })
    await waitFor(() => expect(screen.getByText('Espace modération')).toBeInTheDocument(), { timeout: 4000 })
  })
})
