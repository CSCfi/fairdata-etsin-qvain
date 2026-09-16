import axios from 'axios'
import MockAdapter from 'axios-mock-adapter'
import ReactModal from 'react-modal'
import { Route, Routes } from 'react-router'
import { ThemeProvider } from 'styled-components'

import { render, screen, waitForElementToBeRemoved } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import Qvain from '@/components/qvain/views/main'
import { buildStores, type Stores } from '@/stores'
import EnvClass from '@/stores/domain/env'
import { StoresProvider } from '@/stores/stores'
import etsinTheme from '@/styles/theme'
import { failTestsWhenTranslationIsMissing } from '@helpers'
import DataMemoryRouter from '@helpers/DataMemoryRouter'
import { access_types as accessTypes } from '@testdata/metaxv3/refs/access_rights.data'

const registerMissingTranslationHandler = failTestsWhenTranslationIsMissing()

ReactModal.setAppElement(document.createElement('div'))

// Replace debounce milliseconds with 0
vi.mock('lodash-es', async () => {
  const actual = await vi.importActual('lodash-es')
  return { ...actual, debounce: (f: any) => (actual as any).debounce(f, 0) }
})

vi.setConfig({ testTimeout: 25000 })

import { dataset_pas_draft as dataset } from '@testdata/metaxv3/datasets/dataset_ida_a.data'
import { data_catalog_ida as idaCatalog } from '@testdata/metaxv3/refs/data_catalogs.data'

const mockAdapter = new MockAdapter(axios)

// axios mocks
beforeEach(() => {
  mockAdapter.reset()
  mockAdapter
    .onGet('https://metaxv3:443/v3/reference-data/access-types?pagination=false')
    .reply(200, accessTypes)
  mockAdapter.onGet(new RegExp('/v3/reference-data/.*')).reply(200, [])
  mockAdapter.onGet(new RegExp('/v3/organizations')).reply(200, [])
  mockAdapter.resetHistory()
})

let stores: Stores

const renderQvain = async (overrides = {}, { initialPath = '', catalogOverrides = {} } = {}) => {
  const metaxDataset = { ...dataset, ...overrides }
  const publishedDataset = { ...dataset, ...overrides, state: 'published' }

  mockAdapter.onGet(`https://metaxv3:443/v3/datasets/${metaxDataset.id}`).reply(200, metaxDataset)
  mockAdapter.onPatch(`https://metaxv3:443/v3/datasets/${metaxDataset.id}`).reply(200, metaxDataset)
  mockAdapter
    .onPost(`https://metaxv3:443/v3/datasets/${metaxDataset.id}/publish`)
    .reply(200, publishedDataset)

  mockAdapter
    .onPost('https://metaxv3:443/v3/datasets')
    .reply(201, { ...metaxDataset, ready_for_pas: undefined })
  mockAdapter
    .onPost(`https://metaxv3:443/v3/datasets/${metaxDataset.id}/set-ready-for-pas`)
    .reply(200, metaxDataset)

  mockAdapter
    .onGet(`https://metaxv3:443/v3/datasets/${metaxDataset.id}/check-ready-for-pas`)
    .reply(200, '')

  mockAdapter.onGet(`https://metaxv3:443/v3/auth/user`).reply(200, {
    name: 'teppo',
    admin_organizations: [],
    available_admin_organizations: [{ id: 'org-1', pref_label: { en: 'Organization 1' } }],
    default_admin_organization: { id: 'org-1', pref_label: { en: 'Organization 1' } },
  })

  const catalogs = {
    [idaCatalog.id]: idaCatalog,
    ...catalogOverrides,
  }

  // When loading an existing dataset, catalog is included in the payload (?expand_catalog=true).
  // When creating new dataset, catalogs need to be loaded separately.
  for (const catalog of Object.values(catalogs)) {
    const id: string = (catalog as any).id
    mockAdapter.onGet(`https://metaxv3:443/v3/data-catalogs/${id}`).reply(200, catalog)
  }

  document.cookie = 'etsin_app=qvain' // sets etsin_app
  const Env = new EnvClass()
  Env.Flags.setFlag('QVAIN.METAX_V3.FRONTEND', true)
  Env.Flags.setFlag('QVAIN.REMS', true)
  Env.Flags.setFlag('QVAIN.PAS_DRAFTS', true)
  Env.setMetaxV3Host('metaxv3', 443)
  stores = buildStores({ Env })
  registerMissingTranslationHandler(stores.Locale)
  stores.Auth.setUser({
    name: 'teppo',
    availableAdminOrganizations: [
      { id: 'org-1', pref_label: { en: 'Organization 1', fi: 'Organisaatio 1' } },
    ],
    defaultAdminOrganization: {
      id: 'org-1',
      pref_label: { en: 'Organization 1', fi: 'Organisaatio 1' },
    },
  })

  stores.Qvain.AdminOrg.selectDefaultAdminOrg()
  stores.Qvain.AdminOrg.setConfirmationSelected(true)

  render(
    <ThemeProvider theme={etsinTheme}>
      <DataMemoryRouter
        initialEntries={[initialPath || `/dataset/${metaxDataset.id}`]}
        stores={stores}
      >
        <StoresProvider store={stores}>
          <Routes>
            <Route path="/dataset" Component={Qvain} />
            <Route path="/dataset/:identifier" Component={Qvain} />
          </Routes>
        </StoresProvider>
      </DataMemoryRouter>
    </ThemeProvider>
  )

  await waitForElementToBeRemoved(() => screen.queryByText('Loading dataset'))
}

