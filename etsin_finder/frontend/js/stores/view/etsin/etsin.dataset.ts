import { observable, action, actionBound, computed, runInAction } from 'mobx'
import {
  DATA_CATALOG_IDENTIFIER,
  ACCESS_TYPE_URL,
  PRESERVATION_EVENT_CREATED,
} from '@/utils/constants'
import Cite from './cite'
import EtsinDatasetRems from './etsin.rems'
import idnToLink from '@/utils/idnToLink'
import AbortClient from '@/utils/AbortClient'
import type Env from '@/stores/domain/env'
import type Locale from '../locale'
import type Access from '../access'
import type {
  DatasetType,
  PreservationDataset,
  ReferenceData,
  Role,
  Spatial,
} from './etsin.schemas'
import type { EtsinFiles } from './etsin.files'
import type { StringTranslationKey } from '../locale'

type EtsinPreservation = {
  preservedCopy?: PreservationDataset
  useCopy?: PreservationDataset
  state: number
  stateModified?: string
  preservationIdentifier?: string
}

type Relation = {
  identifier?: string
  metax_identifier: string
}

type TypedRelation = Relation & {
  type?: ReferenceData
}

export type MetadataFormatOption = {
  value: string
  label: StringTranslationKey
  url: string
}

class EtsinDataset {
  Access: Access
  Env: Env
  Locale: Locale
  citations: Cite
  rems: EtsinDatasetRems
  client: AbortClient

  constructor({ Access, Env, Locale }: { Access: Access; Env: Env; Locale: Locale }) {
    this.Access = Access
    this.Locale = Locale
    this.Env = Env
    this.citations = new Cite({ Stores: this, Locale })
    this.rems = new EtsinDatasetRems({ EtsinDataset: this, Env })
    this.client = new AbortClient()
  }

  @observable accessor dataset: DatasetType | null = null

  @observable accessor packages = null

  @observable accessor files: EtsinFiles | null = null

  @observable accessor emailInfo = null

  @observable accessor showCitationModal = false

  @observable accessor inInfo = null

  @computed get dataCatalog() {
    return this.dataset?.data_catalog
  }

  @computed get persistentIdentifier() {
    return this.dataset?.persistent_identifier || this.identifier
  }

  @computed get identifier() {
    return this.dataset?.id
  }

  @computed get otherIdentifiers() {
    return this.dataset?.other_identifiers
  }

  @computed get accessRights() {
    return this.dataset?.access_rights
  }

  @computed get draftOf() {
    return this.dataset?.draft_of
  }

  @computed get isDraft() {
    return this.dataset?.state === 'draft'
  }

  @computed get isPublished() {
    return this.dataset?.state === 'published'
  }

  @computed get isIda() {
    return this.dataCatalog?.id === DATA_CATALOG_IDENTIFIER.IDA
  }

  @computed get isPas() {
    return this.dataCatalog?.id === DATA_CATALOG_IDENTIFIER.PAS
  }

  @computed get isCumulative() {
    return this.dataset?.cumulative_state === 1
  }

  @computed get isHarvested() {
    return this.dataCatalog?.is_external
  }

  @computed get isRemoved() {
    return Boolean(this.dataset?.removed)
  }

  @computed get isDeprecated() {
    return Boolean(this.dataset?.deprecated)
  }

  @computed get dateDeprecated() {
    return this.dataset?.deprecated
  }

  @computed get isRems() {
    return (
      this.accessRights?.access_type.url === ACCESS_TYPE_URL.PERMIT ||
      this.accessRights?.access_type.url === ACCESS_TYPE_URL.RESTRICTED
    )
  }

  @computed get datasetMetadata() {
    return {
      releaseDate: this.dataset?.issued,
      modified: this.dataset?.modified,
      title: this.dataset?.title,
      description: this.dataset?.description || undefined,
      fieldOfScience: this.dataset?.field_of_science,
      subjectHeading: this.dataset?.theme,
      keywords: this.dataset?.keyword,
      language: this.dataset?.language,
      spatial: this.shapeSpatial(this.dataset?.spatial),
      temporal: this.dataset?.temporal,
      projects: this.dataset?.projects,
      infrastructure: this.dataset?.infrastructure,
    }
  }

