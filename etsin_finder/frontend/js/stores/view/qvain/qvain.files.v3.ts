import { action, actionBound, observable, runInAction } from 'mobx'
import FilesBaseV3 from '../common.files.v3'
import QvainFilesMixin from './qvain.files.mixin'
import type { ReferenceDataUrl } from '../etsin/etsin.schemas'
import { FILE_ERROR_CODES, type FileErrorCode } from '@/utils/constants'
import { getAction, itemIsSelected } from '../common.files.utils'

export type FileActionType = 'add' | 'remove' | 'update'

export type FileActionMetadata = {
  title: string | undefined
  description: string | undefined
  file_type: ReferenceDataUrl | undefined
  use_category: ReferenceDataUrl | undefined
}

export type FileAction = {
  action: FileActionType
  id: string
  dataset_metadata?: FileActionMetadata | null
}

export type DirectoryActionMetadata = {
  title: string | undefined
  description: string | undefined
  use_category: ReferenceDataUrl | undefined
}

export type DirectoryAction = {
  action: FileActionType
  pathname: string
  dataset_metadata?: DirectoryActionMetadata | null
}

export type Actions = {
  directory_actions: DirectoryAction[]
  file_actions: FileAction[]
  storage_service: string
  csc_project: string
}

class QvainFilesV3 extends QvainFilesMixin(FilesBaseV3) {
  // True when dataset been published with files or is a draft from a dataset with files.
  // Only used in V3, undefined in V2.
  @observable accessor hasPublishedFiles: boolean | null = null

  // File path -> error object
  @observable accessor fileErrors: Record<string, any[]> = {}

  @actionBound setFileErrors(fileErrors: Record<string, any>) {
    this.fileErrors = fileErrors
  }

  /** Remove file error. Does nothing if matching error does not exist. */
  @actionBound removeFileError(path: string, code: FileErrorCode) {
    const errors = this.fileErrors[path]
    if (!errors) {
      return
    }
    const index = errors.findIndex((item: any) => item.code === code)
    if (index !== -1) {
      errors.splice(index, 1)
    }
  }

  @actionBound parseFileErrors(data: any) {
    const files = data?.fileset?.files
    const errorsByPath: Record<string, any[]> = {}
    if (!files) {
      return
    }
    for (const fileError of files) {
      const errorFiles = fileError.files
      if (errorFiles) {
        for (const path of errorFiles) {
          if (!errorsByPath[path]) {
            errorsByPath[path] = [fileError]
          } else {
            errorsByPath[path].push(fileError)
          }
        }
      }
    }
    this.setFileErrors(errorsByPath)
  }

  @actionBound checkHasPublishedFiles(dataset: any) {
    // Determine if dataset or its draft_of has been published with files.
    const draftOf = dataset.draft_of
    let publishedDataset
    if (dataset.state === 'published') {
      publishedDataset = dataset
    } else if (draftOf) {
      publishedDataset = draftOf
    }

    let hasPublishedFiles = false
    if (publishedDataset?.fileset?.total_files_count > 0 || publishedDataset?.deprecated) {
      hasPublishedFiles = true
    }
    runInAction(() => {
      this.hasPublishedFiles = hasPublishedFiles
    })
  }

  @actionBound async openDataset(dataset: any) {
    this.hasPublishedFiles = null
    await super.openDataset(dataset)
    this.checkHasPublishedFiles(dataset)
  }

  @actionBound reset() {
    this.hasPublishedFiles = null
    this.fileErrors = {}
    super.reset()
  }

  directoryMetadataToMetax(dir: any) {
    return {
      title: dir.title || undefined,
      description: dir.description || undefined,
      use_category:
        (dir.useCategory && {
          url: dir.useCategory,
        }) ||
        undefined,
    }
  }

  fileMetadataToMetax(file: any): FileActionMetadata | null {
    const metadata = {
      title: file.title || undefined,
      description: file.description || undefined,
      file_type:
        (file.fileType && {
          url: file.fileType,
        }) ||
        undefined,
      use_category:
        (file.useCategory && {
          url: file.useCategory,
        }) ||
        undefined,
    }
    if (
      (!metadata.title || metadata.title === file.name) &&
      !metadata.description &&
      !metadata.file_type &&
      !metadata.use_category
    ) {
      return null
    }
    return metadata
  }

