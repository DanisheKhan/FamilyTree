import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ToastProvider } from './components/ui/Toast'
import { AuthContext } from './features/auth/useSession'
import { AppRoutes } from './routes'

const { testPersons, testUnions, testLinks } = vi.hoisted(() => ({
  testPersons: [
    { id: 'abdul', first_name: 'Abdul', last_name: 'Khan', nickname: 'Dada Jaan', gender: 'male', birth_date: '1930-01-01', birth_precision: 'year', death_date: '2002-05-14', is_living: false, birth_place: 'Peshawar', current_city: null, occupation: 'Engineer', photo_path: 'https://example.com/abdul.jpg' },
    { id: 'rahima', first_name: 'Rahima', last_name: 'Khan', nickname: null, gender: 'female', birth_date: '1935-01-01', birth_precision: 'year', death_date: '2008-11-02', is_living: false, birth_place: 'Peshawar', current_city: null, occupation: null },
    { id: 'yusuf', first_name: 'Yusuf', last_name: 'Khan', nickname: null, gender: 'male', birth_date: '1953-06-15', birth_precision: 'day', death_date: null, is_living: true, birth_place: 'Peshawar', current_city: 'Islamabad', occupation: 'Physician' },
    { id: 'ismail', first_name: 'Ismail', last_name: 'Khan', nickname: null, gender: 'male', birth_date: '1956-09-01', birth_precision: 'month', death_date: null, is_living: true, birth_place: 'Peshawar', current_city: 'Karachi', occupation: 'Architect' },
    { id: 'amina', first_name: 'Amina', last_name: 'Siddiqui', nickname: null, gender: 'female', birth_date: '1956-03-20', birth_precision: 'day', death_date: '1988-09-12', is_living: false, birth_place: 'Rawalpindi', current_city: null, occupation: 'Teacher' },
    { id: 'sakina', first_name: 'Sakina', last_name: 'Qureshi', nickname: null, gender: 'female', birth_date: '1962-01-01', birth_precision: 'year', death_date: null, is_living: true, birth_place: 'Multan', current_city: 'Islamabad', occupation: null },
    { id: 'noor', first_name: 'Noor', last_name: 'Malik', nickname: null, gender: 'female', birth_date: '1960-04-11', birth_precision: 'day', death_date: null, is_living: true, birth_place: 'Lahore', current_city: 'Karachi', occupation: null },
    { id: 'farhan', first_name: 'Farhan', last_name: 'Khan', nickname: null, gender: 'male', birth_date: '1980-03-14', birth_precision: 'day', death_date: null, is_living: true, birth_place: 'Islamabad', current_city: 'Islamabad', occupation: 'Engineer' },
    { id: 'ayesha', first_name: 'Ayesha', last_name: 'Khan', nickname: null, gender: 'female', birth_date: '1983-07-25', birth_precision: 'day', death_date: null, is_living: true, birth_place: 'Karachi', current_city: 'Islamabad', occupation: 'Doctor' },
    { id: 'sana', first_name: 'Sana', last_name: 'Khan', nickname: null, gender: 'female', birth_date: '1992-01-01', birth_precision: 'year', death_date: null, is_living: true, birth_place: 'Islamabad', current_city: 'Lahore', occupation: 'Designer' },
    { id: 'zoya', first_name: 'Zoya', last_name: 'Khan', nickname: null, gender: 'female', birth_date: '2010-08-09', birth_precision: 'day', death_date: null, is_living: true, birth_place: 'Islamabad', current_city: 'Islamabad', occupation: 'Student' },
  ],
  testUnions: [
    { id: 'u1', partner1_id: 'abdul', partner2_id: 'rahima', status: 'widowed', start_date: '1950-04-10', end_date: '2002-05-14' },
    { id: 'u2', partner1_id: 'yusuf', partner2_id: 'amina', status: 'widowed', start_date: '1978-05-15', end_date: '1988-09-12' },
    { id: 'u3', partner1_id: 'yusuf', partner2_id: 'sakina', status: 'married', start_date: '1990-02-18', end_date: null },
    { id: 'u4', partner1_id: 'ismail', partner2_id: 'noor', status: 'married', start_date: '1981-11-08', end_date: null },
    { id: 'u5', partner1_id: 'farhan', partner2_id: 'ayesha', status: 'married', start_date: '2008-10-18', end_date: null },
  ],
  testLinks: [
    { child_id: 'yusuf', parent_id: 'abdul', kind: 'biological' },
    { child_id: 'yusuf', parent_id: 'rahima', kind: 'biological' },
    { child_id: 'ismail', parent_id: 'abdul', kind: 'biological' },
    { child_id: 'ismail', parent_id: 'rahima', kind: 'biological' },
    { child_id: 'farhan', parent_id: 'yusuf', kind: 'biological' },
    { child_id: 'farhan', parent_id: 'amina', kind: 'biological' },
    { child_id: 'sana', parent_id: 'yusuf', kind: 'biological' },
    { child_id: 'sana', parent_id: 'sakina', kind: 'biological' },
    { child_id: 'ayesha', parent_id: 'ismail', kind: 'biological' },
    { child_id: 'ayesha', parent_id: 'noor', kind: 'biological' },
    { child_id: 'zoya', parent_id: 'farhan', kind: 'biological' },
    { child_id: 'zoya', parent_id: 'ayesha', kind: 'biological' },
  ],
}))

