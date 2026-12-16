import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { MotionConfig } from 'framer-motion'
import App from './App.jsx'
import BackendStartup from './components/BackendStartup.jsx'
import { hostedCpu } from './services/api'

createRoot(document.getElementById('root')).render(
    <StrictMode>
        <MotionConfig reducedMotion="user"><App /></MotionConfig>
        {hostedCpu && <BackendStartup />}
    </StrictMode>
)
