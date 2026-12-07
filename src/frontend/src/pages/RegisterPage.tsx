import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Shield, Loader2, Mail, Lock, User } from 'lucide-react'
import { authApi } from '../api/endpoints'
import { saveAuth } from '../store/authStore'
import toast from 'react-hot-toast'

export default function RegisterPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState({ fullName: '', email: '', password: '', confirmPassword: '' })
  const [loading, setLoading] = useState(false)
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setForm(p => ({ ...p, [k]: e.target.value }))

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (form.password !== form.confirmPassword) { toast.error('Mật khẩu xác nhận không khớp'); return }
    if (form.password.length < 8) { toast.error('Mật khẩu phải ít nhất 8 ký tự'); return }
    setLoading(true)
    try {
      const res  = await authApi.register(form.email, form.password, form.confirmPassword, form.fullName)
      const data = res.data.value ?? res.data
      saveAuth(data.accessToken, { userId: data.userId, email: data.email, role: data.role, fullName: data.fullName })
      toast.success('Đăng ký thành công! Chào mừng bạn.')
      navigate('/')
    } catch (e: any) {
      toast.error(e?.response?.data?.errors?.[0] ?? 'Đăng ký thất bại, vui lòng thử lại')
    } finally { setLoading(false) }
  }

  const fields = [
    { k: 'fullName', label: 'Họ và tên',       type: 'text',     ph: 'Nguyễn Văn A',    icon: User },
    { k: 'email',    label: 'Email',            type: 'email',    ph: 'email@example.com', icon: Mail },
    { k: 'password', label: 'Mật khẩu',         type: 'password', ph: 'Ít nhất 8 ký tự',  icon: Lock },
    { k: 'confirmPassword', label: 'Xác nhận mật khẩu', type: 'password', ph: '••••••••', icon: Lock },
  ]

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-md">

        <div className="text-center mb-8">
          <div className="inline-flex bg-red-600 p-3.5 rounded-2xl mb-4 shadow-lg shadow-red-200">
            <Shield className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-gray-900">Tạo tài khoản</h1>
          <p className="text-gray-500 text-sm mt-1">Miễn phí · Bảo mật · Hữu ích</p>
        </div>

        <div className="card shadow-md">
          <form onSubmit={handleSubmit} className="space-y-4">
            {fields.map(({ k, label, type, ph, icon: Icon }) => (
              <div key={k}>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">{label}</label>
                <div className="relative">
                  <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input type={type} value={(form as any)[k]} onChange={set(k)}
                    required className="input pl-10" placeholder={ph} />
                </div>
              </div>
            ))}

            <button type="submit" disabled={loading} className="btn-primary w-full justify-center py-3 text-base mt-2">
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : null}
              Đăng ký miễn phí
            </button>
          </form>

          <div className="mt-5 pt-5 border-t border-gray-100 text-center">
            <p className="text-sm text-gray-500">
              Đã có tài khoản?{' '}
              <Link to="/login" className="text-red-600 hover:text-red-700 font-semibold">Đăng nhập</Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