  @computed get provenance() {
    return this.dataset?.provenance
  }

  // Returns those provenances that are PAS creation events. Currently, other
  // PAS events are ignored.
  @computed get pasProvenances() {
    if (!this.hasProvenances || !this.provenance) {
      return []
    }

    return this.provenance.filter(
      event => event.preservation_event?.url === PRESERVATION_EVENT_CREATED
    )
  }

  // Returns all user-entered events, i.e. all other provenances except PAS
  // events:
  @computed get userEnteredProvenances() {
    if (!this.hasProvenances) {
      return []
    }

    return this.provenance!.filter(event => !event.preservation_event)
  }

  actorsByRole(role: Role) {
    const actors = this.dataset?.actors || []
    return actors.filter(actor => actor.roles?.includes(role))
  }

  @computed get creators() {
    return this.actorsByRole('creator')
  }

  @computed get contributors() {
    return this.actorsByRole('contributor')
  }

  @computed get curators() {
    return this.actorsByRole('curator')
  }

  @computed get publisher() {
    const publishers = this.actorsByRole('publisher')

    if (publishers.length > 0) {
      return publishers[0]
    }

    return null
  }

  @computed get rightsHolders() {
    return this.actorsByRole('rights_holder')
  }

  @computed get actors() {
    return {
      creators: this.creators,
      contributors: this.contributors,
      curators: this.curators,
      publisher: this.publisher,
      rightsHolders: this.rightsHolders,
    }
  }

  @computed get preservation(): EtsinPreservation {
    const originalPreservation = this.dataset?.preservation
    if (!originalPreservation) {
      return {
        state: -1,
      }
    }

    const preservationObject: EtsinPreservation = {
      state: originalPreservation.state,
      stateModified: originalPreservation.state_modified,
      preservationIdentifier: originalPreservation.preservation_identifier,
    }

    if (
      originalPreservation.dataset_origin_version &&
      !originalPreservation.dataset_origin_version.removed
    ) {
      preservationObject.useCopy = originalPreservation.dataset_origin_version
    }
    preservationObject.preservedCopy = originalPreservation.dataset_version
    return preservationObject
  }

  getFormatOption(
    format: 'json' | 'datacite' | 'fairdata_datacite' | 'ro_crate'
  ): MetadataFormatOption {
    const identifier = this.identifier!
    const metaxUrls = this.Env.metaxUrls
    if (format === 'json') {
      return {
        value: 'json',
        url: metaxUrls.datasetFormat(identifier, 'json'),
        label: `dataset.datasetAsFile.json`,
      }
    } else if (format === 'datacite') {
      return {
        value: 'datacite',
        url: metaxUrls.datasetFormat(identifier, 'datacite'),
        label: `dataset.datasetAsFile.datacite`,
      }
    } else if (format === 'fairdata_datacite') {
      return {
        value: 'fairdata_datacite',
        url: metaxUrls.datasetFormat(identifier, 'datacite'),
        label: `dataset.datasetAsFile.fairdata_datacite`,
      }
    } else if (format === 'ro_crate') {
      // Determine download host by replacing subdomain with download-v3.
      // Temporary solution, later this should be configured explicitly.
      const host = window.location.host
      const [_subdomain, ...rest] = host.split('.')
      const dlUrl = `https://download-v3.${rest.join('.')}/api/metadata/${identifier}`
      return {
        value: 'ro_crate',
        url: dlUrl,
        label: `dataset.datasetAsFile.ro_crate`,
      }
    }
    throw Error(`Unknown format ${format}`)
  }

