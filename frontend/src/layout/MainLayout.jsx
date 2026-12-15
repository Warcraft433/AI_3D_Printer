import { useState } from 'react'
import { demoMode } from '../services/demoMode'
import { Outlet } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Topbar from '../components/Topbar'

export default function MainLayout() {
    const [collapsed, setCollapsed] = useState(false)
    return (
        <div className="flex h-dvh flex-col md:flex-row bg-surface overflow-hidden">
            <Sidebar collapsed={collapsed} setCollapsed={setCollapsed} />
            <div className="flex min-h-0 min-w-0 flex-col flex-1 overflow-hidden">
                <Topbar />
                <main className="flex-1 overflow-y-auto p-3 sm:p-5 lg:p-6 page-enter">
                    {demoMode && (
                        <aside className="mb-4 rounded-lg border border-primary/30 bg-primary/10 px-4 py-3 text-sm text-white">
                            <strong>Interactive prototype</strong> · Sample models, simulated detections and print jobs.
                            <a className="ml-2 underline" href={import.meta.env.BASE_URL + 'showcase.html'}>Project overview</a>
                        </aside>
                    )}
                    <Outlet />
                </main>
            </div>
        </div>
    )
}
