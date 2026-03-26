import { createRoot } from 'react-dom/client'
import App from './App.tsx'
import './styles/index.css'

createRoot(document.getElementById('root')!).render(<App />)

if (typeof window !== 'undefined') {
  const ensureToastContainer = () => {
    let container = document.getElementById('toast-container')
    if (!container) {
      container = document.createElement('div')
      container.id = 'toast-container'
      container.style.position = 'fixed'
      container.style.top = '16px'
      container.style.right = '16px'
      container.style.zIndex = '9999'
      container.style.display = 'flex'
      container.style.flexDirection = 'column'
      container.style.gap = '8px'
      document.body.appendChild(container)
    }
    return container
  }

  const showToast = (message: string) => {
    const container = ensureToastContainer()
    const toast = document.createElement('div')
    toast.textContent = message
    toast.style.background = '#111827'
    toast.style.color = '#ffffff'
    toast.style.padding = '10px 14px'
    toast.style.borderRadius = '10px'
    toast.style.boxShadow = '0 8px 24px rgba(0,0,0,0.2)'
    toast.style.fontSize = '14px'
    toast.style.maxWidth = '320px'
    container.appendChild(toast)
    setTimeout(() => {
      toast.remove()
    }, 3500)
  }

  window.addEventListener('api:error', (event: Event) => {
    const detail = (event as CustomEvent).detail as { message?: string } | undefined
    if (detail?.message) {
      showToast(detail.message)
    }
  })
}
