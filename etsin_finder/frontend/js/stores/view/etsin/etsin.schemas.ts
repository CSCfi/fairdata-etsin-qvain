import { localizedStringSchema, strict } from '@/types/schemas'
import * as yup from 'yup'

const datetimeString = strict.string().datetime({ allowOffset: true })

export const referenceDataSchema = strict.object({
  url: strict.string().url(),
  in_scheme: strict.string().url().optional(),
  pref_label: localizedStringSchema,
  deprecated: datetimeString.optional(),
})

export const referenceLocationSchema = referenceDataSchema.shape({
  as_wkt: strict.string().optional(),
})

export const fileSetSchema = strict.object({
  storage_service: strict.string(),
  csc_project: strict.string(),
  total_files_count: strict.number(),
  total_files_size: strict.number(),
  file_types: strict.object().optional(),
})

export const remoteResourceSchema = strict.object({
  title: localizedStringSchema.optional(),
  description: localizedStringSchema.optional(),
  use_category: referenceDataSchema,
  access_url: strict.string().max(2048).optional(),
  download_url: strict.string().max(2048).optional(),
  checksum: strict.string().optional(),
  file_type: referenceDataSchema.optional(),
  mediatype: strict.string().optional(),
  byte_size: strict.number().min(0).optional(),
  data_service: strict.string().optional(),
})

export const spatialSchema = strict.object({
  full_address: strict.string().max(512).optional(),
  geographic_name: strict.string().max(512).optional(),
  altitude_in_meters: strict.number().optional(),
  reference: referenceLocationSchema.optional(),
  custom_wkt: strict.array().of(strict.string()).default([]),
  geolocations: strict
    .object({
      type: strict.string().oneOf(['FeatureCollection']),
      features: strict.mixed(),
    })
    .optional(),
})

export const temporalSchema = strict.object({
  start_date: strict.string().optional(),
  end_date: strict.string().optional(),
  temporal_coverage: strict.string().optional(),
})

export const personSchema = strict.object({
  name: strict.string().max(512),
  email: strict.string().email().optional(),
  external_identifier: strict.string().max(512).optional(),
  homepage: strict.object().optional(),
})

export const organizationSchema = strict.object({
  pref_label: localizedStringSchema,
  url: strict.string().url().optional(),
  in_scheme: strict.string().url().optional(),
  external_identifier: strict.string().max(512).optional(),
  parent: yup.lazy((_value: any): yup.Schema => organizationSchema).optional(),
  homepage: strict.object().optional(),
  email: strict.string().email().optional(),
})

const RoleChoices = ['creator', 'contributor', 'publisher', 'curator', 'rights_holder'] as const
export type Role = (typeof RoleChoices)[number]

export const datasetActorSchema = strict.object({
  roles: strict.array().of(strict.string<Role>().oneOf(RoleChoices)).default([]),
  person: personSchema.optional(),
  organization: organizationSchema,
})

export const entitySchema = strict.object({
  title: localizedStringSchema.optional(),
  description: localizedStringSchema.optional(),
  entity_identifier: strict.string().max(512).optional(),
  type: referenceDataSchema,
})

export const provenanceVariableSchema = strict.object({
  pref_label: localizedStringSchema.optional(),
  description: localizedStringSchema.optional(),
  concept: strict.object().optional(),
  universe: strict.object().optional(),
  representation: strict.string().url().optional(),
})

export const provenanceSchema = strict.object({
  title: localizedStringSchema.optional(),
  description: localizedStringSchema.optional(),
  spatial: spatialSchema.optional(),
  temporal: temporalSchema.optional(),
  lifecycle_event: referenceDataSchema.optional(),
  preservation_event: referenceDataSchema.optional(),
  event_outcome: referenceDataSchema.optional(),
  outcome_description: localizedStringSchema.optional(),
  is_associated_with: strict.array().of(datasetActorSchema).default([]),
  used_entity: strict.array().of(entitySchema).default([]),
  variables: strict.array().of(provenanceVariableSchema).default([]),
})

export const datasetLicenseSchema = referenceDataSchema.shape({
  custom_url: strict.string().url().optional(),
  title: localizedStringSchema.optional(),
  description: localizedStringSchema.optional(),
})

export const accessRightsSchema = strict.object({
  description: localizedStringSchema.optional(),
  license: strict.array().of(datasetLicenseSchema).default([]),
  access_type: referenceDataSchema,
  restriction_grounds: strict.array().of(referenceDataSchema).default([]),
  available: strict.string().optional(),
  rems_approval_type: strict.string().oneOf(['automatic', 'manual']).optional(),
  data_access_application_instructions: localizedStringSchema.optional(),
  data_access_terms: localizedStringSchema.optional(),
  data_access_reviewer_instructions: localizedStringSchema.optional(),
  show_file_metadata: strict.boolean().optional(),
})

export const dataCatalogSchema = strict.object({
  id: strict.string(),
  description: localizedStringSchema.optional(),
  publisher: strict
    .object({
      name: localizedStringSchema,
      homepage: strict.array().of(
        strict
          .object({
            url: strict.string().url(),
            title: localizedStringSchema,
          })
          .default([])
      ),
    })
    .optional(),
  logo: strict.string().optional(),
  language: strict.array().of(yup.object()).default([]),
  title: localizedStringSchema,
  dataset_versioning_enabled: strict.boolean().default(false),
  is_external: strict.boolean().default(false),
  harvested: strict.string().optional(),
  dataset_groups_create: strict.array().of(strict.string()).default([]),
  dataset_groups_update: strict.array().of(strict.string()).default([]),
  dataset_groups_admin: strict.array().of(strict.string()).default([]),
  dataset_organization_admin_update: strict.boolean().default(false),
  allow_download: strict.boolean().default(false),
  allow_remote_resources: strict.boolean().default(false),
  storage_services: strict.array().of(strict.string()).default([]),
  publishing_channels: strict.array().of(strict.string()).default([]),
  allowed_pid_types: strict.array().of(strict.string()).default([]),
  rems_enabled: strict.boolean().default(false),
  data_services: strict
    .array()
    .of(
      strict.object({
        id: strict.string(),
        pref_label: yup.object(),
      })
    )
    .default([]),
})

