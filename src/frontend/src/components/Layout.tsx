import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Shield, Menu, X, Search, Phone, BookOpen,
  Map, LogOut, User, ChevronDown, Bell, Settings
} from 'lucide-react'
import { getUser, isAdmin, isLoggedIn, clearAuth } from '../store/authStore'
import clsx from 'clsx'

const NAV = [
  { to: '/classify',  label: 'Kiểm tra',    icon: Search },
  { to: '/lookup',    label: 'Tra cứu số',   icon: Phone },
  { to: '/scenarios', label: 'Kịch bản',     icon: BookOpen },
  { to: '/emergency', label: 'Số khẩn',      icon: Bell },
  { to: '/travel',    label: 'Lộ trình',     icon: Map },
]

export default function Layout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false)
  const [dropOpen, setDropOpen] = useState(false)
  const location = useLocation()
  const navigate = useNavigate()
  const user     = getUser()
  const loggedIn = isLoggedIn()
  const admin    = isAdmin()

  function handleLogout() { clearAuth(); navigate('/') }

  const isActive = (to: string) =>
    to === '/' ? location.pathname === '/' : location.pathname.startsWith(to)

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">

      {/* ── Navbar ── */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-50 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16">

            {/* Logo */}
            <Link to="/" className="flex items-center gap-2.5 shrink-0">
              <div className="bg-red-600 p-1.5 rounded-lg">
                <Shield className="w-5 h-5 text-white" />
              </div>
              <div className="hidden sm:block">
                <span className="font-bold text-gray-900 text-base">Anti</span>
                <span className="font-bold text-red-600 text-base">Scam</span>
              </div>
            </Link>

            {/* Desktop nav */}
            <nav className="hidden lg:flex items-center gap-1">
              {NAV.map(({ to, label }) => (
                <Link key={to} to={to}
                  className={clsx(
                    'px-3.5 py-2 rounded-xl text-sm font-medium transition-all',
                    isActive(to)
                      ? 'bg-red-50 text-red-600 font-semibold'
                      : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
                  )}>
                  {label}
                </Link>
              ))}
              {admin && (
                <Link to="/admin"
                  className={clsx('px-3.5 py-2 rounded-xl text-sm font-medium transition-all',
                    isActive('/admin') ? 'bg-red-50 text-red-600 font-semibold' : 'text-gray-600 hover:bg-gray-100')}>
                  <span className="flex items-center gap-1.5"><Settings className="w-3.5 h-3.5" /> Admin</span>
                </Link>
              )}
            </nav>

            {/* Right side */}
            <div className="hidden lg:flex items-center gap-2">
              {loggedIn ? (
                <div className="relative">
                  <button onClick={() => setDropOpen(!dropOpen)}
                    className="flex items-center gap-2 px-3 py-2 rounded-xl hover:bg-gray-100 transition-all text-sm text-gray-700">
                    <div className="w-7 h-7 bg-red-100 rounded-full flex items-center justify-center">
                      <User className="w-4 h-4 text-red-600" />
                    </div>
                    <span className="max-w-[120px] truncate font-medium">{user?.fullName || user?.email}</span>
                    <ChevronDown className={clsx('w-3.5 h-3.5 text-gray-400 transition-transform', dropOpen && 'rotate-180')} />
                  </button>
                  {dropOpen && (
                    <div className="absolute right-0 top-12 bg-white rounded-2xl shadow-lg border border-gray-100 py-2 w-48 z-50">
                      <div className="px-4 py-2 border-b border-gray-100 mb-1">
                        <p className="text-xs text-gray-500">Đăng nhập với</p>
                        <p className="text-sm font-medium text-gray-800 truncate">{user?.email}</p>
                      </div>
                      <button onClick={handleLogout}
                        className="w-full px-4 py-2 text-sm text-left hover:bg-red-50 flex items-center gap-2 text-red-600 transition-colors">
                        <LogOut className="w-4 h-4" /> Đăng xuất
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Link to="/login" className="px-4 py-2 text-sm font-medium text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-xl transition-all">
                    Đăng nhập
                  </Link>
                  <Link to="/register" className="btn-primary text-sm py-2">
                    Đăng ký miễn phí
                  </Link>
                </div>
              )}
            </div>

            {/* Mobile hamburger */}
            <button className="lg:hidden p-2 rounded-xl hover:bg-gray-100 transition-all"
              onClick={() => setMenuOpen(!menuOpen)}>
              {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="lg:hidden border-t border-gray-100 bg-white px-4 pb-4 pt-2">
            <nav className="flex flex-col gap-1 mb-3">
              {NAV.map(({ to, label, icon: Icon }) => (
                <Link key={to} to={to} onClick={() => setMenuOpen(false)}
                  className={clsx('flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all',
                    isActive(to) ? 'bg-red-50 text-red-600' : 'text-gray-700 hover:bg-gray-100')}>
                  <Icon className="w-4 h-4 shrink-0" /> {label}
                </Link>
              ))}
              {admin && (
                <Link to="/admin" onClick={() => setMenuOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-100">
                  <Settings className="w-4 h-4" /> Admin
                </Link>
              )}
            </nav>
            <div className="border-t border-gray-100 pt-3 flex flex-col gap-2">
              {loggedIn ? (
                <button onClick={() => { handleLogout(); setMenuOpen(false) }}
                  className="flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm text-red-600 hover:bg-red-50 transition-all">
                  <LogOut className="w-4 h-4" /> Đăng xuất ({user?.email})
                </button>
              ) : (
                <>
                  <Link to="/login" onClick={() => setMenuOpen(false)}
                    className="btn-secondary w-full justify-center text-sm py-2.5">Đăng nhập</Link>
                  <Link to="/register" onClick={() => setMenuOpen(false)}
                    className="btn-primary w-full justify-center text-sm py-2.5">Đăng ký miễn phí</Link>
                </>
              )}
            </div>
          </div>
        )}
      </header>

      {/* ── Main ── */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-4 sm:px-6 py-6 md:py-8">
        {children}
      </main>

      {/* ── Footer ── */}
      <footer className="bg-white border-t border-gray-100 mt-auto">
        <div className="max-w-7xl mx-auto px-4 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-gray-400">
          <div className="flex items-center gap-2">
            <div className="bg-red-600 p-1 rounded-md">
              <Shield className="w-3.5 h-3.5 text-white" />
            </div>
            <span className="font-medium text-gray-600">AntiScam</span>
            <span>– Hệ thống cảnh báo lừa đảo & an toàn du lịch</span>
          </div>
          <span>© 2026</span>
        </div>
      </footer>
    </div>
  )
}
