import { useEffect } from 'react'
import Brand from './Brand'
import PrintStudy from './PrintStudy'

export default function AuthLayout({ register, children }) {
    const title = register ? 'Create your account' : 'Welcome back'
    useEffect(() => { document.title = (register ? 'Register' : 'Sign in') + ' · PrintGuard AI' }, [register])
    return (
        <main className="grid min-h-dvh lg:grid-cols-2">
            <div className="blueprint relative hidden lg:flex flex-col justify-between p-12 border-r border-border">
                <Brand />
                <PrintStudy className="w-full h-auto max-w-[58vh] self-center" />
                <div>
                    <p className="eyebrow mb-3 text-primary">3D printing workspace</p>
                    <p className="text-3xl xl:text-4xl font-semibold tracking-tight">From model to print.</p>
                    <p className="text-muted mt-3 max-w-md">Create 3D models, inspect toolpaths and watch for defects while you print.</p>
                </div>
            </div>
            <section className="flex flex-col justify-center px-6 py-10 sm:px-12">
                <div className="mx-auto w-full h-auto max-w-sm">
                    <div className="mb-12 lg:hidden"><Brand /></div>
                    <h1 className="text-3xl font-semibold">{title}</h1>
                    <p className="mt-2 mb-8 text-muted text-sm">{register ? 'Choose a username to sign in to PrintGuard.' : 'Sign in to your PrintGuard workspace.'}</p>
                    {children}
                </div>
            </section>
        </main>
    )
}
