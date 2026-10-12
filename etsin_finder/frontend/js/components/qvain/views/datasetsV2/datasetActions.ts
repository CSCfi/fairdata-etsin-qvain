import { faEdit, faEye, faUserPlus, type IconDefinition } from '@fortawesome/free-solid-svg-icons'
import { DATA_CATALOG_IDENTIFIER } from '../../../../utils/constants'
import type { Stores } from '@/stores'
import type { DatasetVersion } from '@/stores/view/qvain/qvain.schemas'
import type { StringTranslationKey } from '@/stores/view/locale'

export type DatasetAction = {
  text: StringTranslationKey
  shortText?: StringTranslationKey
  danger?: boolean
  icon?: IconDefinition
  onlyIcon?: boolean
  more?: boolean
  moreIfNarrow?: boolean
  handler: () => void
}

export const getEnterEditAction = (Stores: Stores, dataset: DatasetVersion): DatasetAction => {
  const {
    Env: { getQvainUrl, history },
    Matomo,
  } = Stores

  return {
    text: dataset.next_draft ? 'qvain.datasets.actions.editDraft' : 'qvain.datasets.actions.edit',
    shortText: dataset.next_draft
      ? 'qvain.datasets.shortActions.editDraft'
      : 'qvain.datasets.actions.edit',
    danger: false,
    icon: faEdit,
    onlyIcon: false,
    handler: () => {
      if (dataset.next_draft) {
        Matomo.recordEvent(`EDIT / ${dataset.next_draft.identifier}`)
        history.navigate(getQvainUrl(`/dataset/${dataset.next_draft.identifier}`))
        return
      }

      Matomo.recordEvent(`EDIT / ${dataset.identifier}`)
      history.navigate(getQvainUrl(`/dataset/${dataset.identifier}`))
    },
  }
}

export const getGoToEtsinAction = (Stores: Stores, dataset: DatasetVersion): DatasetAction => {
  const {
    Matomo,
    Env: { getEtsinUrl },
  } = Stores
  let identifier = dataset.identifier
  let goToEtsinKey : 'goToEtsin' | 'goToEtsinDraft' = 'goToEtsin'
  let query = ''
  if (dataset.next_draft) {
    identifier = dataset.next_draft.identifier
    goToEtsinKey = 'goToEtsinDraft'
    query = '?preview=1'
  } else if (dataset.state === 'draft') {
    goToEtsinKey = 'goToEtsinDraft'
    query = '?preview=1'
  }

  return {
    text: `qvain.datasets.actions.${goToEtsinKey}`,
    shortText: `qvain.datasets.shortActions.${goToEtsinKey}`,
    danger: false,
    icon: faEye,
    onlyIcon: false,
    moreIfNarrow: true,
    handler: () => {
      Matomo.recordEvent(`PREVIEW / ${identifier}`)
      window.open(getEtsinUrl(`/dataset/${identifier}${query}`), '_blank')
    },
  }
}

export const getShareAction = (Stores: Stores, dataset: DatasetVersion): DatasetAction => {
  const { Matomo } = Stores
  const identifier = dataset.identifier
  const {
    share: { modal },
  } = Stores.QvainDatasets

  return {
    text: `qvain.datasets.actions.share`,
    shortText: `qvain.datasets.shortActions.share`,
    danger: false,
    icon: faUserPlus,
    onlyIcon: false,
    moreIfNarrow: true,
    handler: () => {
      modal.open({ dataset })
      Matomo.recordEvent(`SHARE / ${identifier}`)
    },
  }
}

export const getCreateNewVersionAction = (
  Stores: Stores,
  dataset: DatasetVersion
): DatasetAction => {
  const {
    Env: { getQvainUrl, history },
    Matomo: { recordEvent },
  } = Stores
  const { identifier } = dataset

  return {
    text: 'qvain.datasets.actions.createNewVersion',
    danger: false,
    more: true,
    handler: async () => {
      recordEvent(`NEW_VERSION / ${identifier}`)
      history.navigate(getQvainUrl(`/dataset/${dataset.identifier}?new_version=true`))
    },
  }
}

export const getUseAsTemplateAction = (Stores: Stores, dataset: DatasetVersion): DatasetAction => {
  const {
    Env: { getQvainUrl, history },
    Matomo: { recordEvent },
  } = Stores

  return {
    text: 'qvain.datasets.actions.useAsTemplate',
    danger: false,
    more: true,
    handler: async () => {
      recordEvent(`TEMPLATE / ${dataset.identifier}`)

      const identifier = dataset.next_draft?.identifier || dataset.identifier
      history.navigate(getQvainUrl(`/dataset?template=${identifier}`))
    },
  }
}

export const getRemoveAction = (
  Stores: Stores,
  dataset: DatasetVersion,
  onlyChanges: boolean
): DatasetAction => {
  const { Matomo } = Stores
  const { identifier } = dataset
  const { removeModal, removeDataset, removeDatasetChanges } = Stores.QvainDatasets

  return {
    text: onlyChanges ? 'qvain.datasets.actions.revert' : 'qvain.datasets.actions.delete',
    danger: true,
    more: true,
    handler: () =>
      removeModal.open({
        dataset,
        onlyChanges,
        postRemoveCallback: () => {
          // update dataset list after dataset removal
          if (onlyChanges) {
            removeDatasetChanges(dataset)
            Matomo.recordEvent(`REVERT / ${identifier}`)
          } else {
            removeDataset(dataset)
            Matomo.recordEvent(`DELETE / ${identifier}`)
          }
        },
      }),
  }
}

const canCreateNewVersion = (dataset: DatasetVersion, group: DatasetVersion[]) => {
  const isLatestNonRemoved = dataset === group[0]

  return (
    isLatestNonRemoved &&
    !dataset.next_draft &&
    dataset.data_catalog?.identifier === DATA_CATALOG_IDENTIFIER.IDA &&
    dataset.state === 'published'
  )
}

const canDelete = (dataset: DatasetVersion) => {
  return !dataset.preservation_pas_process_running
}

const hasUnpublishedChanges = (dataset: DatasetVersion) => !!dataset.next_draft

export const getDatasetActions = (
  Stores: Stores,
  dataset: DatasetVersion,
  group: DatasetVersion[]
) => {
  const actions = [
    getEnterEditAction(Stores, dataset),
    getGoToEtsinAction(Stores, dataset),
    getShareAction(Stores, dataset),
    getUseAsTemplateAction(Stores, dataset),
  ]
  if (canCreateNewVersion(dataset, group)) {
    actions.push(getCreateNewVersionAction(Stores, dataset))
  }
  if (hasUnpublishedChanges(dataset)) {
    actions.push(getRemoveAction(Stores, dataset, true))
  }
  if (canDelete(dataset)) {
    actions.push(getRemoveAction(Stores, dataset, false))
  }

  return actions
}

export const groupActions = (actions: DatasetAction[], maxButtons: number) => {
  if (actions.length <= maxButtons) {
    // no dropdown needed
    return { buttonActions: [...actions], dropdownActions: [] }
  }
  // "more" button counts as one button
  const buttonActions = actions.slice(0, maxButtons - 1)
  const dropdownActions = actions.slice(maxButtons - 1)
  return { buttonActions, dropdownActions }
}

export default getDatasetActions
