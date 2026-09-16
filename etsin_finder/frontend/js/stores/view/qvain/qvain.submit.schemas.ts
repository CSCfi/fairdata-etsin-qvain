import * as yup from 'yup'

import { ACCESS_TYPE_URL } from '../../../utils/constants'
import { titleSchema } from './qvain.title'
import { descriptionSchema, descriptionDraftSchema } from './qvain.description'
import { keywordsArraySchema, keywordsDraftSchema } from './qvain.keyword'
import { fieldsOfScienceSchema } from './qvain.fieldOfScience'
import { otherIdentifiersArraySchema } from './qvain.otherIdentifier'
import { licenseArrayMetaxSchema } from './qvain.license'
import { accessTypeMetaxSchema } from './qvain.accessType'
import { restrictionGroundsMetaxSchema } from './qvain.restrictionGrounds'
import {
  accessRightsDescriptionDraftSchema,
  accessRightsDescriptionSchema,
} from './qvain.accessRightsDescription'
import { metaxActorsSchema, metaxActorSchema, getRequiredMetaxActorSchema } from './qvain.actors'
import {
  cumulativeStateSchema,
  dataCatalogIdSchema,
  dataCatalogDraftSchema,
} from './qvain.dataCatalog.schemas'
import { filesSchema, directoriesSchema } from './qvain.files.schemas'
import { embargoExpDateSchema } from './qvain.embargoExpDate'
import { actorsSchemaV3 } from './qvain.actors.v3'
import { dataAccessMultilanguageSchema } from './qvain.dataAccess'
import { dataAccessTypeSchema } from './qvain.approvalType'
import { omitKeys } from '@/utils/omitKeys'
import type Qvain from '.'
import type { StringTranslationKey } from '../locale'
import { generatePidOnPublishSchema } from './qvain.schemas'

const dataAccessSchemaPartial = {
  rems_approval_type: dataAccessTypeSchema, // requires Qvain store in the validation context
  data_access_application_instructions: dataAccessMultilanguageSchema,
  data_access_terms: dataAccessMultilanguageSchema,
  data_access_reviewer_instructions: dataAccessMultilanguageSchema,
}

const accessRightsDraftSchema = yup.object().shape({
  license: licenseArrayMetaxSchema,
  access_type: accessTypeMetaxSchema,
  restriction_grounds: yup.mixed().when('access_type.identifier', {
    is: (url: any) => url !== ACCESS_TYPE_URL.OPEN,
    then: () => restrictionGroundsMetaxSchema,
  }),
  available: embargoExpDateSchema,
  description: accessRightsDescriptionDraftSchema,
  ...dataAccessSchemaPartial,
})

const accessRightsSchema = yup
  .object()
  .shape({
    license: licenseArrayMetaxSchema,
    access_type: accessTypeMetaxSchema.required('qvain.validationMessages.accessType.required'),
    restriction_grounds: yup.mixed().when('access_type.identifier', {
      is: (url: any) => url !== ACCESS_TYPE_URL.OPEN,
      then: () => restrictionGroundsMetaxSchema,
    }),
    available: embargoExpDateSchema,
    description: accessRightsDescriptionSchema,
    ...dataAccessSchemaPartial,
  })
  .noUnknown()
  .required('qvain.validationMessages.accessType.required')

// Entire form validation for normal dataset
const qvainFormSchemaShape = {
  title: titleSchema,
  description: descriptionSchema,
  issued: yup.mixed().when('use_doi', {
    is: true,
    then: () =>
      yup.string().date().required('qvain.validationMessages.issuedDate.requiredIfUseDoi'),
    otherwise: () => yup.string().date().nullable(),
  }),
  access_rights: accessRightsSchema,
  field_of_science: fieldsOfScienceSchema,
  keyword: keywordsArraySchema,
  otheridentifiers: otherIdentifiersArraySchema,
  creator: metaxActorsSchema
    .min(1, 'qvain.validationMessages.actors.requiredActors.creator')
    .required('qvain.validationMessages.actors.requiredActors.creator'),
  publisher: getRequiredMetaxActorSchema(
    'qvain.validationMessages.actors.requiredActors.publisher'
  ),
  rights_holder: metaxActorsSchema,
  curator: metaxActorsSchema,
  contributor: metaxActorsSchema,
  data_catalog: dataCatalogIdSchema,
  cumulative_state: cumulativeStateSchema,
  files: filesSchema,
  directories: directoriesSchema,
  generate_pid_on_publish: generatePidOnPublishSchema,
}
const qvainFormSchema = yup.object().shape(qvainFormSchemaShape)

// V3 validation uses style for actors
const qvainFormSchemaShapeV3 = {
  ...omitKeys(qvainFormSchemaShape, ['creator', 'publisher', 'curator', 'contributor']),
  actors: actorsSchemaV3
    .test(
      'require-creator',
      'qvain.validationMessages.actors.requiredActors.creator',
      (value: any) => value.some((v: any) => v.roles.includes('creator'))
    )
    .test(
      'require-publisher',
      'qvain.validationMessages.actors.requiredActors.publisher',
      (value: any) => value.filter((v: any) => v.roles.includes('publisher')).length === 1
    ),
}
const qvainFormSchemaV3 = yup.object().shape(qvainFormSchemaShapeV3)

const qvainFormPasDraftSchema = qvainFormSchemaV3
  .test(
    'require-draft-saved',
    'qvain.pasDrafts.draftRequiresSaving' satisfies StringTranslationKey,
    function (_value) {
      const Qvain: Qvain = this.options?.context?.Qvain
      if (Qvain.changed || !Qvain.original) {
        return false
      }
      return true
    }
  )
  .test(
    'already-approved-for-pas',
    'qvain.pasDrafts.alreadyReadyForPas' satisfies StringTranslationKey,
    function (_value) {
      const Qvain: Qvain = this.options?.context?.Qvain
      if (Qvain.original?.ready_for_pas?.approved) {
        return false
      }
      return true
    }
  )
  .test(
    'not-valid-for-pas',
    'qvain.pasDrafts.validationErrors' satisfies StringTranslationKey,
    function (_value) {
      const Qvain: Qvain = this.options?.context?.Qvain
      if (Qvain.changed || !Qvain.original) {
        return true // handled by 'require-draft-saved' test
      }
      if (!Qvain.isValidForPas) {
        return false
      }
      return true
    }
  )
  .test('file-errors', 'qvain.pasDrafts.fileErrors', function (_value) {
    const Qvain: Qvain = this.options?.context?.Qvain

    const filesWithErrors = Object.values(Qvain.Files.fileErrors).filter(arr => arr.length > 0)
    if (filesWithErrors.length > 0) {
      return false
    }
    return true
  })

// Entire form validation for draft
const qvainFormDraftSchema = yup.object().shape({
  title: titleSchema,
  description: descriptionDraftSchema,
  issued: yup.string().date().nullable(),
  field_of_science: fieldsOfScienceSchema,
  keyword: keywordsDraftSchema,
  other_identifiers: otherIdentifiersArraySchema,
  access_rights: accessRightsDraftSchema,
  creator: metaxActorsSchema,
  publisher: metaxActorSchema,
  rights_holder: metaxActorsSchema,
  curator: metaxActorsSchema,
  contributor: metaxActorsSchema,
  data_catalog: dataCatalogDraftSchema,
  cumulative_state: cumulativeStateSchema,
  files: filesSchema,
  directories: directoriesSchema,
  generate_pid_on_publish: generatePidOnPublishSchema,
})

export { qvainFormSchema, qvainFormDraftSchema, qvainFormSchemaV3, qvainFormPasDraftSchema }
