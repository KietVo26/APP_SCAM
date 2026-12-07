import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Shield, Loader2, Eye, EyeOff, Mail, Lock } from 'lucide-react'
import { authApi } from '../api/endpoints'
import { saveAuth } from '../store/authStore'
import toast from 'react-hot-toast'

export default function LoginPage() {
  const navigate = useNavigate()
  const [email, setEmail]     = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw]   = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)
    try {
      const res  = await authApi.login(email, password)
      const data = res.data.value ?? res.data
      saveAuth(data.accessToken, { userId: data.userId, email: data.email, role: data.role, fullName: data.fullName })
      toast.success(`Chào mừng, ${data.fullName || data.email}!`)
      navigate(data.role?.toLowerCase() === 'admin' ? '/admin' : '/')
    } catch (e: any) {
      toast.error(e?.response?.data?.errors?.[0] ?? 'Email hoặc mật khẩu không đúng')
    } finally { setLoading(false) }
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="w-full max-w-md">

        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex bg-red-600 p-3.5 rounded-2xl mb-4 shadow-lg shadow-red-200">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Đăng nhập</h1>
          <p className="text-gray-500 text-sm mt-1">Vào hệ thống AntiScam</p>
        </div>

        <div className="card shadow-md">
          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Email */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Email</label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                  required className="input pl-10" placeholder="email@example.com" autoFocus />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1.5">Mật khẩu</label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input type={showPw ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)}
                  required className="input pl-10 pr-10" placeholder="••••••••" />
                <button type="button" onClick={() => setShowPw(!showPw)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3 text-base">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Đăng nhập
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-gray-100 text-center">
            <p className="text-sm text-gray-500">
              Chưa có tài khoản?{' '}
              <Link to="/register" className="text-red-600 hover:text-red-700 font-semibold">Đăng ký ngay</Link>
            </p>
          </div>
        </div>

        <p className="text-center text-xs text-gray-400 mt-4">
          Demo: <code className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-500">admin@antiscam.local</code>{' '}
          / <code className="bg-gray-100 px-1.5 py-0.5 rounded text-gray-500">Admin@2026!</code>
        </p>
      </div>
    </div>
  )
}
