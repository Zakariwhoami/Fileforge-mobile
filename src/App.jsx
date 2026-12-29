import { useEffect } from 'react'
import { Routes, Route, Link, useLocation, useNavigate } from 'react-router-dom'
import { App as NativeApp } from '@capacitor/app'
import { Capacitor } from '@capacitor/core'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import Tool from './pages/Tool'
import { tools } from './tools'

function Home() {
  return (
    <>
      <p className="mb-6 text-muted">Your files, transformed. Everything happens on this phone.</p>
      {['Convert', 'Compress', 'Organize'].map((group) => (
        <section key={group} className="mb-6">
          <h2 className="mb-2 font-semibold">{group}</h2>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {tools.filter((t) => t.group === group).map((t) => (
              <li key={t.id}>
                <Link to={`/tools/${t.id}`} className="flex items-center gap-4 p-4 active:bg-page">
                  <t.icon className="shrink-0 text-link" />
                  <span className="flex-1">
                    <span className="block font-medium">{t.title}</span>
                    <span className="block text-sm text-muted">{t.description}</span>
                  </span>
                  <ChevronRight size={18} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

export default function App() {
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const home = pathname === '/'

  // Android's back button goes to the tool list first, then leaves the app.
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const listener = NativeApp.addListener('backButton', () => {
      if (window.location.hash.length > 2) navigate('/', { replace: true })
      else NativeApp.exitApp()
    })
    return () => { listener.then((l) => l.remove()) }
  }, [navigate])

  return (
    <div className="min-h-dvh pb-[env(safe-area-inset-bottom)]">
      <header className="sticky top-0 z-10 flex items-center gap-2 border-b border-line bg-surface px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
        {!home && (
          <Link to="/" replace aria-label="Back to tools" className="-ml-2 p-2 text-link">
            <ChevronLeft />
          </Link>
        )}
        <span className="py-1 text-lg font-semibold">FileForge</span>
      </header>
      <main className="mx-auto max-w-xl px-4 py-5">
        <Routes>
          <Route path="/tools/:toolId" element={<Tool />} />
          <Route path="*" element={<Home />} />
        </Routes>
      </main>
    </div>
  )
}
