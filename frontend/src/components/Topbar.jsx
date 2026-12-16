import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { LogOut, Menu } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { destinations } from './Sidebar'
import NotificationDropdown from './NotificationDropdown'

export default function Topbar({ openMenu }) {
    const { user, logout } = useAuth()
    const { pathname } = useLocation()
    const title = destinations.find(([path]) => path === pathname)?.[2] || 'G-code preview'
    useEffect(() => { document.title = `${title} · PrintGuard AI` }, [title])
    return (
        <header className="relative z-30 flex min-h-16 items-center justify-between gap-2 px-2 sm:px-6 border-b border-border bg-surface">
            <div className="flex items-center gap-2">
                <button onClick={openMenu} aria-label="Open navigation" aria-haspopup="dialog" className="grid place-items-center w-11 lg:hidden"><Menu size={21} /></button>
                <h1 className="text-base sm:text-lg font-semibold">{title}</h1>
            </div>
            <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                <NotificationDropdown />
                <div className="hidden items-center gap-2 sm:flex pl-4 border-l border-border">
                    <span className="grid place-items-center w-8 h-8 rounded-full bg-primary/15 text-primary font-semibold uppercase">{user?.username?.[0]}</span>
                    <span className="text-sm font-medium truncate max-w-40">{user?.username}</span>
                </div>
                <button onClick={logout} title="Sign out" aria-label="Sign out" className="grid size-11 place-items-center rounded-lg text-muted hover:text-danger hover:bg-danger/10">
                    <LogOut size={18} />
                </button>
            </div>
        </header>
    )
}
