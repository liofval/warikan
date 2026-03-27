import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter, Routes, Route } from 'react-router'
import { AppContext } from './components/AppContext'
import { ToastProvider } from './components/Toast'
import { useAppState } from './hooks/useAppState'
import TopPage from './pages/TopPage'
import ExpensePage from './pages/ExpensePage'
import ResultPage from './pages/ResultPage'
import SharedViewPage from './pages/SharedViewPage'
import './index.css'

function App() {
  const { state, dispatch } = useAppState()

  return (
    <AppContext.Provider value={{ state, dispatch }}>
      <ToastProvider>
        <HashRouter>
          <Routes>
            <Route path="/" element={<TopPage />} />
            <Route path="/expense/new" element={<ExpensePage />} />
            <Route path="/expense/:id" element={<ExpensePage />} />
            <Route path="/result" element={<ResultPage />} />
            <Route path="/shared" element={<SharedViewPage />} />
          </Routes>
        </HashRouter>
      </ToastProvider>
    </AppContext.Provider>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
