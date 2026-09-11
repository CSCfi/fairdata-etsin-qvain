import { localizedStringSchema, strict } from '@/types/schemas'
import * as yup from 'yup'

export const remsApplicationCountsSchema = strict.object({
  approved: strict.number().default(0),
  submitted: strict.number().default(0),
})

export type ApplicationCounts = yup.InferType<typeof remsApplicationCountsSchema>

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
