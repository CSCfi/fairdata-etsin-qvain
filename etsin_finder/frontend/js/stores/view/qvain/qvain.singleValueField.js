import { actionBound, observable, computed } from 'mobx'

class SingleValueField {
  constructor(Parent, Schema = undefined, defaultValue = undefined) {
    this.Parent = Parent
    this.defaultValue = defaultValue
    this.Schema = Schema
    this.reset()
  }

  @observable accessor value = this.defaultValue

  @observable accessor validationError = null

  @actionBound set(newValue) {
    this.value = newValue
    this.Parent.setChanged(true)
  }

  @actionBound reset() {
    this.value = this.defaultValue
    this.validationError = undefined
  }

  @actionBound setValidationError(error) {
    this.validationError = error
  }

  @actionBound
  validate() {
    if (!this.Schema) return
    this.Schema.validate(this.value, { strict: true })
      .then(() => {
        this.setValidationError(null)
      })
      .catch(err => {
        this.setValidationError(err.errors)
      })
  }

  toBackend = () => this.value

  @computed
  get readonly() {
    return this.Parent.readonly
  }
}

export default SingleValueField
