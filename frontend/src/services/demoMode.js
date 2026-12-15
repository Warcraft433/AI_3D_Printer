export const demoMode = import.meta.env.VITE_PORTFOLIO_DEMO === 'true'
export const demoAsset = name => import.meta.env.BASE_URL + 'demo/' + name
