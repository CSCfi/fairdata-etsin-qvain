import { actionBound, computed, observable } from 'mobx'
import moment from 'moment'
import type Locale from '../locale'
import type { DatasetVersion } from './qvain.schemas'

const stateToNumber = (dataset: DatasetVersion) => {
  if (dataset.next_draft) {
    return 1
  }
  if (dataset.state === 'published') {
    return 2
  }
  return 0
}

export type SortType = 'title' | 'status' | 'owner' | 'dateCreated'

export type SortOption = {
  value: SortType
}

export type SortFunction = (a: DatasetVersion, b: DatasetVersion) => number

class Sort {
  Locale: Locale

  constructor(Locale: Locale) {
    this.Locale = Locale
    this.reset()
  }

  @actionBound reset() {
    this.type = 'dateCreated'
    this.reverse = false
  }

  @observable accessor type: SortType = 'dateCreated'

  @observable accessor reverse = false

  @actionBound toggleReverse() {
    this.reverse = !this.reverse
  }

  options = [{ value: 'title' }, { value: 'status' }, { value: 'owner' }, { value: 'dateCreated' }]

  @computed get currentOption() {
    return this.options.find(opt => opt.value === this.type)
  }

  @actionBound setOption(option: SortOption) {
    if (this.type !== option.value) {
      this.type = option.value
      this.reverse = false
    }
  }

  getTitle(dataset: DatasetVersion) {
    const ds = dataset.next_draft || dataset
    return this.Locale.getValueTranslation(ds?.research_dataset?.title) || ''
  }

  sortFuncs: Record<string, SortFunction> = {
    dateCreated: (a, b) => moment(b.date_created).valueOf() - moment(a.date_created).valueOf(), // newest first
    owner: (a, b) => {
      const isOwnA = a.sources?.includes('creator') ? 1 : 0
      const isOwnB = b.sources?.includes('creator') ? 1 : 0
      return isOwnB - isOwnA // own datasets first
    },
    title: (a, b) =>
      this.getTitle(a).localeCompare(this.getTitle(b), undefined, {
        numeric: true,
        sensitivity: 'base',
      }),
    status: (a, b) => stateToNumber(b) - stateToNumber(a),
  }

  sorted(originalGroups: DatasetVersion[][]) {
    const groups = [...originalGroups]
    const func = this.sortFuncs[this.type]
    groups.sort((a, b) => this.sortFuncs.title(a[0], b[0]))
    groups.sort((a, b) => func(a[0], b[0]))
    if (this.reverse) {
      groups.reverse()
    }
    return groups
  }
}

export default Sort
