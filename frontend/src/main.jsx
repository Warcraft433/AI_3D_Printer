import { lazy, StrictMode, Suspense } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

const App = lazy(() => import.meta.env.MODE === 'demo'
    ? import('./demo/PortfolioDemo.jsx')
    : import('./App.jsx'))

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <Suspense fallback={null}><App /></Suspense>
    </StrictMode>
)