export const linkedDatasetSchema = strict.object({
  id: strict.string(),
  persistent_identifier: strict.string().optional(),
  created: datetimeString,
  modified: datetimeString.optional(),
  title: localizedStringSchema,
  cumulative_state: strict.number<0 | 1 | 2>().oneOf([0, 1, 2]).optional(),
})

export const datasetVersionSchema = strict.object({
  id: strict.string(),
  persistent_identifier: strict.string().optional(),
  created: datetimeString,
  modified: datetimeString.optional(),
  removed: datetimeString.optional(),
  deprecated: datetimeString.optional(),
  title: localizedStringSchema,
  version: strict.number(),
  state: strict.string(),
  next_draft: strict.string().optional(),
})

export const relationSchema = strict.object({
  entity: entitySchema,
  relation_type: referenceDataSchema,
  metax_ids: strict.array().of(strict.string()).default([]),
})

export const funderSchema = yup
  .object({
    organization: organizationSchema,
    funder_type: strict.object().optional(),
  })
  .optional()

export const fundingModelSchema = yup
  .object({
    funder: funderSchema,
    funding_identifier: strict.string().max(255).optional(),
  })
  .optional()

export const projectSchema = strict.object({
  title: localizedStringSchema.optional(),
  project_identifier: strict.string().max(512).optional(),
  participating_organizations: strict.array().of(organizationSchema).default([]),
  funding: strict.array().of(fundingModelSchema).default([]),
})

export const preservationDatasetSchema = strict.object({
  id: strict.string().optional(),
  persistent_identifier: strict.string().max(255).optional(),
  preservation_state: strict.number().optional(),
  preservation_state_modified: datetimeString.optional(),
  removed: datetimeString.optional(),
})

export const preservationSchema = strict.object({
  contract: strict.string().optional(),
  preservation_identifier: strict.string().max(256).optional(),
  state: strict.number(),
  state_modified: datetimeString.optional(),
  description: localizedStringSchema.optional(),
  reason_description: strict.string().optional(),
  dataset_version: preservationDatasetSchema.optional(),
  dataset_origin_version: preservationDatasetSchema.optional(),
  pas_package_created: strict.boolean().default(false),
  pas_process_running: strict.boolean().default(false),
})

export const allowedActionsSchema = strict.object({
  download: strict.boolean().default(false),
  update: strict.boolean().default(false),
  file_metadata: strict.boolean().default(false),
  rems_status: strict.string().optional(),
})

export const otherIdentifierSchema = strict.object({
  notation: strict.string(),
  identifier_type: referenceDataSchema.optional(),
  metax_ids: strict.array().of(strict.string()).default([]),
})

export const datasetSchema = strict.object({
  id: strict.string(),
  title: localizedStringSchema,
  description: localizedStringSchema.optional(),
  bibliographic_citation: strict.string().optional(),
  cumulative_state: strict.number().oneOf([0, 1, 2]).optional(),
  data_catalog: dataCatalogSchema.optional(), // assumes ?expand_catalog=true
  generate_pid_on_publish: strict.string().oneOf(['URN', 'DOI']).optional(),
  issued: strict.string().optional(),
  keyword: strict.array().of(strict.string().max(255)).default([]),
  state: strict.string().oneOf(['published', 'draft']).optional(),
  persistent_identifier: strict.string().max(255).optional(),
  actors: strict.array().of(datasetActorSchema).default([]),
  language: strict.array().of(referenceDataSchema).default([]),
  field_of_science: strict.array().of(referenceDataSchema).default([]),
  infrastructure: strict.array().of(referenceDataSchema).default([]),
  theme: strict.array().of(referenceDataSchema).default([]),
  temporal: strict.array().of(temporalSchema).default([]),
  spatial: strict.array().of(spatialSchema).default([]),
  projects: strict.array().of(projectSchema).default([]),
  provenance: strict.array().of(provenanceSchema).default([]),
  relation: strict.array().of(relationSchema).default([]),
  remote_resources: strict.array().of(remoteResourceSchema).default([]),
  access_rights: accessRightsSchema.optional(),
  metadata_owner: yup
    .object({
      user: strict.string().optional(),
      organization: strict.string(),
      admin_organization: strict.string().optional(),
    })
    .optional(),
  fileset: fileSetSchema.optional(),
  other_identifiers: strict.array().of(otherIdentifierSchema).default([]),
  draft_of: linkedDatasetSchema.optional(),
  next_draft: linkedDatasetSchema.optional(),
  preservation: preservationSchema.optional(),
  dataset_versions: strict.array().of(datasetVersionSchema).default([]),
  removed: datetimeString.optional(),
  deprecated: datetimeString.optional(),
  created: datetimeString,
  modified: datetimeString.optional(),
  allowed_actions: allowedActionsSchema.optional(),
})

export type Spatial = yup.InferType<typeof spatialSchema>

export type ReferenceData = yup.InferType<typeof referenceDataSchema>

export type ReferenceDataUrl = {
  url: string
}

export type Preservation = yup.InferType<typeof preservationSchema>

export type PreservationDataset = yup.InferType<typeof preservationDatasetSchema>

export type DatasetType = yup.InferType<typeof datasetSchema>
