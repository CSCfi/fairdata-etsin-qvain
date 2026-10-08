import { cloneDeep } from 'lodash-es'

import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import axios from 'axios'
import MockAdapter from 'axios-mock-adapter'
import ReactModal from 'react-modal'

// context
import { StoresProvider } from '@/stores/stores'
import etsinTheme from '@/styles/theme'
import { MemoryRouter, Route, Routes } from 'react-router'
import { ThemeProvider } from 'styled-components'

import Dataset from '@/components/etsin/Dataset'

import { buildStores } from '@/stores'
import EnvClass from '@/stores/domain/env'

import { tableToObjects, textValues } from '@helpers'
import dataset_att_a from '@testdata/metaxv3/datasets/dataset_att_a'
import {
  dataset_open_a_catalog_expanded,
  dataset_rems,
  dataset_requires_login_catalog_expanded,
} from '@testdata/metaxv3/datasets/dataset_ida_a.data'
import {
  approvedApplication,
  approvedApplicationList,
  automaticREMSApplicationBase,
  manualREMSApplicationBase,
} from '@testdata/rems.data'
import { HelmetProvider } from 'react-helmet-async'

// Avoid reactmodal warnings
ReactModal.setAppElement(document.createElement('div'))

const mockAdapter = new MockAdapter(axios)

const getStores = ({ extraFlags = [] } = {}) => {
  const Env = new EnvClass()
  Env.history = {
    location: {
      pathname: 'https://etsin',
    },
  }
  Env.setMetaxV3Host('metaxv3', 443)
  Env.Flags.setFlag('ETSIN.UI.V2', true)
  Env.Flags.setFlag('ETSIN.REMS', true)
  for (const flag of extraFlags) {
    Env.Flags.setFlag(flag, true)
  }
  const stores = buildStores({ Env })

  return stores
}

const renderEtsin = async (
  dataset = dataset_open_a_catalog_expanded,
  {
    isAuthenticated = false,
    tab = undefined,
    remsApplicationBase = automaticREMSApplicationBase,
    beforeRender = () => {},
    extraFlags = [],
  } = {}
) => {
  mockAdapter.reset()
  mockAdapter
    .onGet(`https://metaxv3:443/v3/datasets/${dataset.id}`)
    .reply(200, { ...dataset, state: 'published' })
  mockAdapter.onGet(`https://metaxv3:443/v3/datasets/${dataset.id}/contact`).reply(200, {})
  mockAdapter
    .onGet(`https://metaxv3:443/v3/datasets/${dataset.id}/rems-application-base`)
    .reply(200, remsApplicationBase)
  mockAdapter
    .onPost(`https://metaxv3:443/v3/datasets/${dataset.id}/rems-applications`)
    .reply(200, { success: true, 'application-id': 123 })
  mockAdapter
    .onGet(`https://metaxv3:443/v3/datasets/${dataset.id}/rems-applications`)
    .reply(200, [])
  const stores = getStores({ extraFlags })
  if (isAuthenticated) {
    // REMS requires user login
    stores.Auth.setUser({
      isAuthenticated: true,
      name: 'fd_user3',
      firstName: 'fd',
      lastName: 'user',
      loggedIn: true,
      homeOrganizationId: undefined,
      idaProjects: [],
      csrfToken: undefined,
    })
  }

  const initialEntries = [`/dataset/${dataset.id}`]

  if (tab) {
    initialEntries[0] += `/${tab}`
  }

  beforeRender()

  render(
    <HelmetProvider>
      <ThemeProvider theme={etsinTheme}>
        <MemoryRouter initialEntries={initialEntries}>
          <StoresProvider store={stores}>
            <Routes>
              <Route path="/dataset/:identifier/*" Component={Dataset} />
            </Routes>
          </StoresProvider>
        </MemoryRouter>
      </ThemeProvider>
    </HelmetProvider>
  )

  await screen.findByRole('article')
}

