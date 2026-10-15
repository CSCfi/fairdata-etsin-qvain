import * as yup from 'yup'

// Helper that adds the following changes to yup schema:
// - default value is `undefined`
// - `null` is converted to `undefined`
// - `undefined` is not allowed unless `.optional()` is used
function strictify<T extends yup.Schema>(schema: T): ReturnType<T['required']> {
  return schema.default(undefined).omitNullish().required()
}

// Yup schema functions with strictifided defaults. String, date, number and boolean schemas allow
// specifying further type restrictions, e.g. strict.number<0 | 1 | 2>().oneOf([0, 1, 2])
function strictString(): yup.StringSchema<string>
function strictString<T extends string>(): yup.StringSchema<T>
function strictString() {
  return strictify(yup.string())
}

function strictDate(): yup.DateSchema<Date>
function strictDate<T extends Date>(): yup.DateSchema<T>
function strictDate() {
  return strictify(yup.date())
}

function strictNumber(): yup.NumberSchema<number>
function strictNumber<T extends number>(): yup.NumberSchema<T>
function strictNumber() {
  return strictify(yup.number())
}

function strictBoolean(): yup.BooleanSchema<boolean>
function strictBoolean<T extends boolean>(): yup.BooleanSchema<T>
function strictBoolean() {
  return strictify(yup.boolean())
}

// Export schema helpers under 'strict' object
export const strict = {
  object: <TShape extends yup.ObjectShape>(spec?: TShape) => strictify(yup.object(spec)),
  string: strictString,
  date: strictDate,
  number: strictNumber,
  boolean: strictBoolean,
  array: () => strictify(yup.array()),
  mixed: () => strictify(yup.mixed()),
} as const

export const localizedStringSchema = yup
  .object<Record<string, string>>()
  .default(undefined)
  .omitNullish()
