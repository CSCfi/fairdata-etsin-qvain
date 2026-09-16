import { faTriangleExclamation } from '@fortawesome/free-solid-svg-icons'
import { observer } from 'mobx-react'
import { useState } from 'react'
import styled from 'styled-components'

import { Icon } from '@/components/general/files/items'
import TooltipHoverOnSave from '@/components/qvain/general/header/TooltipHoverOnSave'

import type { StringTranslationKey, TranslateFn } from '@/stores/view/locale'
import { FILE_ERROR_CODES, type FileErrorCode } from '@/utils/constants'
import { useStores } from '@/stores/stores'

export function getDirectoryErrors(
  path: string,
  fileErrors: Record<string, any>,
  translate: TranslateFn
) {
  let count = 0
  for (const [errorPath, errors] of Object.entries(fileErrors)) {
    if (errorPath.startsWith(path) && errors.length > 0) {
      count += 1
    }
  }
  if (count > 0) {
    return [translate('qvain.files.fileErrors.errorCount', { count })]
  }
  return []
}

const fileErrorCodeTranslations: Record<FileErrorCode, StringTranslationKey> = {
  [FILE_ERROR_CODES.MISSING_USE_CATEGORY]: 'qvain.files.fileErrors.missingUseCategory',
  [FILE_ERROR_CODES.MISSING_FILE_FORMAT_VERSION]: 'qvain.files.fileErrors.missingFileFormatVersion',
  [FILE_ERROR_CODES.MISSING_CSV_FIELDS]: 'qvain.files.fileErrors.missingCsvFields',
}

export function getFileErrors(path: string, fileErrors: Record<string, any>) {
  if (fileErrors[path]) {
    return fileErrors[path].map((err: any) => {
      const code: FileErrorCode | undefined = err?.code
      if (code && fileErrorCodeTranslations[code]) {
        return fileErrorCodeTranslations[code]
      }
      return err
    })
  }
  return []
}

type WarningIconProps = {
  errors: string[]
}

const WarningIcon = ({ errors }: WarningIconProps) => {
  const {
    Locale: { translate },
  } = useStores()
  const [isOpen, setIsOpen] = useState(false)

  const open = () => {
    setIsOpen(true)
  }

  const close = () => {
    setIsOpen(false)
  }

  return (
    <TooltipHoverOnSave isOpen={isOpen} errors={errors}>
      <Wrap
        onMouseEnter={open}
        onMouseLeave={close}
        aria-label={translate('qvain.files.fileErrors.iconLabel')}
      >
        <Icon icon={faTriangleExclamation} />
      </Wrap>
    </TooltipHoverOnSave>
  )
}

const Wrap = styled.div`
  padding: 0.1rem 0.25rem;
  line-height: 0;
  color: ${p => p.theme.color.yellow};
`

export default observer(WarningIcon)
