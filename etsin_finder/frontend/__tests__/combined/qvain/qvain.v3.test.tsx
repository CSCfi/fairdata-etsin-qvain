import { ThemeProvider } from 'styled-components'
import MockAdapter from 'axios-mock-adapter'
import axios from 'axios'
import ReactModal from 'react-modal'
import { Route, Routes, useLocation, type Location as LocationType } from 'react-router'

import { waitFor, screen, render, within, waitForElementToBeRemoved } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { parseISO } from 'date-fns'

import etsinTheme from '@/styles/theme'
import { buildStores, type Stores } from '@/stores'
import EnvClass from '@/stores/domain/env'
import { StoresProvider } from '@/stores/stores'
import Qvain from '@/components/qvain/views/main'
import { flatten, removeMatchingKeys } from '@/utils/flatten'
import { failTestsWhenTranslationIsMissing } from '@helpers'
import DataMemoryRouter from '@helpers/DataMemoryRouter'
import {
  access_types as accessTypes,
  access_rights_embargo,
  access_type_permit,
  restriction_grounds_research,
} from '@testdata/metaxv3/refs/access_rights.data'

const registerMissingTranslationHandler = failTestsWhenTranslationIsMissing()

ReactModal.setAppElement(document.createElement('div'))

// Replace debounce milliseconds with 0
vi.mock('lodash-es', async () => {
  const actual = await vi.importActual('lodash-es')
  return { ...actual, debounce: (f: any) => (actual as any).debounce(f, 0) }
})

vi.setConfig({ testTimeout: 25000 })

import { dataset_open_a_catalog_expanded as dataset } from '@testdata/metaxv3/datasets/dataset_ida_a.data'
import {
  data_catalog_ida as idaCatalog,
  data_catalog_att as attCatalog,
  data_catalog_att,
} from '@testdata/metaxv3/refs/data_catalogs.data'

const daasCatalog = {
  id: 'urn:nbn:fi:att:data-catalog-daas',
  title: { en: 'DaaS catalog', fi: 'DaaS-katalogi' },
  data_services: [],
}

const attCatalogWithDataServices = {
  ...attCatalog,
  data_services: [
    {
      id: 'urn:service:att:1',
      pref_label: { en: 'ATT Service', fi: 'ATT-palvelu' },
    },
  ],
}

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

// rendering helpers
const getSection = (name: string | RegExp) => screen.getByRole('heading', { name }).parentElement

let routerLocation: LocationType<any>

const Location = () => {
  // Helper component to keep track of router location
  const loc = useLocation()
  routerLocation = loc
  return null
}

let stores: Stores

const renderQvain = async (overrides = {}, { initialPath = '', catalogOverrides = {} } = {}) => {
  const metaxDataset = { ...dataset, ...overrides }
  const publishedDataset = { ...dataset, ...overrides, state: 'published' }
  const linkedDatasetDraft = {
    ...metaxDataset,
    id: 'linked-draft-id',
    draft_of: {
      id: metaxDataset.id,
    },
  }
  mockAdapter.onGet(`https://metaxv3:443/v3/datasets/${metaxDataset.id}`).reply(200, metaxDataset)
  mockAdapter.onPatch(`https://metaxv3:443/v3/datasets/${metaxDataset.id}`).reply(200, metaxDataset)
  mockAdapter
    .onPost(`https://metaxv3:443/v3/datasets/${metaxDataset.id}/publish`)
    .reply(200, publishedDataset)

  // Linked draft
  mockAdapter
    .onPost(`https://metaxv3:443/v3/datasets/${metaxDataset.id}/create-draft`)
    .reply(201, linkedDatasetDraft)
  mockAdapter
    .onGet(`https://metaxv3:443/v3/datasets/${linkedDatasetDraft.id}`)
    .reply(200, linkedDatasetDraft)
  mockAdapter
    .onPatch(`https://metaxv3:443/v3/datasets/${linkedDatasetDraft.id}`)
    .reply(200, linkedDatasetDraft)
  mockAdapter
    .onPost(`https://metaxv3:443/v3/datasets/${linkedDatasetDraft.id}/publish`)
    .reply(200, publishedDataset)
  mockAdapter.onGet(`https://metaxv3:443/v3/auth/user`).reply(200, {
    name: 'teppo',
    admin_organizations: [],
    available_admin_organizations: [{ id: 'org-1', pref_label: { en: 'Organization 1' } }],
    default_admin_organization: { id: 'org-1', pref_label: { en: 'Organization 1' } },
  })

  const catalogs = {
    [idaCatalog.id]: idaCatalog,
    [attCatalog.id]: attCatalog,
    [daasCatalog.id]: daasCatalog,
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
          <Location />
          <Routes>
            <Route path="/dataset" Component={Qvain} />
            <Route path="/dataset/:identifier" Component={Qvain} />
          </Routes>
        </StoresProvider>
      </DataMemoryRouter>
    </ThemeProvider>
  )
  if (initialPath !== '/dataset') {
    await waitForElementToBeRemoved(() => screen.queryByText('Loading dataset'))
  }
}

const renderSection = async (
  name: string | RegExp,
  overrides?: Parameters<typeof renderQvain>[0]
) => {
  await renderQvain(overrides)
  let section = getSection(name)
  expect(section).not.toBeNullable()
  return section!
}

describe('Qvain with new dataset', () => {
  it('shows "permit" access type for IDA dataset', async () => {
    await renderQvain({}, { initialPath: '/dataset' })
    let idaButton = screen.getByText('Choose "IDA"', { exact: false }).closest('button')!
    expect(idaButton).not.toHaveClass('selected')
    await userEvent.click(idaButton)

    idaButton = screen.getByText('Choose "IDA"', { exact: false }).closest('button')!
    expect(idaButton).toHaveClass('selected')

    await userEvent.click(screen.getByLabelText(/Access Type/))
    await userEvent.keyboard('{ArrowDown}')

    const accessTypeSelect = screen.getByTestId('accessTypeSelect')
    expect(within(accessTypeSelect).getByRole('option', { name: 'Open' })).toBeInTheDocument()
    expect(
      within(accessTypeSelect).getByRole('option', { name: /Requires .*permission/ })
    ).toBeInTheDocument()
  })

  it('shows "permit" access type for ATT dataset', async () => {
    await renderQvain({}, { initialPath: '/dataset' })
    let attButton = screen
      .getByText('Choose "Remote Resources"', { exact: false })
      .closest('button')!
    expect(attButton).not.toHaveClass('selected')
    await userEvent.click(attButton)

    attButton = screen.getByText('Choose "Remote Resources"', { exact: false }).closest('button')!
    expect(attButton).toHaveClass('selected')

    await userEvent.click(screen.getByLabelText(/Access Type/))
    await userEvent.keyboard('{ArrowDown}')
    const accessTypeSelect = screen.getByTestId('accessTypeSelect')
    expect(within(accessTypeSelect).getByRole('option', { name: 'Open' })).toBeInTheDocument()
    expect(
      within(accessTypeSelect).getByRole('option', { name: /Requires .*permission/ })
    ).toBeInTheDocument()
  })
})

