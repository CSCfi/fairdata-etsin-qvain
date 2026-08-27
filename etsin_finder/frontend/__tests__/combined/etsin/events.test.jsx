import { ThemeProvider } from 'styled-components'
import { MemoryRouter, Route, Routes } from 'react-router'
import { configure } from 'mobx'
import { render } from '@testing-library/react'

import etsinTheme from '@/styles/theme'
import { buildStores } from '@/stores'
import { StoresProvider } from '@/stores/stores'
import { versionTitles } from '../../__testdata__/dataset.ida'
import deprecatedDataset from '../../__testdata__/metaxv3/datasets/dataset_ida_c_deprecated'
import pasUseCopy from '../../__testdata__/metaxv3/datasets/dataset_ida_c_pasUseCopy'
import pasPreservationCopy from '../../__testdata__/metaxv3/datasets/dataset_ida_c_preservationCopy'
import Events from '@/components/etsin/Dataset/events'
import { tableToObjects } from '@helpers'
import { datasetSchema } from '@/stores/view/etsin/etsin.schemas'

deprecatedDataset.preservation_dataset_origin_version = {
  preferred_identifier: 'urn:nbn:fi:origin-of-preserved-dataset',
}

const identifier = deprecatedDataset.identifier
const path = `/dataset/${identifier}/events`

configure({ safeDescriptors: false })
const stores = buildStores()

const { dateFormat } = stores.Locale

configure({ safeDescriptors: true })
stores.Accessibility.handleNavigation = vi.fn()

const versionsToStores = () => {
  const versions = deprecatedDataset.dataset_versions
  for (const version of versions) {
    stores.Etsin.EtsinDataset.set('versions', versions[version])
  }
}


