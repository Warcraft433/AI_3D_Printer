import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import BackendStartup from './components/BackendStartup.jsx'
import { hostedCpu } from './services/api'

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <App />
        {hostedCpu && <BackendStartup />}
    </StrictMode>
)
