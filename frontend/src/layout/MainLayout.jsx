import { Suspense, useEffect, useRef, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import Sidebar from '../components/Sidebar'
import Topbar from '../components/Topbar'

export default function MainLayout() {
    const [collapsed, setCollapsed] = useState(false)
    const menu = useRef(null)
    const main = useRef(null)
    const { pathname } = useLocation()
    useEffect(() => {
        main.current.scrollTop = 0
        main.current.focus()
    }, [pathname])
    return (
        <div className="flex h-dvh overflow-hidden">
            <a className="sr-only focus:not-sr-only focus:fixed focus:z-50 focus:bg-card focus:p-4" href="#workspace">Skip to content</a>
            <div className="hidden lg:block">
                <Sidebar collapsed={collapsed} onToggle={() => setCollapsed(!collapsed)} />
            </div>
            <dialog ref={menu} aria-label="Navigation" className="m-0 h-dvh max-h-none" onClick={e => {
                if (e.target === menu.current) menu.current.close()
            }}>
                <Sidebar close={() => menu.current.close()} />
            </dialog>
            <div className="flex min-w-0 flex-col flex-1">
                <Topbar openMenu={() => menu.current.showModal()} />
                <main id="workspace" tabIndex={-1} ref={main} className="flex-1 overflow-y-auto p-3 sm:p-6">
                    <div className="mx-auto max-w-[1500px]">
                        <Suspense fallback={<p role="status" className="text-muted p-4">Loading workspace…</p>}><Outlet /></Suspense>
                    </div>
                </main>
            </div>
        </div>
    )
}
