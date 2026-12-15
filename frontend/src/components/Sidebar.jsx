import { demoMode } from '../services/demoMode'
import { NavLink, useLocation } from 'react-router-dom'
import {
    LayoutDashboard, Sparkles, ImageIcon, Folder,
    Brain, Printer, Settings, ChevronLeft, ChevronRight, Usb, ListOrdered
} from 'lucide-react'

const NAV = [
    { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
    { to: '/generate', icon: Sparkles, label: 'Text to 3D' },
    { to: '/generate?mode=image', icon: ImageIcon, label: 'Image to 3D' },
    { to: '/history', icon: Folder, label: 'Model History' },
    { to: '/ai-monitoring', icon: Brain, label: 'AI Monitoring' },
    { to: '/printer-control', icon: Usb, label: 'Printer Control' },
    { to: '/print-queue', icon: ListOrdered, label: 'Print Queue' },
    { to: '/settings', icon: Settings, label: 'Settings' },
]

export default function Sidebar({ collapsed, setCollapsed }) {
    const location = useLocation()

    return (
        <aside className={`order-last flex shrink-0 flex-col border-t border-border bg-card md:order-none md:border-r md:border-t-0 md:transition-all md:duration-300 ${collapsed ? 'md:w-16' : 'md:w-60'}`}>
            {/* Logo */}
            <div className="hidden items-center gap-3 px-4 py-5 border-b border-border md:flex">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary to-secondary flex items-center justify-center flex-shrink-0 shadow-glow">
                    <Printer size={16} className="text-white" />
                </div>
                {!collapsed && (
                    <div>
                        <p className="text-white font-bold text-sm leading-tight">AI 3D Printer</p>
                        <p className="text-muted text-xs">BTech FYP 2025</p>
                    </div>
                )}
            </div>

            {/* Navigation */}
            <nav aria-label="Main navigation" className="flex flex-1 gap-1 overflow-x-auto px-2 py-2 md:block md:space-y-1 md:overflow-y-auto md:py-4">
                {NAV.filter(item => !demoMode || item.to !== '/printer-control').map(({ to, icon: Icon, label }) => {
                    const currentUrl = location.pathname + location.search
                    const isActive = to.includes('?')
                        ? currentUrl === to
                        : (location.pathname === to && (!location.search || location.search === '?mode=text'))

                    return (
                        <NavLink
                            key={to}
                            to={to}
                            end={to === '/'}
                            aria-label={label}
                            className={`flex min-h-11 shrink-0 flex-col items-center justify-center gap-1 whitespace-nowrap rounded-lg px-2 py-2 text-[11px] font-medium transition-all md:flex-row md:justify-start md:gap-3 md:px-3 md:text-sm
               ${isActive
                                    ? 'bg-primary/15 text-primary border border-primary/25 shadow-glow'
                                    : 'text-muted hover:text-white hover:bg-white/5'}`
                            }
                        >
                            <Icon size={18} className="flex-shrink-0" />
                            <span className={collapsed ? "md:hidden" : undefined}>{label}</span>
                        </NavLink>
                    )
                })}
            </nav>

            {/* Collapse toggle */}
            <div className="hidden border-t border-border p-2 md:block">
                <button
                    onClick={() => setCollapsed(!collapsed)}
                    className="flex items-center justify-center w-full py-2 rounded-lg text-muted hover:text-white hover:bg-white/5 transition-all"
                >
                    {collapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
                    {!collapsed && <span className="text-xs ml-2">Collapse</span>}
                </button>
            </div>
        </aside>
    )
}
