import type { FeatureCollection } from 'geojson'

export type MultiLanguageString = { [lang: string]: string }

export interface ReferenceData {
  pref_label: MultiLanguageString
  url: string
}

export interface ReferenceLocation {
  pref_label: MultiLanguageString
  url: string
  as_wkt?: string
}

export interface SpatialObject {
  geolocations?: FeatureCollection
  reference: ReferenceLocation
  wkt?: string[]
}

declare global {
  export interface PromiseConstructor {
    delay(ms: number): Promise<void>
  }
}

/** Create a type from allowed values of a const.

  Example:
  Given
    `const CHARS = { A: 'a', B: 'b', C: 'c' } as const`
  the allowed values by
    `ValueOf<typeof CHARS>`
  are `'a' | 'b' | 'c'`
*/
export type ValueOf<T> = T[keyof T]
