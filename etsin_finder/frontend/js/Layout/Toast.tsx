import { useStores } from '@/stores/stores'
import { observer } from 'mobx-react'
import { useEffect } from 'react'
import { Slide, toast, ToastContainer } from 'react-toastify'
import styled from 'styled-components'

const StyledToastContainer = styled(ToastContainer)`
  --toastify-icon-color-info: ${p => p.theme.color.white};
  --toastify-icon-color-success: ${p => p.theme.color.white};
  --toastify-icon-color-warning: ${p => p.theme.color.darker};
  --toastify-icon-color-error: ${p => p.theme.color.darker};

  --toastify-color-progress-info: ${p => p.theme.color.white};
  --toastify-color-progress-success: ${p => p.theme.color.white};
  --toastify-color-progress-warning: ${p => p.theme.color.darker};
  --toastify-color-progress-error: ${p => p.theme.color.darker};

  --toastify-toast-width: 420px;

  --toastify-toast-z-index: 999999;

  .Toastify__toast--info {
    background: ${p => p.theme.color.primary};
    color: ${p => p.theme.color.white};
  }

  .Toastify__toast--success {
    background: ${p => p.theme.color.success};
    color: ${p => p.theme.color.white};
  }

  .Toastify__toast--warning {
    background: ${p => p.theme.color.yellow};
    color: ${p => p.theme.color.darker};
  }

  .Toastify__toast--error {
    background: ${p => p.theme.color.error};
    color: ${p => p.theme.color.darker};
  }
`

const Toast = () => {
  const {
    Env: { toasts, clearToastList },
    Locale: { translate },
  } = useStores()

  // Call toast() for each toast in list and clear the list
  useEffect(() => {
    if (toasts.length > 0) {
      for (const t of toasts) {
        toast(translate(t.translation), t.options)
      }
      clearToastList()
    }
  }, [toasts.length])

  return (
    <div>
      <StyledToastContainer position="bottom-center" transition={Slide} limit={4} />
    </div>
  )
}

export default observer(Toast)
