import { computed, observable, actionBound } from 'mobx'

class Modal {
  constructor() {
  }

  @observable accessor data

  @computed get isOpen() {
    return !!this.data
  }

  @actionBound open(data) {
    this.data = data
  }

  @actionBound close() {
    this.data = null
  }
}

export default Modal