const validationError = {
  fileset: {
    files: [
      {
        code: 'missing_use_category',
        error: 'Missing dataset_metadata.use_category',
        files: ['/test/file.csv'],
      },
      {
        code: 'missing_file_format_version',
        error: 'Missing characteristics.file_format_version',
        files: ['/test/file.csv', '/test/file2.csv'],
      },
    ],
  },
}

describe('Qvain with DPS draft', () => {
  it('shows DPS validation errors', async () => {
    await renderQvain({}, { initialPath: '/dataset?pas_draft=true' })

    expect(screen.getByText('Dataset is a DPS draft')).toBeInTheDocument()

    const idaButton = screen.getByText('Choose "IDA"', { exact: false }).closest('button')!
    expect(idaButton).toHaveClass('selected')

    // Confirm org, type title. Other fields values come from the test data
    const confirmationCheckbox = screen.getByRole('checkbox', {
      name: 'I confirm that the organization has been selected correctly.',
    })
    await userEvent.click(confirmationCheckbox)
    const input = document.getElementById('titleInput')!
    await userEvent.type(input, 'dataset title')

    // PAS draft needs to be saved first before "Ready for DPS" becomes available
    const readyButton = screen.getByRole('button', { name: 'Ready for DPS' })
    expect(readyButton).toBeDisabled()
    await userEvent.hover(readyButton)
    let tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent(
      'Please solve the following errors before marking the dataset ready for DPS'
    )
    expect(tooltip).toHaveTextContent('Draft needs to be saved first')
    await userEvent.unhover(readyButton)

    // Simulate PAS validation error
    mockAdapter
      .onGet(`https://metaxv3:443/v3/datasets/${dataset.id}/check-ready-for-pas`)
      .reply(400, validationError)

    const draftButton = screen.getByRole('button', { name: 'Save as draft' })
    expect(draftButton).not.toBeDisabled()
    await userEvent.click(draftButton)

    // "Ready for DPS" is disabled, has error in tooltip
    expect(readyButton).toBeDisabled()
    await userEvent.hover(readyButton)
    tooltip = screen.getByRole('tooltip')
    expect(tooltip).toHaveTextContent(
      'Please solve the following errors before marking the dataset ready for DPS'
    )
    expect(tooltip).toHaveTextContent('Dataset is not valid for DPS')
    expect(tooltip).toHaveTextContent('Some files have missing metadata.')
    await userEvent.unhover(readyButton)

    // Check that fileset errors are stored in fileErrors
    expect(Object.keys(stores.Qvain.Files.fileErrors).length).toBe(2)
    expect(stores.Qvain.Files.fileErrors['/test/file.csv'].map(e => e.code)).toEqual([
      'missing_use_category',
      'missing_file_format_version',
    ])
    expect(stores.Qvain.Files.fileErrors['/test/file2.csv'].map(e => e.code)).toEqual([
      'missing_file_format_version',
    ])

    // Simulate PAS validation error having been fixed
    mockAdapter
      .onGet(`https://metaxv3:443/v3/datasets/${dataset.id}/check-ready-for-pas`)
      .reply(200, '')

    await userEvent.click(draftButton)

    // "Ready for DPS" is available, mark ready for PAS
    expect(readyButton).not.toBeDisabled()
    await userEvent.click(readyButton)

    const posts = mockAdapter.history.post
    expect(posts).toHaveLength(4)
    expect(posts[0].url).toBe('https://metaxv3:443/v3/datasets')
    expect(posts[1].url).toBe(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0/set-ready-for-pas'
    )
    expect(posts[1].data).toBe('{"draft_for_pas":true}')
    expect(posts[2].url).toBe(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0/set-ready-for-pas'
    )
    expect(posts[2].data).toBe('{"draft_for_pas":true,"approve":false}')
    expect(posts[3].url).toBe(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0/set-ready-for-pas'
    )
    expect(posts[3].data).toBe('{"draft_for_pas":true,"approve":true}')
  })
})