  @computed get metadataFormats(): MetadataFormatOption[] {
    let downloadV3Options: MetadataFormatOption[] = []
    if (this.Env.Flags.flagEnabled('DOWNLOAD_SERVICE_V3')) {
      downloadV3Options = [this.getFormatOption('ro_crate')]
    }

    const json = this.getFormatOption('json')
    if (
      this.preservation.preservationIdentifier?.includes('doi') ||
      this.persistentIdentifier?.includes('doi')
    ) {
      return [json, ...downloadV3Options, this.getFormatOption('datacite')]
    }
    if (
      this.persistentIdentifier?.startsWith('urn:nbn:fi:att:') ||
      this.persistentIdentifier?.startsWith('urn:nbn:fi:csc') ||
      this.persistentIdentifier?.startsWith('urn:nbn:fi:fd-')
    ) {
      return [json, ...downloadV3Options, this.getFormatOption('fairdata_datacite')]
    }
    return [json, ...downloadV3Options]
  }

  @computed get hasFiles() {
    return Boolean(this.dataset?.fileset?.total_files_count)
  }

  @computed get fileTypes() {
    if (this.hasFiles) {
      return this.Locale.getValueTranslation(this.dataset?.fileset?.file_types)
    }
    if (this.hasRemoteResources) {
      const typeSet = this.dataset?.remote_resources?.reduce((types, single) => {
        if (single.file_type) {
          types.add(this.Locale.getValueTranslation(single.file_type.pref_label))
        }
        return types
      }, new Set<string>())

      if (!typeSet) {
        return []
      }

      const filetypes = [...typeSet].filter(Boolean).sort((a, b) => a.localeCompare(b))
      return filetypes
    }
    return null
  }

  @computed get hasRemoteResources() {
    return Boolean(this.dataset?.remote_resources?.length)
  }

  @computed get remoteResources() {
    if (this.dataset && this.hasRemoteResources) {
      return this.dataset.remote_resources
    }
    return null
  }

  @computed get dataCatalogDataServices() {
    return this.dataCatalog?.data_services || []
  }

  @computed get dataServiceLabelByIdentifier() {
    return this.dataCatalogDataServices.reduce((labelByIdentifier, service) => {
      const label = this.Locale.getValueTranslation(service?.pref_label)
      if (!label) {
        return labelByIdentifier
      }

      const identifier = service.id?.trim()
      if (identifier) {
        labelByIdentifier.set(identifier, label)
      }
      return labelByIdentifier
    }, new Map())
  }

  resolveDataServiceName = (
    dataService: string | null | undefined | { id: string; pref_label: any }
  ) => {
    if (!dataService) {
      return null
    }

    if (typeof dataService === 'string') {
      const normalizedIdentifier = dataService.trim()
      if (!normalizedIdentifier) {
        return null
      }

      return this.dataServiceLabelByIdentifier.get(normalizedIdentifier) || normalizedIdentifier
    }

    const translatedLabel = this.Locale.getValueTranslation(dataService.pref_label)
    if (translatedLabel) {
      return translatedLabel
    }

    const identifier = dataService?.id
    if (!identifier) {
      return null
    }

    const normalizedIdentifier = identifier.trim()
    return this.dataServiceLabelByIdentifier.get(normalizedIdentifier) || normalizedIdentifier
  }

  @computed get dataServices() {
    if (!this.dataset || !this.hasRemoteResources) {
      return null
    }

    const services = this.dataset.remote_resources.reduce((serviceSet, resource) => {
      const dataService = this.resolveDataServiceName(resource?.data_service)

      if (dataService) {
        serviceSet.add(dataService)
      }

      return serviceSet
    }, new Set<string>())

    const dataServices = [...services].sort((a, b) => a.localeCompare(b))

    return dataServices.length ? dataServices : null
  }

  @computed get hasData() {
    if (
      (!this.hasFiles && !this.hasRemoteResources) ||
      this.isRemoved ||
      this.isDeprecated ||
      this.isPas
    ) {
      return false
    }
    if (this.hasFiles) {
      return this.Access.restrictions.allowDataIda
    }
    if (this.hasRemoteResources) {
      return this.Access.restrictions.allowDataRemote
    }
    return false
  }