  itemMetadataToMetax(item: any) {
    if (item.type === 'file') {
      return this.fileMetadataToMetax(item)
    }
    return this.directoryMetadataToMetax(item)
  }

  actionsToMetax(): Actions | null {
    // Returns addition/removal actions
    if (!this.selectedProject) {
      return null
    }

    const directoryActions: DirectoryAction[] = []
    const fileActions: FileAction[] = []

    const recurse = (item: any) => {
      // File/directory metadata special values are
      // - undefined: keep existing
      // - null: clear metadata
      let metadata: FileActionMetadata | DirectoryActionMetadata | undefined | null = undefined
      let actionType: FileActionType | null = null

      if (this.metadataHasChanged(item)) {
        metadata = this.itemMetadataToMetax(item)
      }

      if (item.added) {
        actionType = 'add'
      } else if (item.removed) {
        actionType = 'remove'
      } else if (metadata !== undefined) {
        actionType = 'update'
      }

      if (actionType) {
        if (item.type !== 'file') {
          const action: DirectoryAction = {
            action: actionType,
            pathname: item.path,
            ...(metadata !== undefined && {
              dataset_metadata: metadata as DirectoryActionMetadata | null,
            }),
          }
          directoryActions.push(action)
        } else {
          const action: FileAction = {
            action: actionType,
            id: item.id,
            ...(metadata !== undefined && {
              dataset_metadata: metadata as FileActionMetadata | null,
            }),
          }
          fileActions.push(action)
        }
      }

      if (item.type !== 'file') {
        item.files.forEach((f: any) => recurse(f))
        item.directories.forEach((d: any) => recurse(d))
      }
    }

    if (this.root) {
      this.root.directories.forEach((d: any) => recurse(d))
      this.root.files.forEach((f: any) => recurse(f))
    }
    return {
      directory_actions: directoryActions,
      file_actions: fileActions,
      storage_service: 'ida',
      csc_project: this.selectedProject,
    }
  }

  @actionBound
  async applyInEdit(values: any, { applyToChildren = false } = {}) {
    const inEdit: any = this.inEdit
    if (!inEdit) {
      return
    }
    if (inEdit.type === 'file') {
      if (values.useCategory) {
        this.removeFileError(inEdit.path, FILE_ERROR_CODES.MISSING_USE_CATEGORY)
      }
    }
    super.applyInEdit(values, { applyToChildren })
  }

  @actionBound async copyUseCategoryToSelectedChildren(dir: any) {
    if (dir?.type === 'directory') {
      await this.loadSelectedChildDirectories(dir)

      const useCategory = dir.useCategory
      const recurse = (subDir: any) => {
        const parentAction = getAction(subDir)
        subDir.files
          .filter((f: any) => itemIsSelected(f, parentAction))
          .forEach(
            action((f: any) => {
              f.useCategory = useCategory
              f.title = f.title || f.name
              if (useCategory) {
                this.removeFileError(f.path, FILE_ERROR_CODES.MISSING_USE_CATEGORY)
              }
            })
          )
        subDir.directories
          .filter((d: any) => itemIsSelected(d, parentAction))
          .forEach(
            action((subdir: any) => {
              subdir.useCategory = useCategory
              subdir.title = subdir.title || subdir.name
              recurse(subdir)
            })
          )
      }
      recurse(dir)
      this.Qvain.setChanged(true)
    }
  }

  @actionBound
  applyPASMeta(values: any) {
    let csvOk = true
    if (values.fileFormat) {
      this.removeFileError(
        this.Qvain.metadataModalFile.path,
        FILE_ERROR_CODES.MISSING_FILE_FORMAT_VERSION
      )
    }
    if (values.fileFormat === 'text/csv') {
      if (
        values.encoding == null ||
        values.csvDelimiter == null ||
        values.csvQuotingChar == null ||
        values.csvRecordSeparator == null ||
        values.csvHasHeader == null
      ) {
        csvOk = false
      }
    }
    if (csvOk) {
      this.removeFileError(this.Qvain.metadataModalFile.path, FILE_ERROR_CODES.MISSING_CSV_FIELDS)
    }

    super.applyPASMeta(values)
  }
}

export default QvainFilesV3
