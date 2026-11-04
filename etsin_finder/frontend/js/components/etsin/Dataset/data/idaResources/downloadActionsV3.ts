import { faDownload, faSpinner, type IconDefinition } from '@fortawesome/free-solid-svg-icons'

import { downloadPath, authorizePath } from './downloadV3'
import type Env from '@/stores/domain/env'
import type Packages from '@/stores/view/packages'
import type DatasetQuery from '@/stores/view/datasetquery'
import type { Restrictions } from '@/stores/view/access'
import type { DownloadInfo } from '@/stores/view/packages'
import type EtsinDataset from '@/stores/view/etsin/etsin.dataset'

export interface DownloadAction {
  buttonLabel: string
  moreAriaLabel: null | string
  color: null | string
  available: boolean
  func: null | (() => any)
  moreFunc: null | (() => any)
  icon: IconDefinition
  pending: boolean
  spin: boolean
  type: string
  disabled: boolean
  tooltip: null
}

// Download button information for file/package
const actionDefaults: DownloadAction = {
  buttonLabel: 'dataset.dl.download',
  moreAriaLabel: null,
  color: null,
  available: false, // is file/package ready for download
  func: null, // action when button is clicked
  moreFunc: null, // action when button is clicked
  icon: faDownload,
  pending: false, // is package being generated
  spin: false,
  type: 'default',
  disabled: false,
  tooltip: null,
}

type Item =
  | {
      type: 'file'
    }
  | {
      type: 'directory' | 'project'
      existingByteSize: number
    }

const getDownloadAction = (
  datasetIdentifier: string,
  item: Item | null,
  Packages: Packages,
  EtsinDataset: EtsinDataset,
  Env: Env
): DownloadAction => {
  if (!EtsinDataset.files) {
    throw Error('Missing EtsinDataset.files')
  }

  let path = '/'
  if (item?.type === 'file' || item?.type === 'directory') {
    path = EtsinDataset.files.getItemPath(item)
  }

  let spin = false
  let icon = faDownload
  let authorization = Packages.getV3Authorization(datasetIdentifier, path)
  if (authorization?.state.status === 'pending') {
    spin = true
    icon = faSpinner
  }

  // Always show download modal for large packages
  let packageSize = 0
  const isPackage = item?.type === 'directory' || item?.type === 'project' || !item
  if (item && isPackage) {
    packageSize = item.existingByteSize
  } else if (!item) {
    // Read size from fileset when the project root is not available, e.g. for restricted dataset
    packageSize = EtsinDataset.dataset?.fileset?.total_files_size || 0
  }
  const showDirectDownload: boolean = !isPackage || packageSize <= Env.packageSizeLimitV3

  const downloadFunc = () => downloadPath(datasetIdentifier, path, Packages, Env)
  const authorizeFunc = () => authorizePath(datasetIdentifier, path, Packages, Env)
  const modalFunc = () =>
    Packages.openManualDownloadModal(async (): Promise<DownloadInfo> => {
      const authorization = await authorizeFunc()
      return {
        ...authorization,
        show_direct_download: showDirectDownload,
      }
    })

  let func
  let moreFunc = null
  let moreAriaLabel = null
  if (showDirectDownload) {
    func = downloadFunc
    moreFunc = modalFunc
    moreAriaLabel = 'dataset.dl.manualDownload.ariaLabel'
  } else {
    func = modalFunc
  }

  return {
    ...actionDefaults,
    func,
    moreFunc,
    moreAriaLabel,
    color: 'success',
    type: 'download',
    available: true,
    spin,
    icon,
  }
}

export const getAllowDownload = (DatasetQuery: DatasetQuery, restrictions: Restrictions) => {
  if (DatasetQuery.isPas) {
    return false
  }
  if (DatasetQuery.isDraft) {
    return false
  }
  return restrictions.allowDataIdaDownloadButton
}

export const getDownloadAllText = (DatasetQuery: DatasetQuery) =>
  DatasetQuery.isDraft ? 'dataset.dl.downloadDisabledForDraft' : 'dataset.dl.downloadAll'

export default getDownloadAction