  @computed get hasProvenances() {
    return this.provenance?.some(
      event =>
        event.title ||
        event.description ||
        event.lifecycle_event ||
        event.preservation_event?.url === PRESERVATION_EVENT_CREATED
    )
  }

  @computed get embargoDate() {
    if (this.accessRights?.access_type?.url === ACCESS_TYPE_URL.EMBARGO) {
      return this.accessRights?.available
    }

    return undefined
  }

  @computed get isEmbargoExpired() {
    if (!this.embargoDate) {
      return undefined
    }

    if (new Date(this.embargoDate) < new Date()) {
      return true
    }

    return false
  }

  @computed get hasServiceGeneratedEvents() {
    return Boolean(
      this.pasProvenances.length > 0 ||
      this.deletedVersions.length > 0 ||
      this.isDeprecated ||
      this.isEmbargoExpired
    )
  }

  @computed get hasUserEnteredEvents() {
    return Boolean(this.userEnteredProvenances.length > 0)
  }

  @computed get hasEvents() {
    return Boolean(this.hasServiceGeneratedEvents || this.hasUserEnteredEvents)
  }

  @computed get hasEventsAndIdentifiers() {
    return Boolean(
      this.hasVersion ||
      this.hasProvenances ||
      this.isDeprecated ||
      this.otherIdentifiers?.length ||
      this.datasetRelations?.length ||
      this.preservation?.useCopy?.persistent_identifier ||
      this.isEmbargoExpired
    )
  }

  @computed get hasMapData() {
    return Boolean(this.datasetMetadata?.spatial?.length)
  }

  @observable accessor downloadAvailable: boolean | null = null

  @observable accessor fetchingIsDownloadAvailable: boolean = false

  @actionBound
  async fetchIsDownloadAvailable() {
    if (!this.identifier) {
      return
    }

    this.fetchingIsDownloadAvailable = true
    try {
      await this.client.get(this.Env.metaxUrls.downloadDatasetAvailable(this.identifier))
      runInAction(() => {
        this.downloadAvailable = true
      })
    } catch {
      runInAction(() => {
        this.downloadAvailable = false
      })
    }
  }

  /**
   * Check if download service has a share available for the dataset.
   */
  @computed get isDatasetDownloadAvailable() {
    if (!this.Env.Flags.flagEnabled('DOWNLOAD_SERVICE_V3')) {
      return true // assume true for old download service
    }

    if (!this.fetchingIsDownloadAvailable) {
      this.fetchIsDownloadAvailable()
    }
    return this.downloadAvailable
  }

  @computed get isDownloadAllowed() {
    return !!this.dataset?.allowed_actions?.download
  }

  @computed get isFileMetadataAllowed() {
    return !!this.dataset?.allowed_actions?.file_metadata
  }

  @computed get datasetVersions() {
    // remove drafts (and datasets with unpublished changes, when previewing the changes-draft) for now
    return (
      this.dataset?.dataset_versions?.filter(
        version =>
          (version.state === 'published' && version.next_draft !== this.identifier) ||
          version.id === this.identifier
      ) || []
    )
  }

  @computed get hasVersion() {
    return this.datasetVersions?.some(version => version.id !== this.identifier)
  }

  @computed get hasExistingVersion() {
    return this.datasetVersions?.some(version => !version.removed && version.id !== this.identifier)
  }

  @computed get hasRemovedVersion() {
    return this.datasetVersions?.some(version => version.removed && version.id !== this.identifier)
  }

  @computed get deletedVersions() {
    if (!this.datasetVersions) return []
    return this.datasetVersions
      .map(single => ({
        removed: Boolean(single.removed),
        dateRemoved: single.removed ? /[^T]*/.exec(single.removed.toString()) : '',
        label: single.version,
        identifier: single.id,
        url: `/dataset/${single.id}`,
      }))
      .filter(v => v.removed)
  }

  @computed get datasetRelations() {
    return this.dataset?.relation || []
  }

