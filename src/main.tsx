import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './styles/variables.css'
import './styles/components.css'
import App from './App.tsx'
import ThemeProvider from './components/ThemeProvider'
import DialogoProvider from './components/DialogoProvider'
import ErrorBoundary from './components/ErrorBoundary'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <ThemeProvider>
        <DialogoProvider>
          <App />
        </DialogoProvider>
      </ThemeProvider>
    </ErrorBoundary>
  </StrictMode>,
)
