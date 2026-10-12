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
export const strict = {
  object: <TShape extends yup.ObjectShape>(spec?: TShape) => strictify(yup.object(spec)),
  string: <T extends string>() => strictify(yup.string<T>()), // requires non-empty string
  date: <T extends Date>() => strictify(yup.date<T>()),
  number: <T extends number>() => strictify(yup.number<T>()),
  boolean: <T extends boolean>() => strictify(yup.bool<T>()),
  array: () => strictify(yup.array()),
  mixed: () => strictify(yup.mixed()),
} as const

export const localizedStringSchema = yup
  .object<Record<string, string>>()
  .default(undefined)
  .omitNullish()
