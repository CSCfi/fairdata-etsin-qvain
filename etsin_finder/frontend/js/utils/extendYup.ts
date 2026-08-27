/* eslint-disable no-invalid-this */
import { parseISO as parseDateISO, parse as parseDate } from 'date-fns'
import * as yup from 'yup'

function validateDate(this: yup.StringSchema, { allowTime = false }: { allowTime?: boolean } = {}) {
  return this.test(
    'is a date string',
    'qvain.validationMessages.types.string.date',
    function (value) {
      if (!value) {
        return true
      }

      let parsed = parseDate(value, 'yyyy-MM-dd', new Date())
      if (allowTime) {
        parsed = parseDateISO(value)
      }

      if (parsed && !Number.isNaN(parsed.getTime())) {
        return true
      }

      return false
    }
  )
}

// regex for invalidating e.g. hexadecimal strings
const numberRegex = /^[\d.]+$/

function validateStringNumber(this: yup.Schema) {
  return this.test(
    'is a number string',
    'qvain.validationMessages.types.string.number',
    function (value) {
      if (value == null || value === '') {
        return true
      }
      const parsed = Number(value)
      if (typeof parsed !== 'number' || Number.isNaN(parsed) || !numberRegex.test(value)) {
        return false
      }
      return true
    }
  )
}

function validateHasTranslation(this: yup.Schema, message: string) {
  if (!message) {
    throw new Error('validateHasTranslation requires an error message')
  }

  return this.test('has translation', message, function (value: any) {
    // if object exists, require it to have at least one translation property
    if (!value) {
      return true
    }
    if (value.en || value.fi) {
      return true
    }
    return false
  })
}

declare module 'yup' {
  interface Schema {
    requireTranslation(): this
    omitNullish(): this
  }

  interface StringSchema {
    date(): this
    number(): this
  }
}

yup.addMethod(yup.string, 'date', validateDate)
yup.addMethod(yup.string, 'number', validateStringNumber)
yup.addMethod(yup.object, 'requireTranslation', validateHasTranslation)
yup.addMethod(yup.Schema, 'omitNullish', function () {
  return this.transform(value => (value === null ? undefined : value))
})