describe('Qvain with an opened dataset', () => {
  it('shows IDA catalog as selected for IDA dataset', async () => {
    await renderQvain()
    const idaButton = screen.getByText('Choose "IDA"', { exact: false }).closest('button')
    expect(idaButton).toHaveClass('selected')
  })

  it('shows DOI option as checked by default after selecting IDA catalog', async () => {
    const section = (await renderSection(/Data Origin/, { persistent_identifier: undefined }))!
    const idaButton = within(section).getByText('Choose "IDA"', { exact: false }).closest('button')!
    await userEvent.click(idaButton)
    expect(within(section).getByLabelText('to have a DOI', { exact: false })).toBeChecked()
  })

  it('shows DOI option as unchecked due to user action after selecting IDA catalog', async () => {
    const section = (await renderSection(/Data Origin/, { persistent_identifier: undefined }))!
    const idaButton = within(section).getByText('Choose "IDA"', { exact: false }).closest('button')!
    const doiSelector = within(section).getByLabelText('to have a DOI', { exact: false })

    await userEvent.click(idaButton)
    await userEvent.click(doiSelector)
    await userEvent.click(idaButton)
    await userEvent.click(idaButton)

    expect(doiSelector).not.toBeChecked()
  })

  it('shows DOI option as checked due to user action after selecting IDA catalog', async () => {
    const section = (await renderSection(/Data Origin/, { persistent_identifier: undefined }))!
    const idaButton = within(section).getByText('Choose "IDA"', { exact: false }).closest('button')!
    const remoteResourcesButton = within(section)
      .getByText('Choose "Remote Resources', { exact: false })
      .closest('button')!
    const doiSelector = within(section).getByLabelText('to have a DOI', { exact: false })

    await userEvent.click(idaButton)
    await userEvent.click(doiSelector)
    await userEvent.click(doiSelector)
    await userEvent.click(remoteResourcesButton)
    await userEvent.click(idaButton)

    expect(doiSelector).toBeChecked()
  })

  describe('when dataset is a draft', () => {
    it('with IDA catalog and DOI selected, shows DOI option as checked', async () => {
      await renderQvain({
        data_catalog: idaCatalog,
        remote_resources: [],
        state: 'draft',
        generate_pid_on_publish: 'DOI',
        persistent_identifier: null,
      })

      const doiSelector = screen.getByLabelText('to have a DOI', { exact: false })
      expect(doiSelector).toBeChecked()
    })

    it('with IDA catalog and URN selected, shows DOI option as unchecked', async () => {
      await renderQvain({
        data_catalog: idaCatalog,
        remote_resources: [],
        state: 'draft',
        generate_pid_on_publish: 'URN',
        persistent_identifier: null,
      })

      const doiSelector = screen.getByLabelText('to have a DOI', { exact: false })
      expect(doiSelector).not.toBeChecked()
    })

    it('without data origin, after selecting IDA shows DOI option as checked', async () => {
      await renderQvain({
        data_catalog: null,
        remote_resources: [],
        state: 'draft',
        generate_pid_on_publish: 'URN',
        persistent_identifier: null,
      })

      const idaButton = screen.getByText('Choose "IDA"', { exact: false }).closest('button')!

      // doiSelector:
      expect(screen.queryByLabelText('to have a DOI', { exact: false })).not.toBeInTheDocument()

      await userEvent.click(idaButton)
      const doiSelector = screen.getByLabelText('to have a DOI', { exact: false })

      expect(doiSelector).toBeInTheDocument()
      expect(doiSelector).toBeChecked()
    })
  })

  describe('when dataset is a new version', () => {
    it('shows DOI option as checked when published IDA dataset has DOI', async () => {
      await renderQvain(
        {
          data_catalog: idaCatalog,
          remote_resources: [],
          state: 'published',
          persistent_identifier: 'doi:10.234567/test-123',
        },
        { initialPath: `/dataset/${dataset.id}?new_version=true` }
      )
      const doiSelector = screen.getByLabelText('to have a DOI', { exact: false })
      expect(doiSelector).toBeChecked()
    })

    it('shows DOI option as unchecked when published IDA dataset has URN', async () => {
      await renderQvain(
        {
          data_catalog: idaCatalog,
          remote_resources: [],
          state: 'published',
          persistent_identifier: 'urn:nbn:fi:att:test-123',
        },
        { initialPath: `/dataset/${dataset.id}?new_version=true` }
      )
      const doiSelector = screen.getByLabelText('to have a DOI', { exact: false })
      expect(doiSelector).not.toBeChecked()
    })
  })

  it('shows option for show/hide file metadata', async () => {
    await renderQvain({ access_rights: access_rights_embargo })
    const showFileMetadataCheckbox = screen.getByRole('radio', {
      name: 'Show data details in Etsin',
    })
    expect(showFileMetadataCheckbox).toBeInTheDocument()
    expect(showFileMetadataCheckbox).toBeChecked()

    const hideFileMetadataCheckbox = screen.getByRole('radio', {
      name: 'Hide data details in Etsin',
    })
    expect(hideFileMetadataCheckbox).toBeInTheDocument()
    expect(hideFileMetadataCheckbox).not.toBeChecked()
  })

  it('shows correct option checked for show/hide file metadata', async () => {
    await renderQvain({
      access_rights: {
        ...access_rights_embargo,
        show_file_metadata: null,
      },
    })
    const showFileMetadataCheckbox = screen.getByRole('radio', {
      name: 'Show data details in Etsin',
    })
    expect(showFileMetadataCheckbox).toBeInTheDocument()
    expect(showFileMetadataCheckbox).not.toBeChecked()

    const hideFileMetadataCheckbox = screen.getByRole('radio', {
      name: 'Hide data details in Etsin',
    })
    expect(hideFileMetadataCheckbox).toBeInTheDocument()
    expect(hideFileMetadataCheckbox).toBeChecked()
  })

  it('shows title and description in both languages', async () => {
    const section = await renderSection('Description')
    expect(within(section).getByDisplayValue('All Fields Test Dataset')).toBeInTheDocument()
    expect(
      within(section).getByText('This dataset is used for testing', {
        exact: false,
      })
    ).toBeInTheDocument()

    const finnishTab = within(section).getByRole('button', { name: 'Finnish' })
    await userEvent.click(finnishTab)
    expect(
      within(section).getByText('Tällä aineistolla testataan', {
        exact: false,
      })
    ).toBeInTheDocument()
  })

  it('shows issued date', async () => {
    const section = await renderSection('Description')
    expect(within(section).getByDisplayValue('06/28/2023')).toBeInTheDocument()
  })

  it('adds actor in modal', async () => {
    const section = await renderSection(/Actors/)
    const getActorLabels = (elem: HTMLElement) =>
      Array.from(elem.getElementsByClassName('actor-label')).map(v => v.textContent)
    expect(getActorLabels(section)).toEqual([
      'Kone Foundation / Creator / Curator',
      'Kuvitteellinen Henkilö / Creator',
      'Test org, Test dept / Publisher',
    ])

    // const actor = within(section).getByText('Kuvitteellinen Henkilö / Creator').parentElement
    // const editButton = within(actor).getByLabelText('Edit')
    await userEvent.click(within(section).getByText('Add new actor')) // should open modal

    const modal = screen.getByRole('dialog')
    expect(within(modal).getByRole('heading', { name: 'Edit actor' })).toBeInTheDocument()
    await userEvent.click(within(modal).getByLabelText('Rights holder'))
    await userEvent.type(within(modal).getByLabelText('Name', { exact: false }), 'Teppo Testaaja')
    await userEvent.click(modal.querySelector('#orgField')!)
    await userEvent.click(within(modal).getByText('Test org, Test dept'))
    await userEvent.click(within(modal).getByText('Apply changes'))

    expect(getActorLabels(section)).toEqual([
      'Kone Foundation / Creator / Curator',
      'Kuvitteellinen Henkilö / Creator',
      'Test org, Test dept / Publisher',
      'Teppo Testaaja / Rights holder',
    ])
  })

  it('adds provenance in modal', async () => {
    const section = await renderSection('History and events (provenance)')
    const getLabels = (elem: HTMLElement) =>
      Array.from(elem.getElementsByClassName('item-label')).map(v => v.textContent)
    expect(getLabels(section)).toEqual(['This thing happened'])

    await userEvent.click(within(section).getByText('Add Provenance')) // should open modal

    const modal = screen.getByRole('dialog')
    expect(within(modal).getByRole('heading', { name: 'Add Provenance' })).toBeInTheDocument()
    await userEvent.type(within(modal).getByLabelText('Name', { exact: false }), 'New event')
    await userEvent.type(within(modal).getByLabelText('Description'), 'Description of event')

    // const section = await renderSection('Geographical area')
    await userEvent.click(within(modal).getByRole('button', { name: 'Add location' })) // should open location modal

    // open nested location modal, add location
    const location = screen.getByRole('dialog', { name: 'Add location' })
    await userEvent.type(
      within(location).getByLabelText('Name', { exact: false }),
      'Great location'
    )
    await userEvent.click(within(location).getByRole('button', { name: 'Add location to event' }))
    expect(within(modal).getByText('Great location')).toBeInTheDocument()

    // add person that already exists in the dataset
    await userEvent.click(document.getElementById('actors-select')!)
    await userEvent.click(within(modal).getByText('Kuvitteellinen Henkilö / Creator'))
    expect(within(modal).getByText('Kuvitteellinen Henkilö / Creator')).toBeInTheDocument()

    await userEvent.click(within(modal).getByRole('button', { name: 'Add Provenance' }))
    expect(getLabels(section)).toEqual(['This thing happened', 'New event'])
  })

  it('shows time period', async () => {
    const section = await renderSection('Time period')
    expect(within(section).getByText('2023-09-20 – 2023-11-25')).toBeInTheDocument()
  })

  it.each([
    ['Keywords', dataset.keyword],
    ['Subject Headings', ['software development']],
    ['Field of science', ['Computer and information sciences'], false],
    ['Language', ['Finnish']],
    ['Other identifiers', ['https://www.example.com']],
  ])('lists %s values', async (label, values, exact = true) => {
    const section = await renderSection('Description')
    const multivalue = within(section)
      .getByLabelText(label, { exact: false })
      .closest('[class*=control]') as HTMLElement
    for (const value of values) {
      expect(within(multivalue).getByText(value, { exact })).toBeInTheDocument()
    }
  })

  it.each([
    ['History and events (provenance)'],
    ['Time period'],
    ['Related publications and other material'],
    ['Geographical area'],
    ['Project and funding'],
  ])('expands optional section %s', async sectionName => {
    const section = await renderSection(sectionName)
    expect(within(section).getByRole('button', { name: 'Show less' })).toBeInTheDocument()
  })

  it('when submit is clicked, submits all supported fields from dataset', async () => {
    // fields not expected to be present in the submitted data
    const expectedMissing = [
      // non-writable fields
      'created',
      'modified',
      'first',
      'last',
      'replaces',
      'next',
      'previous',
      'is_deprecated',
      'is_removed',
      'removal_date',
      'cumulation_started',
      'state',
      /^metadata_owner\..+/,
      'persistent_identifier',
      // id not supported outside actors
      /^(?!actors\.).*.id$/,
      // redundant reference data
      /\.in_scheme$/,
      /\.pref_label\..+/,
      /\.reference\.as_wkt$/,
      // fields not yet supported
      /^access_rights\.description/,
      /license\.\d+\.description$/,
      // special handling
      /remote_resources\.\d+\..+/, // not supported for ida dataset
      'issued', // exact value may change
      /license\.0.custom_url$/, // license-0 has no custom url
      /license\.1.url$/, // license-1 has custom url so url is hidden
      /allowed_actions\..+/,
    ]

    // fields missing from original that may be added to submit data
    const expectedExtra = [
      'generate_pid_on_publish',
      'title.sv',
      'description.sv',
      /\.und$/,
      // actor related
      /\.pref_label\..+/,
      /\.person\.id$/,
      /\.person\.external_id$/,
      // special handling
      'issued', // exact value may change
      'actors.0.organization.email',
      'actors.0.organization.external_identifier',
      'actors.0.organization.homepage',
      'metadata_owner.organization',
      'metadata_owner.user',
    ]

    await renderQvain()
    const confirmationCheckbox = screen.getByRole('checkbox', {
      name: 'I confirm that the organization has been selected correctly.',
    })
    expect(confirmationCheckbox).toBeChecked()
    const submitButton = await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Save as draft' })
      expect(button).not.toBeDisabled()
      return button
    })
    await userEvent.click(submitButton) // should submit data to metax
    const submitData = JSON.parse(mockAdapter.history.patch[0].data)

    // issued date might not have same timezone but should represent same date
    const datasetIssued = parseISO(dataset.issued).getTime()
    const submitIssued = parseISO(submitData.issued).getTime()
    expect(datasetIssued).toEqual(submitIssued)

    const flatDataset = removeMatchingKeys(
      flatten({ ...dataset, data_catalog: dataset.data_catalog.id }, { normalizeDates: true }),
      expectedMissing
    )
    const flatSubmit = removeMatchingKeys(
      flatten(submitData, { normalizeDates: true }),
      expectedExtra
    )
    expect(flatSubmit).toEqual(flatDataset)
  })

  it('when submit is clicked, submits remote resources for ATT dataset', async () => {
    // fields not expected to be present in the submitted data
    const expectedMissing = [
      // id not supported
      /\.id$/,
      // redundant reference data
      /\.in_scheme$/,
      /\.pref_label\..+/,
      /\.reference\.as_wkt$/,
      // remote resource fields unsupported in qvain
      /^\d+\.description\.\w+$/,
      /^\d+\.checksum$/,
      /^\d+\.mediatype$/,
    ]

    // fields missing from original that may be added to submit data
    const expectedExtra: (string | RegExp)[] = []

    await renderQvain({ data_catalog: data_catalog_att })
    const submitButton = await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Save as draft' })
      expect(button).not.toBeDisabled()
      return button
    })
    await userEvent.click(submitButton) // should submit data to metax
    const submitResources = JSON.parse(mockAdapter.history.patch[0].data).remote_resources
    const flatResources = removeMatchingKeys(flatten(dataset.remote_resources), expectedMissing)
    const flatSubmitResources = removeMatchingKeys(flatten(submitResources), expectedExtra)
    expect(flatSubmitResources).toEqual(flatResources)
  })

  describe('updating cumulative state', () => {
    it('updates cumulative state for draft', async () => {
      await renderQvain({ cumulative_state: 0 })
      const cumulativeSelection = screen.getByText('Cumulative dataset').closest('div')!
      const cumulativeButton = within(cumulativeSelection).getByLabelText('Yes.', { exact: false })
      await userEvent.click(cumulativeButton)
      const submitButton = await waitFor(() => {
        const button = screen.getByRole('button', { name: 'Save as draft' })
        expect(button).not.toBeDisabled()
        return button
      })
      await userEvent.click(submitButton)
      const submittedState = JSON.parse(mockAdapter.history.patch[0].data).cumulative_state
      expect(submittedState).toBe(1)
    })

    it('closes published cumulative dataset', async () => {
      await renderQvain({ cumulative_state: 1, state: 'published' })
      const cumulativeSelection = screen.getByText('Cumulative dataset').closest('div')!
      const nonCumulativeButton = within(cumulativeSelection).getByRole('button', {
        name: 'Turn non-cumulative',
      })
      await userEvent.click(nonCumulativeButton)
      const submitButton = await waitFor(() => {
        const button = screen.getByRole('button', { name: 'Save and Publish' })
        expect(button).not.toBeDisabled()
        return button
      })
      await userEvent.click(submitButton)
      const submittedState = JSON.parse(mockAdapter.history.patch[0].data).cumulative_state
      expect(submittedState).toBe(2)
    })

    it('keeps closed cumulative dataset closed', async () => {
      await renderQvain({ cumulative_state: 2, state: 'published' })
      const submitButton = await waitFor(() => {
        const button = screen.getByRole('button', { name: 'Save and Publish' })
        expect(button).not.toBeDisabled()
        return button
      })
      await userEvent.click(submitButton)
      const submittedState = JSON.parse(mockAdapter.history.patch[0].data).cumulative_state
      expect(submittedState).toBe(2)
    })
  })

  describe('when saving draft', () => {
    const saveDraft = async (overrides = {}) => {
      await renderQvain(overrides)
      const submitButton = await waitFor(() => {
        const button = screen.getByRole('button', { name: 'Save as draft' })
        expect(button).not.toBeDisabled()
        return button
      })
      await userEvent.click(submitButton)
    }

    it('given draft, should update dataset directly', async () => {
      await saveDraft({ state: 'draft' })
      await waitFor(() => expect(routerLocation.pathname).toBe(`/dataset/${dataset.id}`))
      expect(mockAdapter.history.patch[0].url).toBe(`https://metaxv3:443/v3/datasets/${dataset.id}`)
      expect(mockAdapter.history.post.length).toBe(0)
    })

    it('given published, should create linked draft', async () => {
      await saveDraft({ state: 'published' })
      // qvain should be redirected to linked draft
      await waitFor(() => expect(routerLocation.pathname).toBe(`/dataset/linked-draft-id`))
      expect(mockAdapter.history.post.length).toBe(1)
      expect(mockAdapter.history.post[0].url).toBe(
        `https://metaxv3:443/v3/datasets/${dataset.id}/create-draft`
      )
      expect(mockAdapter.history.patch[0].url).toBe(
        `https://metaxv3:443/v3/datasets/linked-draft-id`
      )
    })
  })

  describe('when publishing', () => {
    const publish = async (overrides = {}, options = {}) => {
      await renderQvain(overrides, options)
      const submitButton = await waitFor(() => {
        const button = screen.getByRole('button', { name: 'Save and Publish' })
        expect(button).not.toBeDisabled()
        return button
      })
      await userEvent.click(submitButton)
    }

    it('given new draft, should update and publish dataset', async () => {
      await publish({ state: 'draft' })
      await waitFor(() => expect(routerLocation.pathname).toBe(`/`))
      expect(mockAdapter.history.patch[0].url).toBe(`https://metaxv3:443/v3/datasets/${dataset.id}`)
      expect(mockAdapter.history.post[0].url).toBe(
        `https://metaxv3:443/v3/datasets/${dataset.id}/publish`
      )
    })

    it('given linked draft, should update and publish dataset', async () => {
      await publish({ state: 'draft' }, { initialPath: '/dataset/linked-draft-id' })
      await waitFor(() => expect(routerLocation.pathname).toBe(`/`))
      expect(mockAdapter.history.patch[0].url).toBe(
        `https://metaxv3:443/v3/datasets/linked-draft-id`
      )
      expect(mockAdapter.history.post[0].url).toBe(
        `https://metaxv3:443/v3/datasets/linked-draft-id/publish`
      )
    })

    it('given published, should update dataset directly', async () => {
      await publish({ state: 'published' })
      await waitFor(() => expect(routerLocation.pathname).toBe(`/`))
      expect(mockAdapter.history.post.length).toBe(0)
      expect(mockAdapter.history.patch[0].url).toBe(`https://metaxv3:443/v3/datasets/${dataset.id}`)
    })
  })

  it('shows spatial in modal', async () => {
    // check spatials are present
    const section = await renderSection('Geographical area')
    expect(within(section).getByText('Random Address in Helsinki')).toBeInTheDocument()

    const espooAddress = within(section).getByText('Another Random Address in Espoo')
    expect(espooAddress).toBeInTheDocument()

    // open modal
    const editButton = within(espooAddress.closest('div')!).getByRole('button', { name: 'Edit' })
    await userEvent.click(editButton)
    const modal = screen.getByRole('dialog')
    expect(
      within(modal).getByRole('heading', { name: 'Edit Geographical area' })
    ).toBeInTheDocument()

    // check input values are present
    expect(within(modal).getByLabelText('Name*')).toHaveValue('Another Random Address in Espoo')
    expect(within(modal).getByLabelText('Address')).toHaveValue('Itätuulenkuja 3, Espoo')
    expect(within(modal).getByLabelText('Altitude')).toHaveValue('1337')

    expect(
      within(document.getElementById('location-input')!).getByText('Tapiola')
    ).toBeInTheDocument()

    const customGeometry = within(modal)
      .getByText('Add geometry using WKT format in WGS84 coordinate system')
      .closest('div')
    expect(within(customGeometry!).getByDisplayValue('POINT(22 61)')).toBeInTheDocument()
  })

  it('shows relation in modal', async () => {
    // check that relations are present
    const section = await renderSection('Related publications and other material')

    const relationItem = within(section).getByText('Related dataset')
    expect(relationItem).toBeInTheDocument()

    // open modal
    const editButton = within(relationItem.closest('div')!).getByRole('button', { name: 'Edit' })
    await userEvent.click(editButton)
    const modal = screen.getByRole('dialog')
    expect(
      within(modal).getByRole('heading', { name: 'Edit reference to other material' })
    ).toBeInTheDocument()

    // check that input values are present
    expect(
      within(document.getElementById('entityType-input')!).getByText('Dataset')
    ).toBeInTheDocument()
    expect(
      within(document.getElementById('relationType-input')!).getByText('Cites')
    ).toBeInTheDocument()

    expect(within(modal).getByLabelText('Name', { exact: false })).toHaveValue('Related dataset')
    expect(within(modal).getByLabelText('Description')).toHaveValue(
      'This is the description of a dataset.'
    )
    expect(within(modal).getByLabelText('Identifier')).toHaveValue('doi:some_dataset')
  })

  it('shows remote resources in modal', async () => {
    const section = await renderSection(/Data Origin/, { data_catalog: data_catalog_att })

    // "Remote Resources" should be selected
    const attButton = within(section)
      .getByText('Choose "Remote Resources"', { exact: false })
      .closest('button')
    expect(attButton).toHaveClass('selected')

    // open modal
    const remoteResource = within(section).getByText('Dataset Remote Resource')
    const editButton = within(remoteResource.closest('div')!).getByRole('button', { name: 'Edit' })
    await userEvent.click(editButton)
    const modal = screen.getByRole('dialog')
    expect(within(modal).getByRole('heading', { name: 'Edit remote resource' })).toBeInTheDocument()

    // check input values are present
    expect(within(modal).getByLabelText('Title', { exact: false })).toHaveValue(
      'Dataset Remote Resource'
    )
    const tabFi = within(modal).getByRole('tab', { name: 'Finnish' })
    await userEvent.click(tabFi)
    expect(within(modal).getByLabelText('Title', { exact: false })).toHaveValue('Ulkoinen resurssi')

    expect(within(modal).getByLabelText('Access URL')).toHaveValue('https://access.url')
    expect(within(modal).getByLabelText('Download URL')).toHaveValue('https://download.url')

    expect(
      within(within(modal).getByText('Use Category').closest('div')!).getByText('Source material')
    ).toBeInTheDocument()
    expect(
      within(within(modal).getByText('Resource Type').closest('div')!).getByText('Audiovisual')
    ).toBeInTheDocument()
    expect(within(modal).queryByLabelText(/Data service/i)).not.toBeInTheDocument()
  })

  it('shows optional data service in ATT modal when catalog has data services', async () => {
    await renderQvain({
      data_catalog: attCatalogWithDataServices,
      remote_resources: [],
    })
    const section = getSection(/Data Origin/)!

    const addButton = within(section).getByText('Add remote resource')
    await userEvent.click(addButton)

    const modal = screen.getByRole('dialog')
    await waitFor(() => {
      expect(within(modal).getByLabelText(/Data service/i)).toBeInTheDocument()
    })

    const dataSizeInput = within(modal).getByLabelText(/Data size/i)
    const dataServiceInput = within(modal).getByLabelText(/Data service/i)
    expect(
      dataSizeInput.compareDocumentPosition(dataServiceInput) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
  })

  it('shows embargo date and restriction grounds', async () => {
    const section = await renderSection(/Data Origin/, {
      access_rights: access_rights_embargo,
    })

    expect(within(section).getByLabelText('Embargo expiration date')).toHaveValue('12/24/2023')

    expect(
      within(within(section).getByText('Restriction Grounds').closest('div')!).getByText(
        'Restriced access for research based on contract'
      )
    ).toBeInTheDocument()
  })

  it('when submit draft is clicked, submits restriction grounds and embargo date', async () => {
    // fields not expected to be present in the submitted data
    const expectedMissing = [
      // id not supported
      /id$/,
      // redundant reference data
      /\.in_scheme$/,
      /\.pref_label\..+/,
      /\.reference\.as_wkt$/,
      // not supported yet
      'description',
      /license\.\d+\.description$/,
      /license\.0.custom_url$/, // license-0 has no custom url
      /license\.1.url$/, // license-1 has custom url so url is hidden
    ]

    // fields missing from original that may be added to submit data
    const expectedExtra: (string | RegExp)[] = []

    await renderQvain({
      access_rights: access_rights_embargo,
    })
    const submitButton = await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Save as draft' })
      expect(button).not.toBeDisabled()
      return button
    })
    await userEvent.click(submitButton) // should submit data to metax
    const submitRights = JSON.parse(mockAdapter.history.patch[0].data).access_rights
    const flatRights = removeMatchingKeys(flatten(access_rights_embargo), expectedMissing)
    const flatSubmitResources = removeMatchingKeys(flatten(submitRights), expectedExtra)
    expect(flatSubmitResources).toEqual(flatRights)
  })

  describe('when dataset is in preservation', () => {
    it('renders dataset in read-only mode when PAS process is running', async () => {
      await renderQvain({
        preservation: { pas_process_running: true },
        allowed_actions: { update: false },
      })
      expect(
        screen.getByText(
          'The dataset is being processed by the Digital Preservation Service.' +
            ' You can view metadata but cannot make any changes.'
        )
      ).toBeInTheDocument()
      const input = document.getElementById('titleInput')!
      expect(input.hasAttribute('disabled')).toBe(true)
    })

    it('shows notification when PAS package has been created', async () => {
      await renderQvain({ preservation: { pas_package_created: true } })
      expect(
        screen.getByText(
          'NOTE! Changes made to the metadata do NOT affect the version in Digital Preservation but are only visible in Etsin.'
        )
      ).toBeInTheDocument()
      const input = document.getElementById('titleInput')!
      expect(input.hasAttribute('disabled')).toBe(false)
    })
  })

  it('shows data access fields for "permit" access type', async () => {
    await renderQvain({
      access_rights: {
        ...dataset.access_rights,
        access_type: access_type_permit,
        restriction_grounds: [restriction_grounds_research],
      },
    })
    const collapseButton = screen.getByTestId('toggle-data-access')
    await userEvent.click(collapseButton) // should open data access fields

    // Test text input for data access fields
    const fields = screen.getByTestId('data-access-fields')
    const applicationInput = within(fields).getByLabelText('how to apply for permission', {
      exact: false,
    })
    await userEvent.type(applicationInput, 'how to apply')
    const reviewerInput = within(fields).getByLabelText('instructions for approvers', {
      exact: false,
    })
    await userEvent.type(reviewerInput, 'instructions')
    const termsInput = within(fields).getByLabelText('terms for data access', { exact: false })
    await userEvent.type(termsInput, 'terms')

    // Test changing language tab
    const finnishTab = within(fields).getByRole('tab', {
      name: 'Finnish',
    })
    await userEvent.click(finnishTab)
    const applicationInputFi = within(fields).getByLabelText('how to apply for permission', {
      exact: false,
    })
    await userEvent.type(applicationInputFi, 'näin haet')

    // Saving should be disabled until approval type is selected
    let submitButton = screen.getByRole('button', { name: 'Save as draft' })
    expect(submitButton).toBeDisabled()

    // Select approval type
    const approvalGroup = screen.getByRole('group', { name: /approval type/i })
    await userEvent.click(within(approvalGroup).getByText(/Automatic/))

    // Check values get submitted
    submitButton = await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Save as draft' })
      expect(button).not.toBeDisabled()
      return button
    })
    await userEvent.click(submitButton) // should submit data to metax
    const submitRights = JSON.parse(mockAdapter.history.patch[0].data).access_rights
    expect(submitRights).toEqual(
      expect.objectContaining({
        rems_approval_type: 'automatic',
        data_access_application_instructions: { en: 'how to apply', fi: 'näin haet' },
        data_access_terms: { en: 'terms' },
        data_access_reviewer_instructions: { en: 'instructions' },
      })
    )
  })

  it('allows manual REMS approval only when the admin organization permits', async () => {
    await renderQvain({
      access_rights: {
        ...dataset.access_rights,
        access_type: access_type_permit,
        restriction_grounds: [restriction_grounds_research],
      },
    })
    const collapseButton = screen.getByTestId('toggle-data-access')
    await userEvent.click(collapseButton) // should open data access fields

    // Saving should be disabled until approval type is selected
    let submitButton = screen.getByRole('button', { name: 'Save as draft' })
    expect(submitButton).toBeDisabled()

    // Select manual approval type. Manual approval requires the admin org to allow it.
    const approvalGroup = screen.getByRole('group', { name: /approval type/i })
    expect(within(approvalGroup).getByLabelText(/DAC/)).toBeDisabled()
    stores.Qvain.AdminOrg.setSelectedAdminOrg({
      value: 'org-id',
      label: 'Org Name',
      allowManualREMSApproval: true,
    })
    stores.Qvain.AdminOrg.setConfirmationSelected(true)
    await userEvent.click(within(approvalGroup).getByLabelText(/DAC/))

    // Check that values get submitted
    submitButton = await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Save as draft' })
      expect(button).not.toBeDisabled()
      return button
    })
    await userEvent.click(submitButton) // should submit data to metax
    let submitRights = JSON.parse(mockAdapter.history.patch[0].data).access_rights
    expect(submitRights.rems_approval_type).toEqual('manual')
  })

  it('publish needs confirmation when terms change closes approved applications', async () => {
    mockAdapter // mock application counts for draft_of dataset
      .onGet(`https://metaxv3:443/v3/datasets/${dataset.id}/rems-application-counts`)
      .reply(200, { approved: 12, submitted: 1 }) // has approved applications

    await renderQvain(
      {
        access_rights: {
          ...dataset.access_rights,
          access_type: access_type_permit,
          restriction_grounds: [restriction_grounds_research],
          rems_approval_type: 'automatic',
          data_access_application_instructions: { en: 'how to apply', fi: 'näin haet' },
          data_access_terms: { en: 'terms' },
          data_access_reviewer_instructions: { en: 'instructions' },
        },
      },
      { initialPath: '/dataset/linked-draft-id' }
    )

    // Test text input for data access fields
    const fields = screen.getByTestId('data-access-fields')
    const termsInput = within(fields).getByLabelText('terms for data access', { exact: false })
    await userEvent.type(termsInput, ', more terms')

    const submitButton = screen.getByRole('button', { name: 'Save and Publish' })
    await userEvent.click(submitButton)

    // Dataset changes are not published yet, show confirmation dialog instead
    expect(mockAdapter.history.patch).toHaveLength(0)
    const modal = screen.getByRole('dialog')
    within(modal).getByText('invalidate the already granted data access rights (12 pcs)', {
      exact: false,
    })

    // Close dialog and cancel change in terms
    const cancel = within(modal).getByRole('button', { name: 'Cancel' })
    await userEvent.click(cancel)
    await userEvent.clear(termsInput)
    await userEvent.type(termsInput, 'terms')

    // Check values get submitted
    await userEvent.click(submitButton) // should submit data to metax
    const submitRights = JSON.parse(mockAdapter.history.patch[0].data).access_rights
    expect(submitRights).toEqual(
      expect.objectContaining({
        rems_approval_type: 'automatic',
        data_access_application_instructions: { en: 'how to apply', fi: 'näin haet' },
        data_access_terms: { en: 'terms' },
        data_access_reviewer_instructions: { en: 'instructions' },
      })
    )
  })

  it('does not need confirmation for publishing terms change with no approved applications', async () => {
    mockAdapter // mock application counts for draft_of dataset
      .onGet(`https://metaxv3:443/v3/datasets/${dataset.id}/rems-application-counts`)
      .reply(200, { approved: 0, submitted: 1 }) // no approved applications

    await renderQvain(
      {
        access_rights: {
          ...dataset.access_rights,
          access_type: access_type_permit,
          restriction_grounds: [restriction_grounds_research],
          rems_approval_type: 'automatic',
          data_access_application_instructions: { en: 'how to apply', fi: 'näin haet' },
          data_access_terms: { en: 'terms' },
          data_access_reviewer_instructions: { en: 'instructions' },
        },
      },
      { initialPath: '/dataset/linked-draft-id' }
    )

    // Test text input for data access fields
    const fields = screen.getByTestId('data-access-fields')
    const termsInput = within(fields).getByLabelText('terms for data access', { exact: false })
    await userEvent.type(termsInput, ', more terms')

    // Check values get submitted
    const submitButton = screen.getByRole('button', { name: 'Save and Publish' })
    await userEvent.click(submitButton) // should submit data to metax
    const submitRights = JSON.parse(mockAdapter.history.patch[0].data).access_rights
    expect(submitRights).toEqual(
      expect.objectContaining({
        rems_approval_type: 'automatic',
        data_access_application_instructions: { en: 'how to apply', fi: 'näin haet' },
        data_access_terms: { en: 'terms, more terms' },
        data_access_reviewer_instructions: { en: 'instructions' },
      })
    )
  })

  it('publish needs confirmation when admin org is changed to org where user has no admin rights', async () => {
    // Setup: User is QvainAdmin for org-1, but dataset owner is different user
    // User changes admin org to org-2 which they don't have admin rights to
    const datasetWithDifferentOwner = {
      ...dataset,
      metadata_owner: {
        ...dataset.metadata_owner,
        user: { username: 'different_user' }, // Different from current user 'teppo'
        admin_organization: 'org-1', // Original admin org is org-1 (user has admin rights)
      },
    }

    // Mock user with admin rights to org-1 only - set before renderQvain
    // This needs to override the default mock in renderQvain
    mockAdapter.onGet(`https://metaxv3:443/v3/auth/user`).reply(200, {
      name: 'teppo',
      admin_organizations: ['org-1'], // User has admin rights to org-1
      available_admin_organizations: [
        { id: 'org-1', pref_label: { en: 'Organization 1' } },
        { id: 'org-2', pref_label: { en: 'Organization 2' } },
        { id: 'org-3', pref_label: { en: 'Organization 3' } },
      ],
      default_admin_organization: { id: 'org-1', pref_label: { en: 'Organization 1' } },
    })

    await renderQvain(
      {
        ...datasetWithDifferentOwner,
      },
      { initialPath: '/dataset/linked-draft-id' }
    )

    // Update stores.Auth.setUser to match the mock - this needs to happen after renderQvain
    // but before we interact with admin org
    stores.Auth.setUser({
      name: 'teppo',
      adminOrganizations: ['org-1'], // User has admin rights to org-1
      availableAdminOrganizations: [
        { id: 'org-1', pref_label: { en: 'Organization 1', fi: 'Organisaatio 1' } },
        { id: 'org-2', pref_label: { en: 'Organization 2', fi: 'Organisaatio 2' } },
        { id: 'org-3', pref_label: { en: 'Organization 3', fi: 'Organisaatio 3' } },
      ],
      defaultAdminOrganization: {
        id: 'org-1',
        pref_label: { en: 'Organization 1', fi: 'Organisaatio 1' },
      },
    })

    // Wait for dataset to be loaded
    await waitFor(() => {
      expect(stores.Qvain.original).toBeDefined()
    })
    expect(stores.Qvain.original!.metadata_owner_admin_org).toBe('org-1')

    // Re-initialize admin org after user is updated - this should find org-1 in the options
    stores.Qvain.AdminOrg.selectDefaultAdminOrg()

    // Wait for admin org to be initialized - it should be set now
    await waitFor(
      () => {
        expect(stores.Qvain.AdminOrg.selectedAdminOrg).toBeDefined()
      },
      { timeout: 3000 }
    )
    expect(stores.Qvain.AdminOrg.selectedAdminOrg).not.toBeNull()

    // Change admin org to org-2 (user doesn't have admin rights to org-2)
    // Since we're using a linked draft, the select is disabled, so we set it directly in the store
    const org2Option = stores.Qvain.AdminOrg.adminOrgOptions.find(
      (org: any) => org.value === 'org-2'
    )
    expect(org2Option).toBeDefined()
    stores.Qvain.AdminOrg.setSelectedAdminOrg(org2Option)

    // Wait for selection to be applied
    await waitFor(() => {
      expect(stores.Qvain.AdminOrg.selectedAdminOrg.value).toBe('org-2')
    })

    // Confirm the selection
    stores.Qvain.AdminOrg.setConfirmationSelected(true)

    // Wait for confirmation to be applied
    await waitFor(() => {
      expect(stores.Qvain.AdminOrg.confirmationSelected).toBe(true)
    })

    // Click publish button
    const submitButton = screen.getByRole('button', { name: 'Save and Publish' })
    await userEvent.click(submitButton)

    // Dataset changes are not published yet, show confirmation dialog instead
    expect(mockAdapter.history.patch).toHaveLength(0)
    const modal = screen.getByRole('dialog')
    within(modal).getByText(
      "You are changing the organization which has the maintenance rights to this dataset's metadata",
      {
        exact: false,
      }
    )
    within(modal).getByText(
      "As you are the Qvain Admin user for this dataset you will no longer be able to make changes to the dataset's metadata",
      {
        exact: false,
      }
    )

    // Close dialog and cancel change
    const cancel = within(modal).getByRole('button', { name: 'Cancel' })
    await userEvent.click(cancel)
  })

  it('publish needs confirmation when both admin org change and REMS license change occur', async () => {
    // Setup: User is QvainAdmin, changes admin org, AND changes REMS license
    mockAdapter // mock application counts for draft_of dataset
      .onGet(`https://metaxv3:443/v3/datasets/${dataset.id}/rems-application-counts`)
      .reply(200, { approved: 12, submitted: 1 }) // has approved applications

    const datasetWithDifferentOwner = {
      ...dataset,
      metadata_owner: {
        ...dataset.metadata_owner,
        user: { username: 'different_user' }, // Different from current user 'teppo'
        admin_organization: 'org-1', // Original admin org is org-1
      },
      access_rights: {
        ...dataset.access_rights,
        access_type: access_type_permit,
        restriction_grounds: [restriction_grounds_research],
        rems_approval_type: 'automatic',
        data_access_application_instructions: { en: 'how to apply', fi: 'näin haet' },
        data_access_terms: { en: 'terms' },
        data_access_reviewer_instructions: { en: 'instructions' },
      },
    }

    // Mock user with admin rights to org-1 only - set before renderQvain
    mockAdapter.onGet(`https://metaxv3:443/v3/auth/user`).reply(200, {
      name: 'teppo',
      admin_organizations: ['org-1'], // User has admin rights to org-1
      available_admin_organizations: [
        { id: 'org-1', pref_label: { en: 'Organization 1', fi: 'Organisaatio 1' } },
        { id: 'org-2', pref_label: { en: 'Organization 2', fi: 'Organisaatio 2' } },
        { id: 'org-3', pref_label: { en: 'Organization 3', fi: 'Organisaatio 3' } },
      ],
      default_admin_organization: {
        id: 'org-1',
        pref_label: { en: 'Organization 1', fi: 'Organisaatio 1' },
      },
    })

    await renderQvain(
      {
        ...datasetWithDifferentOwner,
      },
      { initialPath: '/dataset/linked-draft-id' }
    )

    // Update stores.Auth.setUser to match the mock - this needs to happen after renderQvain
    // but before we interact with admin org
    stores.Auth.setUser({
      name: 'teppo',
      adminOrganizations: ['org-1'], // User has admin rights to org-1
      availableAdminOrganizations: [
        { id: 'org-1', pref_label: { en: 'Organization 1', fi: 'Organisaatio 1' } },
        { id: 'org-2', pref_label: { en: 'Organization 2', fi: 'Organisaatio 2' } },
        { id: 'org-3', pref_label: { en: 'Organization 3', fi: 'Organisaatio 3' } },
      ],
      defaultAdminOrganization: {
        id: 'org-1',
        pref_label: { en: 'Organization 1', fi: 'Organisaatio 1' },
      },
    })

    // Wait for dataset to be loaded
    await waitFor(() => {
      expect(stores.Qvain.original).toBeDefined()
    })
    expect(stores.Qvain.original!.metadata_owner_admin_org).toBe('org-1')

    // Re-initialize admin org after user is updated - this should find org-1 in the options
    // Make sure adminOrgOptions has the org before calling selectDefaultAdminOrg
    await waitFor(() => {
      expect(stores.Qvain.AdminOrg.adminOrgOptions.length).toBeGreaterThan(0)
    })
    expect(
      stores.Qvain.AdminOrg.adminOrgOptions.find((org: any) => org.value === 'org-1')
    ).toBeDefined()

    stores.Qvain.AdminOrg.selectDefaultAdminOrg()

    // Wait for admin org to be initialized - it should be set now
    await waitFor(
      () => {
        expect(stores.Qvain.AdminOrg.selectedAdminOrg).toBeDefined()
      },
      { timeout: 3000 }
    )
    expect(stores.Qvain.AdminOrg.selectedAdminOrg).not.toBeNull()
    expect(stores.Qvain.AdminOrg.selectedAdminOrg.value).toBe('org-1')

    // Change admin org to org-2 (user doesn't have admin rights to org-2)
    // Since we're using a linked draft, the select is disabled, so we set it directly in the store
    const org2Option = stores.Qvain.AdminOrg.adminOrgOptions.find(
      (org: any) => org.value === 'org-2'
    )
    expect(org2Option).toBeDefined()
    stores.Qvain.AdminOrg.setSelectedAdminOrg(org2Option)

    // Wait for selection to be applied
    await waitFor(() => {
      expect(stores.Qvain.AdminOrg.selectedAdminOrg.value).toBe('org-2')
    })

    // Confirm the admin org selection
    stores.Qvain.AdminOrg.setConfirmationSelected(true)

    // Wait for confirmation to be applied
    await waitFor(() => {
      expect(stores.Qvain.AdminOrg.confirmationSelected).toBe(true)
    })

    // Wait for data access section to be rendered
    // First wait for the toggle button to appear (this means the section is rendered)
    const toggleButton = await screen.findByTestId('toggle-data-access', {}, { timeout: 5000 })

    // Check if fields are already visible (auto-expanded if they have values)
    let fields
    try {
      fields = screen.getByTestId('data-access-fields')
    } catch {
      // If not visible, click to expand
      await userEvent.click(toggleButton)
      fields = await screen.findByTestId('data-access-fields')
    }

    // Change REMS terms
    const termsInput = within(fields).getByLabelText('terms for data access', { exact: false })
    await userEvent.type(termsInput, ', more terms')

    // Click publish button
    const submitButton = screen.getByRole('button', { name: 'Save and Publish' })
    await userEvent.click(submitButton)

    // Dataset changes are not published yet, show confirmation dialog instead
    // The REMS confirmation should appear first (it's checked first in the code)
    expect(mockAdapter.history.patch).toHaveLength(0)
    const remsModal = await screen.findByRole('dialog')
    within(remsModal).getByText('invalidate the already granted data access rights (12 pcs)', {
      exact: false,
    })

    // Close REMS dialog and revert the REMS change so we can test admin org modal
    const cancel = within(remsModal).getByRole('button', { name: 'Cancel' })
    await userEvent.click(cancel)

    // Wait for modal to close
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    })

    // Revert the REMS terms change so REMS license modal won't appear again
    await userEvent.clear(termsInput)
    await userEvent.type(termsInput, 'terms') // Back to original value

    // Now click publish again - should show REMS org confirmation
    await userEvent.click(submitButton)
    const remsOrgModal = await screen.findByRole('dialog')
    within(remsOrgModal).getByText(
      'You are changing the organization that handles data access applications',
      {
        exact: false,
      }
    )
    await userEvent.click(within(remsOrgModal).getByRole('button', { name: 'Save and Publish' }))

    // REMS org confirmation done, now should show admin org confirmation
    const adminOrgModal = await screen.findByRole('dialog')
    within(adminOrgModal).getByText(
      "You are changing the organization which has the maintenance rights to this dataset's metadata",
      {
        exact: false,
      }
    )
  })
})
