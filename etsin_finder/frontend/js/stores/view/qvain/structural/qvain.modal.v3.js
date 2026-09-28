import { observable, actionBound } from 'mobx'
import { CommonController } from './qvain.controllers'

class ModalController extends CommonController {
  constructor(args) {
    super(args)
    this.mandatoryArgs = ['listId', 'controller']
    this.attachMandatoryArgs(args)
  }

  @observable accessor listId

  @observable accessor hasChanged = false

  @actionBound set(args) {
    this.controller.set(args)
  }

  @actionBound reset() {
    this.controller.reset()
  }

  @actionBound setHasChanged(value = true) {
    this.hasChanged = value
  }
}

class Modals {
  constructor() {
  }

  @observable accessor modals = []

  @actionBound open(args) {
    if (!args.listId || !args.data || !args.save) {
      console.error(`Cannot open modal, arguments missing.
        Required args: listId, data, save,
        got: ${Object.entries(args)
          .filter(entries => entries[1])
          .map(entries => entries[0])}`)
      return
    }

    const foundIndex = this.modals.findIndex(modal => modal.listId === args.listId)
    const modal = args.data
    modal.isNew = args.isNew
    modal.save = args.save
    modal.controller = new ModalController({
      instance: modal,
      controller: modal.controller,
      listId: args.listId,
    })

    if (foundIndex < 0) {
      this.modals.push(modal)
    } else {
      this.modals[foundIndex] = modal
    }
  }

  @actionBound save(listId) {
    this.validate(listId)
    if (this.hasValidationErrors(listId)) return

    const modal = this.close(listId)
    modal.controller = modal.controller.controller
    modal.save(modal)
  }

  @actionBound close(listId) {
    const index = this.getIndex(listId)
    return this.modals.splice(index, 1)[0]
  }

  @actionBound validate(listId) {
    const modal = this.modals[this.getIndex(listId)]
    modal.controller.validate()
    this.modals[this.getIndex()] = modal
  }

  getIndex = listId => this.modals.findIndex(modal => modal.controller.listId === listId)

  hasValidationErrors = listId => {
    const modal = this.modals[this.getIndex(listId)]
    return Boolean(Object.values(modal.validationError).filter(i => i).length)
  }
}

export default Modals
