import { Link, useLocation } from 'react-router-dom'
import { LayoutDashboard, Box, Folder, ScanLine, Printer, Settings, PanelLeft, ListOrdered, X } from 'lucide-react'
import Brand from './Brand'

export const destinations = [
    ['/', LayoutDashboard, 'Dashboard'],
    ['/generate', Box, 'Model studio'],
    ['/history', Folder, 'Model history'],
    ['/print-queue', ListOrdered, 'Print queue'],
    ['/ai-monitoring', ScanLine, 'AI monitoring'],
    ['/printer-control', Printer, 'Printer control'],
    ['/settings', Settings, 'Settings'],
]

export default function Sidebar({ collapsed, onToggle, close }) {
    const { pathname } = useLocation()
    return (
        <aside className={`flex h-full shrink-0 flex-col bg-card border-r border-border ${collapsed ? 'w-[76px]' : close ? 'w-72 max-w-full' : 'w-60'}`}>
            <div className="flex min-h-16 items-center justify-between px-5 border-b border-border">
                <Link to="/" onClick={close}><Brand compact={collapsed} /></Link>
                {close && <button aria-label="Close menu" className="px-2" onClick={close}><X size={18} /></button>}
            </div>
            <nav aria-label="Main navigation" className="flex-1 overflow-y-auto p-3">
                {destinations.map(([to, Icon, name], index) => {
                    const active = pathname === to || (to === '/print-queue' && pathname.startsWith('/gcode-preview/'))
                    const section = { 0: 'Workspace', 3: 'Printer', 6: 'Preferences' }[index]
                    return (
                        <div key={to}>
                            {section && (collapsed ? <hr className="my-3 border-border" /> :
                                <p className="eyebrow px-3 mt-6 mb-2">{section}</p>)}
                            <Link to={to} onClick={close} title={collapsed ? name : undefined} aria-label={name}
                                aria-current={active ? 'page' : undefined}
                                className={`flex min-h-11 items-center gap-3 rounded-lg mb-1 px-3 text-sm font-medium ${collapsed ? 'justify-center' : ''} ${active ? 'bg-primary/10 text-primary' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}>
                                <Icon size={18} />{!collapsed && name}
                            </Link>
                        </div>
                    )
                })}
            </nav>
            {!close && <button aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'} onClick={onToggle}
                className="flex items-center gap-3 justify-center border-t border-border py-5 text-sm text-muted hover:text-white">
                <PanelLeft size={17} />{!collapsed && 'Collapse sidebar'}
            </button>}
        </aside>
    )
}
