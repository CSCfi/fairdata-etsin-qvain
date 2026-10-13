import { localizedStringSchema, strict } from '@/types/schemas'
import * as yup from 'yup'

export const remsApplicationCountsSchema = strict.object({
  approved: strict.number().default(0),
  submitted: strict.number().default(0),
})

export type ApplicationCounts = yup.InferType<typeof remsApplicationCountsSchema>

const StateChoices = ['draft', 'published'] as const
export type State = (typeof StateChoices)[number]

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

export type DataCatalog = yup.InferType<typeof dataCatalogSchema>

// PID generation for drafts
export const generatePidOnPublishSchema = yup.string().oneOf(['URN', 'DOI']).optional()

export type GeneratePidOnPublish = 'URN' | 'DOI'

export const originalDatasetSchema = strict.object({
  state: strict.string<State>().oneOf(StateChoices),
  research_dataset: strict.object<Record<string, any>>(),
  allowed_actions: strict
    .object({
      download: strict.boolean().optional(),
      update: strict.boolean(),
    })
    .optional(),
  generate_pid_on_publish: generatePidOnPublishSchema,
  preservation_pas_process_running: strict.boolean().default(false),
  preservation_pas_package_created: strict.boolean().optional(),
})

// Allow any values for properties not defined in the schema
export type OriginalDataset = yup.InferType<typeof originalDatasetSchema> & Record<string, any>

export const datasetVersionSchema = strict.object({
  id: strict.string(),
  title: localizedStringSchema,
  metadata_provider_user: strict.string(),
  metadata_owner_admin_org: strict
    .string()
    // convert empty string to undefined so it passes validation
    .transform(v => (v === '' ? undefined : v))
    .optional(),
  sources: strict.array().of(strict.string()),
  user_roles: strict.array().of(strict.string()).optional(),
  date_removed: strict.date().optional(),
  preservation_pas_process_running: strict.boolean().default(false),
})

export const datasetVersionsSchema = strict.array().of(datasetVersionSchema)

// Allow any values for properties not defined in the schema
export type DatasetVersion = yup.InferType<typeof datasetVersionSchema> & Record<string, any>

export type DatasetListDataset = DatasetVersion & {
  dataset_version_set: DatasetVersion[]
}