  @computed get metaxRelations() {
    if ((!this.datasetRelations.length && !this.otherIdentifiers) || !this.dataset) {
      return null
    }

    const otherIdentifiers = this.dataset.other_identifiers.reduce((idList, identifier) => {
      if (identifier.metax_ids) {
        for (const metaxId of identifier.metax_ids) {
          idList.push({
            identifier: identifier.notation,
            metax_identifier: metaxId,
          })
        }
      }
      return idList
    }, [] as Relation[])

    const relations = this.dataset.relation.reduce((relationList, relation) => {
      if (relation.metax_ids) {
        for (const metaxId of relation.metax_ids) {
          relationList.push({
            type: relation.relation_type,
            identifier: relation.entity.entity_identifier,
            metax_identifier: metaxId,
          })
        }
      }
      return relationList
    }, [] as TypedRelation[])

    return { otherIdentifiers, relations }
  }

  @computed get currentVersionDate() {
    if (!this.dataset?.created) {
      return undefined
    }
    return new Date(this.dataset?.created)
  }

  @computed get latestExistingVersionDate() {
    const existingVersions = (this.datasetVersions || []).filter(
      version => !version.removed && !version.deprecated
    )
    return new Date(Math.max(...existingVersions.map(version => Date.parse(version.created))))
  }

  @computed get latestExistingVersionId() {
    if (!this.hasExistingVersion) return null
    const latestVersion = Object.values(this.datasetVersions).find(
      val => new Date(val.created).getTime() === this.latestExistingVersionDate.getTime()
    )
    return latestVersion?.id
  }

  @computed get latestExistingVersionInfotext() {
    if (!this.hasExistingVersion) return null

    if (this.latestExistingVersionDate.getTime() > this.currentVersionDate?.getTime()!) {
      return {
        urlText: 'tombstone.urlToNew',
        linkToOtherVersion: 'tombstone.linkTextToNew',
      }
    }

    if (this.latestExistingVersionDate.getTime() < this.currentVersionDate?.getTime()!) {
      return {
        urlText: 'tombstone.urlToOld',
        linkToOtherVersion: 'tombstone.linkTextToOld',
      }
    }

    return null
  }

  @computed get draftInfotext() {
    return this.draftOf ? 'dataset.draftInfo.changes' : 'dataset.draftInfo.draft'
  }

  @computed get downloadAllInfotext() {
    return this.isDraft ? 'dataset.dl.downloadDisabledForDraft' : 'dataset.dl.downloadAll'
  }

  @computed get tombstoneInfotext() {
    if (this.isRemoved) {
      return 'tombstone.removedInfo'
    }

    if (this.isDeprecated) {
      return 'tombstone.deprecatedInfo'
    }

    return null
  }

  @computed get pidLink() {
    if (this.dataset?.persistent_identifier) {
      return idnToLink(this.dataset?.persistent_identifier)
    }

    return null
  }

  @computed get doiLink() {
    if (this.dataset?.persistent_identifier?.startsWith('doi:')) {
      return idnToLink(this.dataset?.persistent_identifier)
    }

    return null
  }

  @computed get metadataLink() {
    if (this.identifier) {
      return this.Env.metaxUrls.dataset(this.identifier)
    }

    return null
  }

  @action setShowCitationModal = (value: boolean) => {
    this.showCitationModal = value
  }

  @action setInInfo = (resource: any) => {
    this.inInfo = resource
  }

  @actionBound set(field: string, data: any) {
    if (field === 'emails') {
      this.emailInfo = data
      return
    }
    ;(this as any)[field] = data
  }

  @action shapeSpatial(spatial: Spatial[] | undefined) {
    if (!spatial) return null

    return spatial.map(location => {
      let referenceWKT
      if (location.reference?.as_wkt && location.reference?.as_wkt !== '') {
        referenceWKT = [location.reference.as_wkt]
      }
      const wktCount = location.custom_wkt?.length || 0
      if (wktCount > 0) {
        return {
          ...location,
          wkt: location.custom_wkt,
        }
      }
      return {
        ...location,
        wkt: referenceWKT,
      }
    })
  }
}

export default EtsinDataset
