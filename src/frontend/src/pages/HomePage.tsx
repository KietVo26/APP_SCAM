import { Link } from 'react-router-dom'
import { Search, Phone, BookOpen, Map, AlertTriangle, Shield, ArrowRight, Bell } from 'lucide-react'

const features = [
  { to: '/classify',  icon: Search,       color: 'bg-red-500',    light: 'bg-red-50',   title: 'Kiểm tra tin nhắn',      desc: 'Dán nội dung nghi ngờ — AI phân tích ngay' },
  { to: '/lookup',    icon: Phone,        color: 'bg-orange-500', light: 'bg-orange-50', title: 'Tra cứu số điện thoại',  desc: 'Kiểm tra SĐT / STK bị báo cáo lừa đảo' },
  { to: '/scenarios', icon: BookOpen,     color: 'bg-blue-500',   light: 'bg-blue-50',   title: 'Thư viện kịch bản',      desc: 'Nhận biết chiêu trò lừa đảo phổ biến' },
  { to: '/emergency', icon: Bell,         color: 'bg-yellow-500', light: 'bg-yellow-50', title: 'Số khẩn cấp',            desc: '113, 114, 115 và số theo địa phương' },
  { to: '/travel',    icon: Map,          color: 'bg-emerald-500',light: 'bg-emerald-50',title: 'An toàn du lịch',        desc: 'Lộ trình + cảnh báo lệch tuyến + SOS' },
]

export default function HomePage() {
  return (
    <div className="space-y-10">

      {/* ── Hero ── */}
      <section className="text-center py-10 md:py-16">
        <div className="inline-flex bg-red-600 p-4 rounded-2xl mb-5 shadow-lg shadow-red-200">
          <Shield className="w-10 h-10 text-white" />
        </div>
        <h1 className="text-3xl md:text-5xl font-extrabold text-gray-900 mb-4 tracking-tight">
          Hệ thống <span className="text-red-600">Cảnh báo</span> Lừa đảo
        </h1>
        <p className="text-gray-500 text-base md:text-lg max-w-xl mx-auto mb-8 leading-relaxed">
          Kiểm tra tin nhắn nghi ngờ, tra cứu số điện thoại bị báo cáo và nhận cảnh báo an toàn khi đi du lịch.
        </p>

        {/* Quick check */}
        <div className="max-w-2xl mx-auto">
          <form onSubmit={e => {
            e.preventDefault()
            const q = (e.currentTarget.querySelector('input') as HTMLInputElement).value
            if (q.trim()) window.location.href = `/classify?q=${encodeURIComponent(q)}`
          }} className="flex gap-2 shadow-lg shadow-gray-200 rounded-2xl overflow-hidden border border-gray-200 bg-white">
            <input
              className="flex-1 px-5 py-4 text-sm outline-none placeholder-gray-400 bg-transparent"
              placeholder="Dán tin nhắn nghi ngờ vào đây để kiểm tra ngay..."
            />
            <button type="submit" className="bg-red-600 hover:bg-red-500 text-white font-semibold px-6 py-4 flex items-center gap-2 transition-colors shrink-0">
              <Search className="w-4 h-4" />
              <span className="hidden sm:inline">Kiểm tra</span>
            </button>
          </form>
          <p className="text-xs text-gray-400 mt-3">Không cần đăng nhập · Miễn phí · Bảo mật</p>
        </div>
      </section>

      {/* ── Features ── */}
      <section>
        <h2 className="text-xl font-bold text-gray-900 mb-5">Tính năng chính</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {features.map(({ to, icon: Icon, color, light, title, desc }) => (
            <Link key={to} to={to}
              className="card hover:shadow-md hover:border-gray-200 transition-all group flex items-start gap-4">
              <div className={`${light} p-3 rounded-xl shrink-0 group-hover:scale-110 transition-transform`}>
                <Icon className={`w-6 h-6 ${color.replace('bg-', 'text-')}`} />
              </div>
              <div className="flex-1 min-w-0">
                <h3 className="font-semibold text-gray-800 group-hover:text-red-600 transition-colors">{title}</h3>
                <p className="text-sm text-gray-500 mt-0.5">{desc}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-red-500 group-hover:translate-x-1 shrink-0 mt-1 transition-all" />
            </Link>
          ))}
        </div>
      </section>

      {/* ── Stats banner ── */}
      <section className="bg-red-600 rounded-2xl p-6 md:p-8 text-white">
        <div className="grid grid-cols-3 gap-4 text-center">
          {[
            { n: '12', label: 'Loại lừa đảo' },
            { n: '5', label: 'Tính năng' },
            { n: '24/7', label: 'Hỗ trợ' },
          ].map(({ n, label }) => (
            <div key={label}>
              <p className="text-3xl font-extrabold">{n}</p>
              <p className="text-sm text-red-100 mt-1">{label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Warning ── */}
      <section className="flex gap-4 bg-amber-50 border border-amber-200 rounded-2xl p-5">
        <AlertTriangle className="w-6 h-6 text-amber-500 shrink-0 mt-0.5" />
        <div>
          <p className="font-semibold text-amber-900">Lưu ý quan trọng</p>
          <p className="text-sm text-amber-800 mt-1 leading-relaxed">
            Kết quả phân tích chỉ mang tính tham khảo. Luôn xác minh trực tiếp với ngân hàng
            hoặc cơ quan công an trước khi thực hiện bất kỳ giao dịch nào.
          </p>
        </div>
      </section>
    </div>
  )
}