const cleanupText = node => {
  // Return node.textContent without tooltip texts
  const clone = node.cloneNode(true)
  for (const tooltip of clone.querySelectorAll('[class*="Tooltip"]')) {
    tooltip.remove()
  }
  const text = clone.textContent
  clone.remove()
  return text
}

const getDLValues = () => {
  // Return map of <dt> text to corresponding <dd> text content
  const dts = document.getElementsByTagName('dt')
  const values = {}
  for (const dt of dts) {
    const dd = dt.nextElementSibling
    expect(dd.tagName).toBe('DD') // DT should be followed by DD
    if (dt.textContent === 'Other identifiers') {
      values[dt.textContent] = dd.textContent
    } else {
      values[cleanupText(dt.firstChild)] = dd.textContent
    }
  }

  return values
}

describe('Etsin dataset page', () => {
  test('renders dataset', async () => {
    const newDataset = cloneDeep(dataset_open_a_catalog_expanded)
    newDataset.remote_resources = [
      {
        ...newDataset.remote_resources[0],
        data_service: 'urn:service:lumi-aif',
      },
    ]
    newDataset.data_catalog = {
      ...newDataset.data_catalog,
      data_services: [
        {
          id: 'urn:service:lumi-aif',
          pref_label: { en: 'LUMI AI Factory' },
        },
      ],
    }
    newDataset.other_identifiers.push(
      { notation: 'urn:nbn:fi:csc-test' },
      { notation: 'doi:10.0000/00-00' },
      { notation: 'not-a-link' }
    )

    await renderEtsin(newDataset)
    screen.getByRole('heading', { name: /All Fields Test Dataset/ })
    screen.getByRole('button', { name: 'Open' })
    /* Click Other identifiers title's plus button so that other identifiers
    are rendered:*/
    await userEvent.click(screen.getByTestId('toggle-show-expandable-dataset-info-item-children'))

    const values = getDLValues()
    expect(values).toEqual({
      Description: expect.stringContaining('This dataset is used for testing all fields'),
      'Data services': 'LUMI AI Factory',
      'Data Service': 'LUMI AI Factory',
      'Data Type': 'Audiovisual',
      'Field of Science': 'Computer and information sciences',
      Keywords:
        'test, software development, web-development, testi, ohjelmistokehitys, web-kehitys',
      Language: 'Finnish, English',
      'Spatial Coverage':
        'Unioninkatu (Random Address in Helsinki)Tapiola (Another Random Address in Espoo)',
      'Temporal Coverage': 'September 20, 2023 – November 25, 2023',
      'Catalog publisher': 'Ministry of Education and Culture, Finland',
      Identifier: expect.stringContaining('doi: 10.23729/ee43f42b-e455-4849-9d70-7e3a52b307f5'),
      Cite: 'Copy Citation/References',
      'Subject heading': 'software developmentweb pages',
      License: 'Other (Open)Creative Commons Attribution 4.0 International (CC BY 4.0)',
      'Projects and Funding': 'Project',
      Access: 'Open',
      Publisher: 'Test org, Test dept',
      Curator: 'Kone Foundation',
      'Other identifiers': 'urn:nbn:fi:csc-testdoi:10.0000/00-00',
    })
  })

  test('renders citation modal', async () => {
    await renderEtsin()
    await userEvent.click(screen.getByRole('button', { name: 'Copy Citation/References' }))
    const dialog = screen.getByRole('dialog')
    const header = within(dialog).getByRole('heading', { name: 'APA' })
    expect(header.nextElementSibling.textContent).toEqual(
      'Kone Foundation, & Henkilö, K. (2023). All Fields Test Dataset. ' +
        'Test org, Test dept. https://doi.org/10.23729/ee43f42b-e455-4849-9d70-7e3a52b307f5'
    )
  })

  describe('signposting support', () => {
    test('renders links for a dataset with a DOI PID', async () => {
      const dataset = cloneDeep(dataset_open_a_catalog_expanded)
      dataset.actors[1].person.external_identifier = 'https://orcid.org/0009-0000-0000-000X'
      await renderEtsin(dataset)
      const head = document.head
      const typeLinks = head.querySelectorAll("link[rel='type']")
      const typeHrefs = Array.from(typeLinks).map(link => link.getAttribute('href'))
      const citeAsHref = head.querySelector("link[rel='cite-as']").getAttribute('href')
      const authorHref = head.querySelector("link[rel='author']")?.getAttribute('href')
      const licenseLinks = head.querySelectorAll("link[rel='license']")
      const licenseHrefs = Array.from(licenseLinks).map(link => link.getAttribute('href'))
      const metadataLinks = head.querySelectorAll("link[rel='describedby']")
      const metadataHrefs = Array.from(metadataLinks).map(link => link.getAttribute('href'))
      const metadataTypes = Array.from(metadataLinks).map(link => link.getAttribute('type'))

      expect(typeHrefs).toEqual(['https://schema.org/Dataset', 'https://schema.org/AboutPage'])
      expect(citeAsHref).toBe('https://doi.org/10.23729/ee43f42b-e455-4849-9d70-7e3a52b307f5')
      expect(authorHref).toBe('https://orcid.org/0009-0000-0000-000X')
      expect(licenseHrefs).toEqual([
        'http://uri.suomi.fi/codelist/fairdata/license/code/other-open',
        'http://uri.suomi.fi/codelist/fairdata/license/code/CC-BY-4.0',
      ])
      expect(metadataHrefs).toEqual([
        'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0',
        'https://doi.org/10.23729/ee43f42b-e455-4849-9d70-7e3a52b307f5',
        'https://doi.org/10.23729/ee43f42b-e455-4849-9d70-7e3a52b307f5',
      ])
      expect(metadataTypes).toEqual([
        'application/json',
        'application/ld+json',
        'application/vnd.datacite.datacite+json',
      ])
    })

    test('renders links for a dataset with a URN PID and no author link', async () => {
      await renderEtsin(dataset_att_a)
      const head = document.head
      const typeLinks = head.querySelectorAll("link[rel='type']")
      const typeHrefs = Array.from(typeLinks).map(link => link.getAttribute('href'))
      const citeAsHref = head.querySelector("link[rel='cite-as']").getAttribute('href')
      const author = head.querySelector("link[rel='author']")
      const licenseLinks = head.querySelectorAll("link[rel='license']")
      const licenseHrefs = Array.from(licenseLinks).map(link => link.getAttribute('href'))
      const metadataLinks = head.querySelectorAll("link[rel='describedby']")
      const metadataHrefs = Array.from(metadataLinks).map(link => link.getAttribute('href'))
      const metadataTypes = Array.from(metadataLinks).map(link => link.getAttribute('type'))

      expect(typeHrefs).toEqual(['https://schema.org/Dataset', 'https://schema.org/AboutPage'])
      expect(citeAsHref).toBe('https://urn.fi/urn:nbn:fi:att:be05442c-1cb6-4fb3-999b-d076d12c7842')
      expect(author).not.toBeInTheDocument()
      expect(licenseHrefs).toEqual([
        'http://uri.suomi.fi/codelist/fairdata/license/code/CC-BY-4.0',
        'http://uri.suomi.fi/codelist/fairdata/license/code/CC-BY-1.0',
      ])
      expect(metadataHrefs).toEqual([
        'https://metaxv3:443/v3/datasets/2356c755-c2cb-4cdc-9db1-380b7d025fd8',
      ])
      expect(metadataTypes).toEqual(['application/json'])
    })
  })

  test('renders REMS application without form', async () => {
    await renderEtsin(dataset_rems, { isAuthenticated: true })
    await userEvent.click(screen.getByTestId('rems-button'))
    const dialog = screen.getByRole('dialog')
    within(dialog).getByRole('heading', { name: 'Apply for Data Access' })

    // List licenses, terms for data access should be first
    const listItems = within(dialog)
      .getAllByRole('listitem')
      .map(e => textValues(e))
    expect(listItems).toEqual([
      ['Terms for data access', 'Terms here'],
      [
        'Creative Commons Attribution 4.0 International (CC BY 4.0)',
        'http://uri.suomi.fi/codelist/fairdata/license/code/CC-BY-4.0',
      ],
      ['License name', 'https://license.url'],
    ])

    // Submit button should be clickable after accepting terms
    await userEvent.click(
      within(dialog).getByRole('checkbox', {
        name: 'I agree to the terms for data access and the licenses.',
      })
    )
    const clickSubmitPromise = userEvent.click(
      within(dialog).getByRole('button', { name: 'Submit' })
    )

    // Mock responses for created application
    mockAdapter
      .onGet(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-applications`)
      .reply(200, approvedApplicationList)
    mockAdapter
      .onGet(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-applications/123`)
      .reply(200, approvedApplication)
    await clickSubmitPromise

    // Check that correct application creation request is sent
    expect(mockAdapter.history.post).toHaveLength(1)
    const request = mockAdapter.history.post[0]
    expect(request.url).toBe(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0/rems-applications'
    )
    expect(request.data).toBe('{"accept_licenses":[4,1,5]}')

    // Created application should be in a new tab and active
    const tab = within(dialog).getByRole('tab', { name: 'Application 2025/17' })
    expect(tab.getAttribute('aria-selected')).toBe('true')
    expect(within(dialog).getByText('Application created on March 5, 2025')).toBeInTheDocument()

    mockAdapter.resetHistory()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))

    expect(mockAdapter.history.get.length).toEqual(2)
    const reloadRequest = mockAdapter.history.get[0]
    expect(reloadRequest.url).toBe(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0'
    )
    const contactRequest = mockAdapter.history.get[1]
    expect(contactRequest.url).toBe(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0/contact'
    )
  })

  test('renders REMS application with form', async () => {
    await renderEtsin(dataset_rems, {
      isAuthenticated: true,
      remsApplicationBase: manualREMSApplicationBase,
    })
    await userEvent.click(screen.getByTestId('rems-button'))
    const dialog = screen.getByRole('dialog')
    within(dialog).getByRole('heading', { name: 'Apply for Data Access' })

    // List licenses, terms for data access should be first
    const listItems = within(dialog)
      .getAllByRole('listitem')
      .map(e => textValues(e))
    expect(listItems).toEqual([
      ['Terms for data access', 'Terms here'],
      [
        'Creative Commons Attribution 4.0 International (CC BY 4.0)',
        'http://uri.suomi.fi/codelist/fairdata/license/code/CC-BY-4.0',
      ],
    ])

    // Submit button should be clickable after accepting terms
    await userEvent.click(
      within(dialog).getByRole('checkbox', {
        name: 'I agree to the terms for data access and the license.',
      })
    )

    expect(within(dialog).getByRole('button', { name: 'Submit' })).toBeDisabled()

    const projectDescriptionInput = within(dialog).getByRole('textbox', {
      name: /description of your research project/i,
    })
    const proceduresInput = within(dialog).getByRole('textbox', {
      name: /procedures to prevent unauthorized access/i,
    })
    const otherPersonsInput = within(dialog).getByRole('textbox', { name: /other persons/i })

    await userEvent.type(projectDescriptionInput, 'this is my project')
    expect(within(dialog).getByRole('button', { name: 'Submit' })).not.toBeDisabled()

    await userEvent.type(proceduresInput, 'this is how i protect the data')
    await userEvent.type(otherPersonsInput, 'this is who sees the data')

    const clickSubmitPromise = userEvent.click(
      within(dialog).getByRole('button', { name: 'Submit' })
    )

    // Mock responses for created application
    mockAdapter
      .onGet(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-applications`)
      .reply(200, approvedApplicationList)
    mockAdapter
      .onGet(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-applications/123`)
      .reply(200, approvedApplication)
    await clickSubmitPromise

    // Check that correct application creation request is sent
    expect(mockAdapter.history.post).toHaveLength(1)
    const request = mockAdapter.history.post[0]
    expect(request.url).toBe(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0/rems-applications'
    )
    expect(JSON.parse(request.data)).toEqual({
      accept_licenses: [4, 1],
      field_values: [
        { form: 12, field: 'project_description', value: 'this is my project' },
        { form: 12, field: 'access_control', value: 'this is how i protect the data' },
        { form: 12, field: 'other_persons', value: 'this is who sees the data' },
      ],
    })

    // Created application should be in a new tab and active
    const tab = within(dialog).getByRole('tab', { name: 'Application 2025/17' })
    expect(tab.getAttribute('aria-selected')).toBe('true')
    expect(within(dialog).getByText('Application created on March 5, 2025')).toBeInTheDocument()
  })

  test('renders closed REMS application', async () => {
    // Mock responses for closed application
    const closedApplication = {
      ...approvedApplication,
      'application/state': 'application.state/closed',
      'application/events': [
        ...approvedApplication['application/events'],
        {
          'event/id': 966,
          'event/type': 'application.event/closed',
          'event/time': '2025-11-14T10:55:46.827Z',
          'event/actor': 'metax',
          'application/id': 281,
          'event/actor-attributes': {
            userid: 'metax',
            name: 'Metax',
          },
          'application/comment': 'Dataset license has changed.',
          'event/visibility': 'visibility/public',
        },
      ],
    }

    const beforeRender = () => {
      mockAdapter
        .onGet(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-applications`)
        .reply(200, [closedApplication])
      mockAdapter
        .onGet(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-applications/123`)
        .reply(200, closedApplication)
    }

    await renderEtsin(dataset_rems, { isAuthenticated: true, beforeRender })
    await userEvent.click(screen.getByTestId('rems-button'))
    const dialog = screen.getByRole('dialog')

    // Open closed application
    const tab = within(dialog).getByRole('tab', { name: 'Application 2025/17' })
    await userEvent.click(tab)
    expect(tab.getAttribute('aria-selected')).toBe('true')
    expect(
      within(dialog).getByText('cancelled due to changes in license', { exact: false })
    ).toBeInTheDocument()
  })

  test('allows resubmitting returned REMS application', async () => {
    // Mock responses for returned application
    const forms = cloneDeep(manualREMSApplicationBase['application/forms'])
    forms[0]['form/fields'][0]['field/value'] = 'old value 1'
    forms[0]['form/fields'][1]['field/value'] = 'old value 2'
    forms[0]['form/fields'][2]['field/value'] = 'old value 3'
    const returnedApplication = {
      ...approvedApplication,
      'application/forms': forms,
      'application/state': 'application.state/returned',
      'application/events': [
        ...approvedApplication['application/events'],
        {
          'event/id': 777,
          'event/type': 'application.event/returned',
          'event/time': '2025-11-14T10:55:46.827Z',
          'event/actor': 'handler',
          'application/id': 281,
          'event/actor-attributes': {
            userid: 'handler',
            name: 'Handler',
          },
          'application/comment': 'Teepä vähän muutoksia.',
          'event/visibility': 'visibility/public',
        },
      ],
    }

    const beforeRender = () => {
      mockAdapter
        .onGet(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-applications`)
        .reply(200, [returnedApplication])
      mockAdapter
        .onGet(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-applications/123`)
        .reply(200, returnedApplication)
      mockAdapter
        .onPost(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-applications/123/submit`)
        .reply(200, { success: true, 'application-id': 123 })
    }

    await renderEtsin(dataset_rems, { isAuthenticated: true, beforeRender })
    await userEvent.click(screen.getByTestId('rems-button'))
    const dialog = screen.getByRole('dialog')

    // Open closed application
    const tab = within(dialog).getByRole('tab', { name: 'Application 2025/17' })
    await userEvent.click(tab)
    expect(tab.getAttribute('aria-selected')).toBe('true')

    expect(
      within(dialog).getByText('Application needs to be amended', { exact: false })
    ).toBeInTheDocument()

    // Clear old project description
    const projectDescriptionInput = within(dialog).getByRole('textbox', {
      name: /description of your research project/i,
    })
    await userEvent.clear(projectDescriptionInput)

    // Required field empty -> submit not allowed
    let submitButton = within(dialog).getByRole('button', { name: 'Submit' })
    expect(submitButton).toBeDisabled()

    // Type new value in project description
    await userEvent.type(projectDescriptionInput, 'new description here')
    expect(submitButton).not.toBeDisabled()
    await userEvent.click(submitButton)

    // Check that correct application submit request is sent
    expect(mockAdapter.history.post).toHaveLength(1)
    const request = mockAdapter.history.post[0]
    expect(request.url).toBe(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0/rems-applications/123/submit'
    )
    expect(JSON.parse(request.data)).toEqual({
      accept_licenses: [4, 1, 5],
      field_values: [
        { form: 12, field: 'project_description', value: 'new description here' },
        { form: 12, field: 'access_control', value: 'old value 2' },
        { form: 12, field: 'other_persons', value: 'old value 3' },
      ],
    })
  })

  test('renders REMS error message', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {}) // hide console.error from output
    await renderEtsin(dataset_rems, { isAuthenticated: true })

    mockAdapter
      .onGet(`https://metaxv3:443/v3/datasets/${dataset_rems.id}/rems-application-base`)
      .reply(500, automaticREMSApplicationBase)

    await userEvent.click(screen.getByTestId('rems-button'))
    const dialog = screen.getByRole('dialog')
    within(dialog).getByRole('heading', { name: 'Apply for Data Access' })
    within(dialog).getByText('There was an error loading access data')
    expect(within(dialog).getByRole('button', { name: 'Submit' })).toBeDisabled()
  })

  test('renders dataset with login access type', async () => {
    await renderEtsin(dataset_requires_login_catalog_expanded, { tab: 'Data' })
    screen.getByRole('heading', { name: /Files/ })
    expect(screen.getByText('1 file')).toBeInTheDocument()
    expect(screen.getByText('(1000 Bytes)')).toBeInTheDocument()
    expect(screen.getByText('Users have to log in to access the data.')).toBeInTheDocument()
  })
})

