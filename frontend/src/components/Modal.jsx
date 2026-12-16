import { useLayoutEffect, useRef } from 'react'

// The native modal keeps focus and Escape handling in the topmost dialog,
// including when a G-code preview opens over slicing progress.
export default function Modal({ title, onClose, children }) {
    const ref = useRef(null)
    useLayoutEffect(() => {
        const dialog = ref.current
        dialog.showModal()
        return () => dialog.close()
    }, [])
    return (
        <dialog ref={ref} aria-label={title} className="m-0 w-full h-dvh max-w-none max-h-none bg-transparent"
            onCancel={event => {
                event.preventDefault()
                event.stopPropagation()
                onClose()
            }}>
            {children}
        </dialog>
    )
}