vi.mock('./features/people/useFamilyData', async () => {
  const { buildFamilyGraph } = await import('./lib/relations/graph')
  const graph = buildFamilyGraph(testPersons, testUnions, testLinks)
  return {
    FAMILY_GRAPH_QUERY_KEY: ['family-graph'],
    useFamilyData: () => ({
      persons: testPersons,
      unions: testUnions,
      parentChild: testLinks,
      settings: { id: 1, default_root_person_id: 'abdul', creator_person_id: 'farhan' },
      graph,
      isLoading: false,
      error: null,
    }),
    useInvalidateFamilyData: () => vi.fn(),
  }
})

// Mock ResizeObserver used by react-zoom-pan-pinch / layout containers in jsdom
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  globalThis.ResizeObserver = MockResizeObserver
  window.localStorage.clear()
})

function renderAt(route, role = 'guest') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  const authValue = {
    session: role === 'guest' ? null : { user: { id: 'u1', email: `${role}@khan.test` } },
    user: role === 'guest' ? null : { id: 'u1', email: `${role}@khan.test` },
    profile:
      role === 'guest'
        ? null
        : { user_id: 'u1', email: `${role}@khan.test`, display_name: role, role, person_id: null },
    role,
    canEdit: role === 'editor' || role === 'admin',
    isAdmin: role === 'admin',
    loading: false,
    refreshProfile: vi.fn(),
    signIn: vi.fn(),
    signOut: vi.fn(),
  }

  return render(
    <QueryClientProvider client={queryClient}>
      <AuthContext.Provider value={authValue}>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>
            <AppRoutes />
          </MemoryRouter>
        </ToastProvider>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
}