describe('Initial dataset rendering', () => {
  const dataset = dataset_open_a_catalog_expanded
  let initialDataset

  beforeEach(() => {
    initialDataset = document.createElement('script')
    initialDataset.type = 'application/json'
    initialDataset.id = 'initial-dataset'
    initialDataset.textContent = JSON.stringify(dataset)
    document.body.appendChild(initialDataset)
  })

  afterEach(() => {
    initialDataset.remove()
  })

  test('uses dataset from #initial-dataset', async () => {
    await renderEtsin(dataset)
    screen.getByRole('heading', { name: /All Fields Test Dataset/ })
    const urls = mockAdapter.history.get.map(v => v.url)
    expect(urls).not.toContain(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0'
    )
    expect(urls).toContain(
      'https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0/contact'
    )
    expect(initialDataset.parentElement).toBe(null) // initial-dataset removed after use
  })

  test('does not use #initial-dataset', async () => {
    await renderEtsin(dataset, { extraFlags: ['ETSIN.FORCE_DATASET_FETCH'] })
    screen.getByRole('heading', { name: /All Fields Test Dataset/ })
    const urls = mockAdapter.history.get.map(v => v.url)
    expect(urls).toContain('https://metaxv3:443/v3/datasets/4eb1c1ac-b2a7-4e45-8c63-099b0e7ab4b0')
    expect(initialDataset.parentElement).not.toBe(null) // initial-dataset ignored
  })
})

