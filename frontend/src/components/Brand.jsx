export default function Brand({ compact = false }) {
    return (
        <span className="flex items-center gap-2.5 text-xl font-bold tracking-tight text-white">
            <img src="/mark.svg" width="32" height="32" alt={compact ? 'PrintGuard AI' : ''} />
            {!compact && <span>PrintGuard <span className="text-primary">AI</span></span>}
        </span>
    )
}
