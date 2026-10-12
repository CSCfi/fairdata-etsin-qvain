import { observable, actionBound, computed } from 'mobx'

class Tabs<T> {
  constructor(options: Record<string, T> = {}, active: string) {
    this.setOptions(options) // tab id -> tab value
    this.active = active // id of current tab
  }

  // Options maps tab id to type T
  @observable accessor options: Record<string, T> = {}

  // active is the id of the current tab, e.g. 'own' or 'admin'
  @observable accessor active: string

  @actionBound setOptions(options: Record<string, any>) {
    this.options = options
  }

  @actionBound addOption(id: string, value: any) {
    this.options[id] = value
  }

  @actionBound setActive(val: string) {
    this.active = val
  }

  @computed get activeValue(): T | undefined {
    if (this.active == null) {
      return undefined
    }
    return this.options?.[this.active] // return value of active option
  }
}

export default Tabs