const spatial_ref_olari = {
  url: 'https://finto.fi/yso-paikat/en/page/p204788?clang=fi',
  pref_label: { en: 'Olari', fi: 'Olari (Espoo)', sv: 'Olars (Esbo)' },
  in_scheme: 'http://www.yso.fi/onto/yso/places',
  as_wkt: 'POINT(24.73137 60.17190)',
}

const spatial_olari = {
  reference: spatial_ref_olari,
  full_address: 'Komeetankatu 2, 02210 Espoo',
  altitude_in_meters: 0,
  id: 'c04c4768-515e-463d-a3d8-000000000000',
  custom_wkt: ['POINT(24.7337401 60.1663356)'],
}

const spatial_autti = {
  id: 'c04c4768-515e-463d-0000-000000000000',
  custom_wkt: ['POINT(27.10814 66.32100)'],
}

const spatial_geolocation = {
  id: 'c04c4768-515e-463d-0000-000000000000',
  geographic_name: 'Some geolocation',
  geolocations: {
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: {
          type: 'Polygon',
          coordinates: [
            [
              [27.0, 66.3],
              [27.2, 66.3],
              [27.1, 66.5],
              [27.0, 66.3],
            ],
          ],
        },
      },
    ],
  },
}

describe('Etsin map tab', () => {
  test('renders map table', async () => {
    const dataset = cloneDeep(dataset_open_a_catalog_expanded)
    dataset.spatial.push(spatial_olari, spatial_autti)

    await renderEtsin(dataset, { isAuthenticated: false, tab: 'maps' })

    const mapTableValues = tableToObjects(screen.getByRole('table'))

    /*If a spatial record doesn't contain any map table data, it should not
    be displayed: */
    expect(mapTableValues).not.toContain({
      'Geographical name': '-',
      'Full address': '-',
      'Altitude (m)': '-',
    })

    expect(mapTableValues).toEqual([
      {
        'Geographical name': 'Random Address in Helsinki',
        'Full address': 'Unioninkatu 6, Helsinki',
        'Altitude (m)': '-',
      },
      {
        'Geographical name': 'Another Random Address in Espoo',
        'Full address': 'Itätuulenkuja 3, Espoo',
        'Altitude (m)': '1337',
      },
      {
        'Geographical name': 'Olari',
        'Full address': 'Komeetankatu 2, 02210 Espoo',
        'Altitude (m)': '0',
      },
    ])
  })

  test('renders popup when clicking map marker', async () => {
    const dataset = dataset_open_a_catalog_expanded

    await renderEtsin(dataset, { isAuthenticated: false, tab: 'maps' })

    // Wait for map marker to show up, click it
    const markers = document.querySelector('.leaflet-marker-pane')
    const button = await within(markers).findByRole('button')
    await userEvent.click(button)

    // Check data in the marker popup
    const popup = document.querySelector('.leaflet-popup-pane')
    expect(popup).toHaveTextContent('67.605020° N, 24.145850° E')
    expect(popup).toHaveTextContent('Unioninkatu')
    expect(popup).toHaveTextContent('Random Address in Helsinki')
  })

  test('renders spatial with geolocations', async () => {
    const dataset = cloneDeep(dataset_open_a_catalog_expanded)
    dataset.spatial = [spatial_geolocation]

    await renderEtsin(dataset, { isAuthenticated: false, tab: 'maps' })

    // Wait for polygon to show up as an svg element
    const overlayPane = document.querySelector('.leaflet-overlay-pane')
    await waitFor(() => expect(overlayPane.querySelector('svg')).toBeInTheDocument())
  })
})
