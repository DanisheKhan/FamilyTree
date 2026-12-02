import { Navigate, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/layout/AppShell'
import { PhotoLightboxProvider } from './components/ui/PhotoLightbox'
import { ExportPage } from './features/admin/ExportPage'
import { MembersPage } from './features/admin/MembersPage'
import { LoginPage } from './features/auth/LoginPage'
import { ProtectedRoute } from './features/auth/ProtectedRoute'
import { LanguageProvider } from './features/i18n/LanguageProvider'
import { PeopleListPage } from './features/people/PeopleListPage'
import { PersonFormPage } from './features/people/PersonFormPage'
import { PersonProfilePage } from './features/people/PersonProfilePage'
import { TreePage } from './features/tree/TreePage'
import { TreeViewProvider } from './features/tree/TreeViewContext'

export function AppRoutes() {
  return (
    <LanguageProvider>
      <PhotoLightboxProvider>
        <Routes>
        <Route path="/login" element={<LoginPage />} />

        <Route
          element={
            <TreeViewProvider>
              <AppShell />
            </TreeViewProvider>
          }
        >
          <Route path="/" element={<TreePage />} />
          <Route path="/people" element={<PeopleListPage />} />
          <Route path="/people/:id" element={<PersonProfilePage />} />

          <Route
            path="/people/new"
            element={
              <ProtectedRoute allowedRoles={['editor', 'admin']}>
                <PersonFormPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/people/:id/edit"
            element={
              <ProtectedRoute allowedRoles={['editor', 'admin']}>
                <PersonFormPage />
              </ProtectedRoute>
            }
          />

          <Route
            path="/admin/members"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <MembersPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/admin/export"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <ExportPage />
              </ProtectedRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </PhotoLightboxProvider>
    </LanguageProvider>
  )
}
