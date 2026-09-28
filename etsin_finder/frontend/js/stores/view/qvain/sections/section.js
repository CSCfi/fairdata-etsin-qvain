import { observable, actionBound, runInAction } from 'mobx'

class Section {
  constructor({ parent, translationsRoot = '', fields = {} }) {
    runInAction(() => {
      this.translationsRoot = translationsRoot
      this.translations = {
        title: `${this.translationsRoot}.title`,
        tooltip: `${this.translationsRoot}.tooltip`,
      }
      this.fields = fields
      this.parent = parent
    })
  }

  showAsterisk = false

  @observable accessor translations

  @observable accessor translationsRoot

  @observable accessor isExpanded = false

  @actionBound toggleExpanded = () => {
    this.isExpanded = !this.isExpanded
  }

  @actionBound setExpanded(v) {
    this.isExpanded = !!v
  }

  @actionBound getField(fieldName) {
    return this.fields[fieldName]
  }

  @actionBound expandIfPopulated() {
    return false
  }
}

export default Section

export class SectionWithList extends Section {
  constructor({ parent, translationsRoot, fields, listName }) {
    super({ parent, translationsRoot, fields })
    this.listName = listName
  }

  @actionBound getField(fieldName) {
    if (!fieldName) {
      return this[this.listName]
    }
    return this[this.listName].getField(fieldName)
  }
}