describe('Khan Family Tree role access and redesigned screens', () => {
  it('renders canvas-first public tree read-only for guests and opens drawer on card click', () => {
    renderAt('/', 'guest')
    expect(screen.getByText('The Khan Family Tree')).toBeInTheDocument()
    expect(screen.getByText('First cousins')).toBeInTheDocument()
    expect(screen.getByText(/Under Ismail Khan/)).toBeInTheDocument()
    expect(screen.getByText('Sign in')).toBeInTheDocument()
    expect(screen.getByTitle('Reset zoom to 100%')).toBeInTheDocument()
    expect(screen.queryByText('Add Person')).not.toBeInTheDocument()
    expect(screen.queryByText('Admin')).not.toBeInTheDocument()
    expect(screen.queryByText('View Profile')).not.toBeInTheDocument()

    // Clicking Farhan card opens the right-side Inspector Drawer without edit controls
    const farhanMatches = screen.getAllByText('Farhan Khan')
    const farhanCardBtn = farhanMatches.find((el) => el.closest('button'))
    expect(farhanCardBtn).toBeTruthy()
    fireEvent.click(farhanCardBtn)
    expect(screen.getByText('View Profile')).toBeInTheDocument()
    expect(screen.queryByText('Edit Bio')).not.toBeInTheDocument()

    // Clicking a relative inside Inspector selects them seamlessly
    const parentBtn = screen
      .getAllByText('Yusuf Khan')
      .map((el) => el.closest('button'))
      .find((btn) => btn && btn.closest('aside'))
    expect(parentBtn).toBeTruthy()
    fireEvent.click(parentBtn)
    expect(screen.getAllByText('Sakina Qureshi').length).toBeGreaterThan(0)

    // Searching in topbar on / locates the person on the tree without leaving the page
    const topSearch = screen.getByLabelText('Search family members')
    fireEvent.change(topSearch, { target: { value: 'Zoya' } })
    fireEvent.keyDown(topSearch, { key: 'Enter' })
    expect(screen.getByText('The Khan Family Tree')).toBeInTheDocument()
    expect(screen.getAllByText('Student').length).toBeGreaterThan(0)
  })

  it('shows editor controls in topbar and inspector without admin controls', () => {
    renderAt('/', 'editor')
    expect(screen.getAllByText('Add Person').length).toBeGreaterThan(0)
    expect(screen.queryByText('Admin')).not.toBeInTheDocument()

    // Selecting a card exposes quick-link editing bar in drawer
    const farhanMatches = screen.getAllByText('Farhan Khan')
    const farhanCardBtn = farhanMatches.find((el) => el.closest('button'))
    fireEvent.click(farhanCardBtn)
    expect(screen.getByText('Edit Bio')).toBeInTheDocument()
  })

  it('shows admin menu with Members & Roles and Export Data for admin role', () => {
    renderAt('/', 'admin')
    expect(screen.getAllByText('Add Person').length).toBeGreaterThan(0)
    const adminBtn = screen.getByRole('button', { name: 'Admin menu' })
    fireEvent.click(adminBtn)
    expect(screen.getAllByText('Members & Roles').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Export Data').length).toBeGreaterThan(0)
  })

  it('shows half sibling, cousin marriage, and life timeline on Person Profile', () => {
    renderAt('/people/farhan', 'guest')
    expect(screen.getByRole('heading', { name: 'Farhan Khan' })).toBeInTheDocument()
    expect(screen.getAllByText('First cousins').length).toBeGreaterThanOrEqual(2)
    expect(screen.getByText('Half sibling')).toBeInTheDocument()
    expect(screen.getByText('LIFE TIMELINE')).toBeInTheDocument()
    expect(screen.queryByText('Add Parent')).not.toBeInTheDocument()
  })

  it('renders People directory with status & generation filtering and hides login signup link', () => {
    renderAt('/people', 'guest')
    expect(screen.getByRole('heading', { name: 'People' })).toBeInTheDocument()
    expect(screen.getByLabelText('Filter by generation')).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Filter by status'), {
      target: { value: 'deceased' },
    })
    expect(screen.getAllByText('Abdul Khan').length).toBeGreaterThanOrEqual(1)
    expect(screen.queryByText('Farhan Khan')).not.toBeInTheDocument()

    renderAt('/login', 'guest')
    expect(screen.getByText('Sign in to edit')).toBeInTheDocument()
    expect(screen.getByText('View Family Tree without signing in')).toBeInTheDocument()
    expect(screen.queryByText(/sign up/i)).not.toBeInTheDocument()
  })

  it('opens Relationship Finder from Compare button and traces connection path inline', () => {
    renderAt('/', 'guest')
    const compareBtn = screen.getByTitle('Compare relationship between two members')
    fireEvent.click(compareBtn)

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Relationship Finder')).toBeInTheDocument()
    expect(within(dialog).getByText('Choose second person')).toBeInTheDocument()

    const filterInput = within(dialog).getByLabelText('Filter family members to compare')
    fireEvent.change(filterInput, { target: { value: 'Zoya' } })
    const zoyaOption = within(dialog).getByText('Zoya Khan').closest('button')
    expect(zoyaOption).toBeTruthy()
    fireEvent.click(zoyaOption)

    expect(within(dialog).getByText('Great-Grandparent / Grandchild')).toBeInTheDocument()
    expect(within(dialog).getByText('CONNECTION PATH')).toBeInTheDocument()
  })

  it('opens Lines & Relations Guide and restricts photo upload to editors/admins', () => {
    renderAt('/', 'guest')
    expect(screen.queryByLabelText('Upload photo for Farhan Khan')).not.toBeInTheDocument()

    const guideBtn = screen.getByTitle('Lines and relations visual guide')
    fireEvent.click(guideBtn)
    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Lines & Relations Guide')).toBeInTheDocument()
    expect(within(dialog).getByText('Married (Active Union)')).toBeInTheDocument()
    expect(within(dialog).getByText('Adopted Lineage')).toBeInTheDocument()

    renderAt('/', 'editor')
    const photoBtns = screen.getAllByLabelText('Upload photo for Farhan Khan')
    expect(photoBtns.length).toBeGreaterThan(0)
    fireEvent.click(photoBtns[0])
    expect(screen.getByText('Portrait for Farhan Khan')).toBeInTheDocument()
  })

  it('shows relation hover popup when hovering a union marker on the tree', () => {
    const { container } = renderAt('/', 'guest')
    const unionHitCircle = container.querySelector('svg circle.cursor-help')
    expect(unionHitCircle).toBeTruthy()
    fireEvent.mouseEnter(unionHitCircle, { clientX: 400, clientY: 220 })
    const statusBox = screen.getByRole('status')
    expect(within(statusBox).getByText('Abdul Khan & Rahima Khan')).toBeInTheDocument()
    expect(within(statusBox).getByText('Widowed Union')).toBeInTheDocument()

    // Toggling minimap and zoom buttons works cleanly without runtime errors
    const minimapBtn = screen.getByRole('button', { name: 'Toggle minimap' })
    fireEvent.click(minimapBtn)
    expect(minimapBtn.className).toContain('bg-primary')
    fireEvent.click(screen.getByRole('button', { name: 'Zoom in' }))
    fireEvent.click(screen.getByTitle('Reset zoom to 100%'))
    expect(screen.getByTitle('Reset zoom to 100%')).toBeInTheDocument()
  })

  it('opens full portrait lightbox when clicking on a person photo thumbnail', () => {
    renderAt('/', 'guest')
    const photoBtn = screen.getByRole('button', { name: 'View photo of Abdul Khan' })
    fireEvent.mouseDown(photoBtn)
    fireEvent.mouseUp(photoBtn)
    fireEvent.click(photoBtn)
    const dialog = screen.getByRole('dialog', { name: 'Photo of Abdul Khan' })
    expect(dialog).toBeInTheDocument()
    expect(within(dialog).getByRole('img', { name: 'Abdul Khan' })).toHaveAttribute(
      'src',
      'https://example.com/abdul.jpg',
    )
    expect(within(dialog).queryByRole('button', { name: 'Replace photo of Abdul Khan' })).not.toBeInTheDocument()
    fireEvent.click(within(dialog).getByRole('button', { name: 'Close photo viewer' }))
    expect(screen.queryByRole('dialog', { name: 'Photo of Abdul Khan' })).not.toBeInTheDocument()
  })

  it('allows editors to launch photo replacement directly from the portrait lightbox', () => {
    renderAt('/', 'editor')
    const editorPhotoBtn = screen.getByRole('button', { name: 'View photo of Abdul Khan' })
    fireEvent.click(editorPhotoBtn)
    const editorDialog = screen.getByRole('dialog', { name: 'Photo of Abdul Khan' })
    const replaceBtn = within(editorDialog).getByRole('button', { name: 'Replace photo of Abdul Khan' })
    fireEvent.click(replaceBtn)
    expect(screen.getByText('Portrait for Abdul Khan')).toBeInTheDocument()
  })

  it('opens Relatives & Relations directory and switches to Urdu with font-urdu Jami Nuri styling', () => {
    renderAt('/', 'guest')
    const relativesBtn = screen.getByTitle('View relatives and relations in English, Hindi, and Urdu')
    fireEvent.click(relativesBtn)

    const dialog = screen.getByRole('dialog')
    expect(within(dialog).getByText('Relatives & Relations')).toBeInTheDocument()
    // Strictly active language in English mode (Son, without mixing Urdu/Hindi)
    expect(within(dialog).getAllByText('Yusuf Khan').length).toBeGreaterThan(0)
    expect(within(dialog).getAllByText('Son').length).toBeGreaterThan(0)
    expect(within(dialog).queryByText('بیٹا')).not.toBeInTheDocument()

    const urduBtn = within(dialog).getByRole('button', { name: 'اردو' })
    fireEvent.click(urduBtn)

    expect(within(dialog).getByText('رشتے دار اور تعلقات')).toBeInTheDocument()
    const urduTerm = within(dialog).getAllByText('بیٹا')[0]
    expect(urduTerm.className).toContain('font-urdu')
    expect(within(dialog).queryByText('Son')).not.toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Close modal' }))

    // Full app UI switched to Urdu with Jami Nuri font
    expect(screen.getByText('خان خاندان')).toBeInTheDocument()
    expect(screen.getByText('شجرہ نسب')).toBeInTheDocument()
    expect(screen.getByText('اولاد و نسل')).toBeInTheDocument()
    expect(screen.getByText('علامتی کنجی')).toBeInTheDocument()

    // Switch topbar language selector to Hindi via the compact Language dropdown
    const langBtn = screen.getByRole('button', { name: 'Language selector' })
    fireEvent.click(langBtn)
    const hindiBtn = screen.getByRole('button', { name: 'हिन्दी' })
    fireEvent.click(hindiBtn)
    expect(screen.getByText('ख़ान परिवार')).toBeInTheDocument()
    expect(screen.getByText('वंश वृक्ष')).toBeInTheDocument()
    expect(screen.getByText('वंशावली')).toBeInTheDocument()
  })

  it('opens Add New quick-link workflow inside the side panel without leaving the tree', () => {
    renderAt('/', 'editor')

    // Select Farhan Khan to open the Inspector Drawer with QUICK LINK buttons
    const farhanMatches = screen.getAllByText('Farhan Khan')
    const farhanCardBtn = farhanMatches.find((el) => el.closest('button'))
    fireEvent.click(farhanCardBtn)

    const drawer = screen.getByRole('complementary', { name: 'Inspector for Farhan Khan' })
    fireEvent.click(within(drawer).getByRole('button', { name: 'Child' }))

    // Opens inline inside the side panel while keeping the Family Tree mounted
    expect(screen.getByText('The Khan Family Tree')).toBeInTheDocument()
    const quickPanel = screen.getByRole('complementary', { name: 'Add relative for Farhan Khan' })
    expect(within(quickPanel).getByRole('heading', { name: 'Add child of Farhan Khan' })).toBeInTheDocument()
    expect(within(quickPanel).getByText('Create new person')).toBeInTheDocument()
    expect(within(quickPanel).getByText('Link existing person')).toBeInTheDocument()
    expect(within(quickPanel).getByRole('button', { name: 'Save & Add Another' })).toBeInTheDocument()
    expect(within(quickPanel).getByRole('button', { name: 'Save & Return to Tree' })).toBeInTheDocument()
    expect(within(quickPanel).getByLabelText(/Last name/)).toHaveValue('Khan')

    // Custom styled dropdown for Parent relationship kind renders a floating listbox (not native menu)
    const relKindBtn = within(quickPanel).getByRole('button', { name: 'Biological' })
    fireEvent.click(relKindBtn)
    const relListbox = screen.getByRole('listbox')
    fireEvent.click(within(relListbox).getByRole('option', { name: 'Adopted' }))
    expect(within(quickPanel).getByRole('button', { name: 'Adopted' })).toBeInTheDocument()

    // Switching quick relation to Spouse flips default gender and clears family last name
    fireEvent.click(within(quickPanel).getByRole('button', { name: 'Spouse' }))
    expect(within(quickPanel).getByRole('heading', { name: 'Add spouse of Farhan Khan' })).toBeInTheDocument()
    expect(within(quickPanel).getByLabelText(/Last name/)).toHaveValue('')
    expect(within(quickPanel).getByLabelText(/Gender/)).toHaveValue('female')
    expect(within(quickPanel).getByRole('button', { name: 'Female' })).toBeInTheDocument()

    // Toggling to Link existing person hides create fields and reveals link actions
    fireEvent.click(within(quickPanel).getByRole('button', { name: 'Link existing person' }))
    expect(within(quickPanel).getByRole('button', { name: 'Link & Return to Tree' })).toBeInTheDocument()
    expect(within(quickPanel).queryByRole('button', { name: 'Save & Add Another' })).not.toBeInTheDocument()

    // Canceling returns back to Farhan Khan's inspector inside the panel
    fireEvent.click(within(quickPanel).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('complementary', { name: 'Inspector for Farhan Khan' })).toBeInTheDocument()
  })

  it('hides Root selector in Descendants mode and focuses on the selected card when tapping Focus', () => {
    renderAt('/', 'guest')

    // Root selector is removed from the floating control bar in Descendants mode
    expect(screen.queryByText('Root:')).not.toBeInTheDocument()

    // Select Farhan Khan, then tap Focus button in the top-left control bar
    const farhanCardBtn = screen
      .getAllByText('Farhan Khan')
      .map((el) => el.closest('button'))
      .find(Boolean)
    fireEvent.click(farhanCardBtn)

    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))

    // Focus view centers on Farhan Khan (not the root Abdul Khan)
    expect(screen.getByText('Focus:')).toBeInTheDocument()
    expect(screen.getByRole('complementary', { name: 'Inspector for Farhan Khan' })).toBeInTheDocument()
  })

  it('opens Edit Bio form inside the side panel without leaving the tree', () => {
    renderAt('/', 'editor')

    const farhanCardBtn = screen
      .getAllByText('Farhan Khan')
      .map((el) => el.closest('button'))
      .find(Boolean)
    fireEvent.click(farhanCardBtn)

    const drawer = screen.getByRole('complementary', { name: 'Inspector for Farhan Khan' })
    fireEvent.click(within(drawer).getByRole('button', { name: 'Edit Bio' }))

    expect(screen.getByText('The Khan Family Tree')).toBeInTheDocument()
    const editPanel = screen.getByRole('complementary', { name: 'Edit Farhan Khan' })
    expect(within(editPanel).getByRole('heading', { name: 'Farhan Khan' })).toBeInTheDocument()
    expect(within(editPanel).getByLabelText(/First name/)).toHaveValue('Farhan')
    expect(within(editPanel).getByRole('button', { name: 'Save Changes' })).toBeInTheDocument()

    fireEvent.click(within(editPanel).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByRole('complementary', { name: 'Inspector for Farhan Khan' })).toBeInTheDocument()
  })

  it('highlights the configured creator on the tree card, bottom credit pill, and inspector', () => {
    renderAt('/', 'guest')

    // Card displays Creator of the Family Tree badge
    expect(screen.getByText('Creator of the Family Tree')).toBeInTheDocument()

    // Bottom credit pill is rendered and clicking it opens the creator inspector
    const creatorPills = screen.getAllByTitle(/Created by Farhan Khan/)
    expect(creatorPills.length).toBeGreaterThan(0)
    fireEvent.click(creatorPills[0])

    const drawer = screen.getByRole('complementary', { name: 'Inspector for Farhan Khan' })
    expect(within(drawer).getByText('Creator of the Family Tree')).toBeInTheDocument()
  })
})