describe('Events page', () => {
  let sections

  const renderPage = async (dataset = deprecatedDataset) => {
    vi.resetAllMocks()

    // ensure dataset is valid
    datasetSchema.validateSync(dataset)

    stores.Etsin.EtsinDataset.set('dataset', dataset)
    versionsToStores()

    render(
      <StoresProvider store={stores}>
        <MemoryRouter initialEntries={[path]}>
          <ThemeProvider theme={etsinTheme}>
            <Routes>
              <Route
                path="/dataset/:identifier/events"
                element={<Events id="tab-events" dataset={dataset} versionTitles={versionTitles} />}
              />
            </Routes>
          </ThemeProvider>
        </MemoryRouter>
      </StoresProvider>
    )

    const sectionElements = Array.from(document.querySelectorAll('section#tab-events section'))

    // get wrappers for sections by title
    sections = sectionElements.reduce((map, section) => {
      const title = section.querySelector('h2').textContent
      const content = section.querySelector(':scope > :not(h2)')
      map[title] = content
      return map
    }, {})
  }

  it('should render provenances, deprecations and version deletions in events table', async () => {
    await renderPage()
    tableToObjects(sections['Events']).should.eql([
      { 'Title and Description': 'User-entered events' },
      {
        'Event type': 'Checked|(Unknown)',
        Who: 'Aalto University',
        When: `${dateFormat('2021-02-03')} – ${dateFormat('2021-02-23')}`,
        'Title and Description': 'Provenance name|Provenance description',
        Where: 'Bytom (Provenanssipaikka)',
      },
      {
        'Event type': 'Checked',
        Who: 'Aalto University',
        When: `– ${dateFormat('2021-02-23')}`,
        'Title and Description': 'Provenance name2|Provenance description2',
        Where: 'Provenanssipaikka2',
      },
      { 'Title and Description': 'Service-generated events' },
      {
        'Event type': 'Deprecated',
        Who: '-',
        When: dateFormat('2021-12-22T14:29:15+02:00'),
        'Title and Description': 'Data removed|Original data removed from Fairdata IDA',
        Where: '-',
      },
      {
        'Event type': 'Deleted',
        Who: '-',
        When: dateFormat('2021-12-20T14:28:54+02:00'),
        'Title and Description':
          'Dataset deletion|Deleted dataset version: 1Identifier of deleted dataset: 1af9f528-e7a7-43e4-9051-b5d07e889cde',
        Where: '-',
      },
    ])
  })

  it('should render other identifiers', async () => {
    await renderPage()
    Array.from(sections['Other identifiers'].querySelectorAll('li'))
      .map(li => li.textContent)
      .should.eql(['https://doi.org/identifier', 'https://doi.org/another_identifier'])
  })

  it('should render relations', async () => {
    await renderPage()
    tableToObjects(sections.Relations).should.eql([
      {
        Identifier: 'Identifier:|1234-aaaaa-tunniste',
        'Title and Description': 'Resource in English|Show Description',
        Type: 'Cites|(Collection)',
      },
    ])
  })

  it('should render origin dataset identifier', async () => {
    await renderPage()
    Array.from(sections['Origin dataset identifier'].querySelectorAll('li'))
      .map(li => li.textContent)
      .should.eql(['urn:nbn:fi:origin-of-preserved-dataset'])
  })

  it('should render deleted versions', async () => {
    await renderPage()
    tableToObjects(sections['Deleted versions']).should.eql([
      {
        Version: '1',
        'Delete date': '2021-12-20',
        'Link to dataset': '1af9f528-e7a7-43e4-9051-b5d07e889cde',
      },
    ])
  })

  it('should render other existing versions', async () => {
    await renderPage()
    tableToObjects(sections['Versions']).should.eql([
      {
        Identifier: 'https://urn.fi/urn:nbn:fi:att:12345688-4867-47f7-9874-112233445566',
        Number: '5',
        Title: 'English Title 4',
        Type: 'Older',
      },
      {
        Identifier: 'https://urn.fi/urn:nbn:fi:att:12345677-4867-47f7-9874-112233445566',
        Number: '4',
        Title: 'English Title 3',
        Type: 'Older',
      },
      {
        Identifier: 'https://urn.fi/urn:nbn:fi:att:12345678-4867-47f7-9874-112233445566',
        Number: '3',
        Title: 'English Title 2',
        Type: 'Older',
      },
      {
        Identifier: 'https://urn.fi/urn:nbn:fi:att:162e04c5-857b-477c-a452-cd063ee3c44d',
        Number: '2',
        Title: 'English Title',
        Type: 'Older',
      },
    ])
  })

  describe('table overflow container', () => {
    const tableSectionTitles = ['Events', 'Relations', 'Versions', 'Deleted versions']

    it.each(tableSectionTitles)(
      'wraps the %s table in its own horizontally scrollable container',
      async title => {
        await renderPage()
        const content = sections[title]

        // the table's overflow wrapper, not the <table> itself, is the section's direct child
        content.tagName.should.equal('DIV')
        window.getComputedStyle(content).overflowX.should.equal('auto')

        const table = content.querySelector('table')
        table.should.exist
        // overflow must live on the wrapper, not on the <table> element itself,
        // since browsers apply overflow on table boxes inconsistently
        window.getComputedStyle(table).overflowX.should.not.equal('scroll')
      }
    )

    it.each(tableSectionTitles)(
      'lets keyboard users focus and scroll the %s table container',
      async title => {
        await renderPage()
        const content = sections[title]
        const heading = content.previousElementSibling

        // a scrollable div is not otherwise reachable by keyboard, so it needs
        // to be focusable and identify itself to assistive tech via the heading it follows
        content.getAttribute('tabindex').should.equal('0')
        content.getAttribute('role').should.equal('region')
        heading.id.should.not.be.empty
        content.getAttribute('aria-labelledby').should.equal(heading.id)
      }
    )

    it('does not wrap the identifiers list, which is not a table, in a scroll container', async () => {
      await renderPage()
      const content = sections['Other identifiers']

      content.tagName.should.equal('UL')
      window.getComputedStyle(content).overflowX.should.not.equal('auto')
    })
  })

  describe('digital preservation datasets', () => {
    it('should render copy creation event for original version', async () => {
      await renderPage(pasUseCopy)
      tableToObjects(sections['Events']).should.eql([
        { 'Title and Description': 'Service-generated events' },
        {
          'Title and Description':
            'Copy created into Digital Preservation|Click here to open the Digital Preservation Service version',
          'Event type': '-',
          When: 'December 22, 2021',
          Who: '-',
          Where: '-',
        },
      ])
    })

    it('should render creation event for preservation version', async () => {
      await renderPage(pasPreservationCopy)
      tableToObjects(sections['Events']).should.eql([
        { 'Title and Description': 'Service-generated events' },
        {
          'Title and Description':
            'Created in Digital Preservation|Click here to open the use copy',
          'Event type': '-',
          When: 'October 13, 2022',
          Who: '-',
          Where: '-',
        },
      ])
    })
  })
})
