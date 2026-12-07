import { useState, useEffect, useRef, useCallback } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import {
  MapContainer, TileLayer, Marker, Polyline, Circle, Popup, useMap, useMapEvents
} from 'react-leaflet'
import {
  Map, Plus, Square, AlertTriangle, Radio, Loader2,
  Search, Navigation, ShieldCheck, Users, FlaskConical, X, Clock,
  CheckCircle, Phone, Mail, Trash2, UserPlus, MapPin, Play,
  ChevronRight, Zap, Share2
} from 'lucide-react'
import { travelApi, relativeApi } from '../api/endpoints'
import { isLoggedIn } from '../store/authStore'
import { Link } from 'react-router-dom'
import toast from 'react-hot-toast'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix leaflet default icon
delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const currentPosIcon = L.divIcon({
  className: '',
  html: `<div style="width:16px;height:16px;background:#2563eb;border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 5px rgba(37,99,235,0.3);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
})

const makeNumberedIcon = (n: number) => L.divIcon({
  className: '',
  html: `<div style="width:28px;height:28px;background:#dc2626;color:#fff;border:2px solid #fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,0.3)">${n}</div>`,
  iconSize: [28, 28],
  iconAnchor: [14, 14],
})

interface Waypoint { latitude: number; longitude: number; name?: string; order: number }
interface LatLng { lat: number; lng: number }

async function fetchOsrm(wps: Waypoint[]) {
  if (wps.length < 2) return null
  try {
    const str = wps.map(w => `${w.longitude},${w.latitude}`).join(';')
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${str}?overview=full&geometries=geojson`)
    if (!r.ok) return null
    const d = await r.json()
    const route = d?.routes?.[0]
    if (!route?.geometry?.coordinates) return null
    return {
      coords: route.geometry.coordinates.map((c: number[]) => [c[1], c[0]]) as [number, number][],
      distanceKm: Math.round((route.distance / 1000) * 10) / 10,
      durationMin: Math.round(route.duration / 60),
    }
  } catch { return null }
}

function MapController({ center, zoom, fitPoints }: { center?: [number, number] | null; zoom?: number; fitPoints?: [number, number][] }) {
  const map = useMap()
  useEffect(() => { if (center) map.flyTo(center, zoom ?? 14, { duration: 0.8 }) }, [center, zoom, map])
  useEffect(() => {
    if (fitPoints && fitPoints.length >= 2) {
      map.fitBounds(L.latLngBounds(fitPoints), { padding: [40, 40], maxZoom: 15 })
    }
  }, [fitPoints, map])
  return null
}

function MapClick({ enabled, onPick }: { enabled: boolean; onPick: (lat: number, lng: number) => void }) {
  useMapEvents({ click(e) { if (enabled) onPick(e.latlng.lat, e.latlng.lng) } })
  return null
}

const COUNTDOWN = 60

export default function TravelPage() {
  const qc = useQueryClient()
  const loggedIn = isLoggedIn()

  // Create form
  const [creating, setCreating] = useState(false)
  const [routeName, setRouteName] = useState('')
  const nameRef = useRef<HTMLInputElement>(null)
  const [notes, setNotes] = useState('')
  const [waypoints, setWaypoints] = useState<Waypoint[]>([])
  const [threshold, setThreshold] = useState(200)
  const [searchQ, setSearchQ] = useState('')
  const [searching, setSearching] = useState(false)
  const [searchResults, setSearchResults] = useState<any[]>([])
  const [createCenter, setCreateCenter] = useState<[number, number] | null>(null)
  const [createLine, setCreateLine] = useState<[number, number][]>([])
  const [routeMeta, setRouteMeta] = useState<{ distanceKm: number; durationMin: number } | null>(null)

  // Live tracking
  const [demoMode, setDemoMode] = useState(false)
  const [pos, setPos] = useState<LatLng | null>(null)
  const [trail, setTrail] = useState<[number, number][]>([])
  const [liveStatus, setLiveStatus] = useState<{ distanceMeters: number; isDeviating: boolean; consecutiveCount: number } | null>(null)
  const [activeLine, setActiveLine] = useState<[number, number][]>([])

  // Alert
  const [alert, setAlert] = useState<any>(null)
  const [countdown, setCountdown] = useState(COUNTDOWN)
  const autoSosFired = useRef(false)

  // Relative panel
  const [showAddRel, setShowAddRel] = useState(false)
  const [relForm, setRelForm] = useState({ name: '', phoneNumber: '', email: '', contactType: 'Family' })
  const [savingRel, setSavingRel] = useState(false)

  const watchRef = useRef<number | null>(null)

  // ── Queries ──
  const { data: activeRoute } = useQuery({
    queryKey: ['active-route'],
    queryFn: () => travelApi.getActive().then(r => r.data?.value ?? r.data),
    enabled: loggedIn,
    refetchInterval: 10000,
  })
  const { data: myRoutes } = useQuery({
    queryKey: ['my-routes'],
    queryFn: () => travelApi.getMyRoutes().then(r => r.data?.value ?? r.data),
    enabled: loggedIn,
  })
  const { data: relativesData, refetch: refetchRelatives } = useQuery({
    queryKey: ['relative-contacts'],
    queryFn: () => relativeApi.getAll().then(r => r.data?.value ?? r.data),
    enabled: loggedIn,
  })

  const relatives: any[] = Array.isArray(relativesData) ? relativesData : []
  const routes: any[] = Array.isArray(myRoutes) ? myRoutes : []
  const activeWps: Waypoint[] = activeRoute?.waypoints ?? []
  const activeBounds: [number, number][] = activeWps.map(w => [w.latitude, w.longitude])

  // ── Mutations ──
  const createMut = useMutation({
    mutationFn: (d: any) => travelApi.create(d),
    onSuccess: () => {
      toast.success('✅ Tạo lộ trình thành công!')
      qc.invalidateQueries({ queryKey: ['my-routes'] })
      setCreating(false); setWaypoints([]); setRouteName(''); setNotes(''); setCreateLine([]); setRouteMeta(null)
    },
    onError: () => toast.error('Lỗi tạo lộ trình'),
  })

  const startMut = useMutation({
    mutationFn: (id: string) => travelApi.start(id),
    onSuccess: () => {
      toast.success('🟢 Bắt đầu theo dõi lộ trình!')
      setTrail([]); setLiveStatus(null)
      qc.invalidateQueries({ queryKey: ['active-route'] })
      qc.invalidateQueries({ queryKey: ['my-routes'] })
    },
    onError: () => toast.error('Không thể bắt đầu lộ trình'),
  })

  const stopMut = useMutation({
    mutationFn: (id: string) => travelApi.stop(id),
    onSuccess: () => {
      toast.success('Đã dừng theo dõi')
      setDemoMode(false); setLiveStatus(null); setAlert(null)
      qc.invalidateQueries({ queryKey: ['active-route'] })
      qc.invalidateQueries({ queryKey: ['my-routes'] })
    },
  })

  const sosMut = useMutation({
    mutationFn: (id: string) => travelApi.sos(id),
    onSuccess: () => toast.success('🆘 Đã gửi SOS đến người thân!', { duration: 6000 }),
    onError: () => toast('🆘 SOS đã ghi nhận! Email/Telegram chưa cài đặt.', { icon: '⚠️', duration: 5000 }),
  })

  // ── Helpers ──
  const sendLocation = useCallback(async (routeId: string, lat: number, lng: number, accuracy = 15, speed: number | null = null) => {
    setPos({ lat, lng })
    setTrail(p => [...p.slice(-100), [lat, lng]])
    try {
      const res = await travelApi.reportLocation({ travelRouteId: routeId, latitude: lat, longitude: lng, accuracy, speed })
      const result = res.data?.value ?? res.data
      if (result) {
        setLiveStatus({ distanceMeters: result.currentDistanceMeters ?? 0, isDeviating: !!result.isDeviating, consecutiveCount: result.consecutiveDeviationCount ?? 0 })
        if (result.isDeviating) {
          setAlert((prev: any) => { if (!prev) { setCountdown(COUNTDOWN); autoSosFired.current = false } return result })
        }
      }
    } catch {}
  }, [])

  // GPS watch
  useEffect(() => {
    if (!activeRoute?.id || demoMode) {
      if (watchRef.current !== null) { navigator.geolocation.clearWatch(watchRef.current); watchRef.current = null }
      return
    }
    if (!navigator.geolocation) return
    const id = navigator.geolocation.watchPosition(
      p => sendLocation(activeRoute.id, p.coords.latitude, p.coords.longitude, p.coords.accuracy, p.coords.speed),
      () => toast.error('Không thể lấy GPS. Dùng "Giả lập" để test.'),
      { enableHighAccuracy: true, maximumAge: 10000, timeout: 10000 }
    )
    watchRef.current = id
    return () => { navigator.geolocation.clearWatch(id); watchRef.current = null }
  }, [activeRoute?.id, demoMode, sendLocation])

  // OSRM for create form
  useEffect(() => {
    if (waypoints.length < 2) { setCreateLine([]); setRouteMeta(null); return }
    let cancelled = false
    fetchOsrm(waypoints).then(r => {
      if (cancelled) return
      if (r) { setCreateLine(r.coords); setRouteMeta({ distanceKm: r.distanceKm, durationMin: r.durationMin }) }
      else { setCreateLine(waypoints.map(w => [w.latitude, w.longitude])); setRouteMeta(null) }
    })
    return () => { cancelled = true }
  }, [waypoints])

  // OSRM for active route
  useEffect(() => {
    const wps = activeRoute?.waypoints ?? []
    if (wps.length < 2) { setActiveLine([]); return }
    let cancelled = false
    fetchOsrm(wps).then(r => { if (!cancelled) setActiveLine(r ? r.coords : wps.map((w: Waypoint) => [w.latitude, w.longitude])) })
    return () => { cancelled = true }
  }, [activeRoute?.id])

  // Countdown timer
  useEffect(() => {
    if (!alert) return
    const t = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(t)
          if (!autoSosFired.current && activeRoute?.id) {
            autoSosFired.current = true
            if (relatives.length > 0) {
              sosMut.mutate(activeRoute.id)
              toast.error('⏰ Hết giờ! Đã tự động gửi SOS.', { duration: 6000 })
            } else {
              toast('⏰ Hết giờ! Chưa có người thân để báo.', { icon: '⚠️', duration: 5000 })
              setAlert(null)
            }
          }
          return 0
        }
        return prev - 1
      })
    }, 1000)
    return () => clearInterval(t)
  }, [alert, activeRoute?.id, relatives.length])

  async function respondAlert(action: 'ImOkay' | 'ChangeRoute') {
    setAlert(null); setCountdown(COUNTDOWN); autoSosFired.current = false
    if (alert?.alertId) {
      try {
        await travelApi.respondToAlert({ alertId: alert.alertId, action: action === 'ImOkay' ? 0 : 1 })
      } catch {}
    }
    toast.success(action === 'ImOkay' ? '✅ Đã xác nhận an toàn!' : '🗺️ Đã cập nhật lộ trình!')
  }

  async function searchPlace(e: React.FormEvent) {
    e.preventDefault()
    if (!searchQ.trim()) return
    setSearching(true)
    try {
      const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQ)}&countrycodes=vn&limit=5`)
      const d = await r.json()
      setSearchResults(Array.isArray(d) ? d : [])
      if (!d?.length) toast('Không tìm thấy địa điểm')
    } catch { toast.error('Lỗi tìm kiếm') }
    finally { setSearching(false) }
  }

  function addFromSearch(item: any) {
    const lat = parseFloat(item.lat), lng = parseFloat(item.lon)
    const name = item.display_name?.split(',').slice(0, 2).join(', ') || 'Điểm dừng'
    setWaypoints(p => [...p, { latitude: lat, longitude: lng, name, order: p.length + 1 }])
    setCreateCenter([lat, lng])
    setSearchResults([]); setSearchQ('')
  }

  function addCurrentLocation() {
    if (!navigator.geolocation) { toast.error('Trình duyệt không hỗ trợ GPS'); return }
    navigator.geolocation.getCurrentPosition(
      p => {
        setCreateCenter([p.coords.latitude, p.coords.longitude])
        setWaypoints(prev => [...prev, { latitude: p.coords.latitude, longitude: p.coords.longitude, name: 'Vị trí hiện tại', order: prev.length + 1 }])
        toast.success('Đã thêm vị trí hiện tại')
      },
      () => toast.error('Không thể lấy GPS')
    )
  }

  async function simulateDeviation() {
    if (!activeRoute?.id || !activeRoute?.waypoints?.length) return
    const base = activeRoute.waypoints[0]
    setDemoMode(true)
    toast('🧪 Giả lập lệch ~600m (3 tín hiệu)...', { icon: '🧪' })
    for (let i = 0; i < 3; i++) {
      await sendLocation(activeRoute.id, base.latitude + 0.005 + i * 0.0002, base.longitude + 0.004 + i * 0.0002, 10, 12)
    }
  }

  async function saveRelative(e: React.FormEvent) {
    e.preventDefault()
    if (!relForm.name.trim()) { toast.error('Vui lòng nhập tên'); return }
    setSavingRel(true)
    try {
      await relativeApi.create(relForm)
      toast.success('✅ Đã thêm người thân!')
      await refetchRelatives()
      setShowAddRel(false)
      setRelForm({ name: '', phoneNumber: '', email: '', contactType: 'Family' })
    } catch { toast.error('Lỗi thêm người thân') }
    finally { setSavingRel(false) }
  }

  async function deleteRelative(id: string) {
    try {
      await relativeApi.delete(id)
      toast.success('Đã xoá')
      refetchRelatives()
    } catch { toast.error('Lỗi xoá') }
  }

  if (!loggedIn) {
    return (
      <div className="text-center py-20">
        <div className="inline-flex bg-gray-100 p-5 rounded-2xl mb-4">
          <Map className="w-12 h-12 text-gray-400" />
        </div>
        <h2 className="text-xl font-bold text-gray-800 mb-2">Cần đăng nhập</h2>
        <p className="text-gray-500 mb-6">Đăng nhập để sử dụng tính năng lộ trình an toàn</p>
        <Link to="/login" className="btn-primary inline-flex">Đăng nhập ngay</Link>
      </div>
    )
  }

  const isTracking = !!activeRoute?.id

  return (
    <div className="space-y-6 pb-24">

      {/* ── Header ── */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Lộ trình an toàn</h1>
          <p className="text-gray-500 text-sm mt-0.5">Theo dõi GPS · Phát hiện lệch tuyến · Cảnh báo người thân</p>
        </div>
        {!creating && (
          <button onClick={() => setCreating(true)} className="btn-primary">
            <Plus className="w-4 h-4" /> Tạo lộ trình mới
          </button>
        )}
      </div>

      {/* ── Alert Modal ── */}
      {alert && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-[2000] p-4" onClick={e => e.target === e.currentTarget && respondAlert('ImOkay')}>
          <div className="bg-white rounded-3xl p-6 max-w-sm w-full shadow-2xl animate-bounce-once">
            {/* Icon */}
            <div className="flex justify-center mb-3">
              <div className="bg-red-100 p-4 rounded-full">
                <AlertTriangle className="w-10 h-10 text-red-600" />
              </div>
            </div>
            <h3 className="text-xl font-extrabold text-center text-gray-900 mb-1">Cảnh báo lệch lộ trình!</h3>
            <p className="text-sm text-gray-500 text-center mb-4">
              Bạn đang cách tuyến <span className="text-red-600 font-bold">{Math.round(alert.currentDistanceMeters ?? 0)}m</span>
              {' '}(ngưỡng {activeRoute?.deviationThresholdMeters ?? 200}m)
            </p>

            {/* Timer */}
            <div className="bg-red-50 border border-red-200 rounded-2xl p-3 mb-4">
              <div className="flex justify-between items-center mb-1.5">
                <span className="text-xs text-red-700 font-semibold flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  {relatives.length > 0 ? 'Tự động báo người thân sau:' : 'Tự đóng sau:'}
                </span>
                <span className={`text-lg font-extrabold ${countdown <= 10 ? 'text-red-600 animate-pulse' : 'text-gray-800'}`}>
                  {countdown}s
                </span>
              </div>
              <div className="bg-red-100 rounded-full h-2 overflow-hidden">
                <div className="bg-red-600 h-2 transition-all duration-1000 rounded-full" style={{ width: `${(countdown / COUNTDOWN) * 100}%` }} />
              </div>
              {relatives.length === 0 && (
                <p className="text-xs text-amber-600 mt-2 text-center">
                  ⚠️ Chưa có người thân — scroll xuống để thêm
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="space-y-2">
              <button onClick={() => respondAlert('ImOkay')} className="btn-primary w-full justify-center py-3 text-base">
                <CheckCircle className="w-5 h-5" /> Tôi ổn, tắt cảnh báo
              </button>
              <button onClick={() => respondAlert('ChangeRoute')} className="btn-secondary w-full justify-center py-2.5">
                🗺️ Đổi lộ trình mới
              </button>
              <button
                onClick={() => { respondAlert('ImOkay'); activeRoute?.id && sosMut.mutate(activeRoute.id) }}
                className="w-full bg-red-700 hover:bg-red-800 text-white font-bold py-3 rounded-xl flex items-center justify-center gap-2 transition-colors"
              >
                🆘 Gửi SOS khẩn cấp ngay
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Live Tracking: 2-column layout ── */}
      {isTracking && (
        <div className="card border-2 border-green-300 bg-green-50/30 p-0 overflow-hidden">
          {/* Top bar */}
          <div className="bg-green-600 text-white px-5 py-3 flex items-center justify-between flex-wrap gap-2">
            <div className="flex items-center gap-2.5">
              <Radio className="w-4 h-4 animate-pulse" />
              <span className="font-bold">{activeRoute.routeName}</span>
              <span className="text-green-200 text-xs">· {demoMode ? '🧪 Giả lập GPS' : '📡 GPS thật'}</span>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                onClick={() => {
                  const url = `${window.location.origin}/track/${activeRoute.id}`
                  navigator.clipboard.writeText(url)
                  toast.success('Đã sao chép link theo dõi trực tiếp cho người thân!')
                }}
                className="text-xs px-3 py-1.5 rounded-lg bg-blue-600 text-white font-semibold hover:bg-blue-700 border border-blue-400 flex items-center gap-1"
              >
                <Share2 className="w-3.5 h-3.5" /> Copy link Live
              </button>
              <button onClick={() => setDemoMode(d => !d)}
                className={`text-xs px-3 py-1.5 rounded-lg font-semibold border flex items-center gap-1 ${demoMode ? 'bg-white text-purple-700 border-white' : 'bg-green-700 text-white border-green-500 hover:bg-green-800'}`}>
                <FlaskConical className="w-3.5 h-3.5" />{demoMode ? 'Tắt giả lập' : 'Giả lập'}
              </button>
              <button onClick={simulateDeviation}
                className="text-xs px-3 py-1.5 rounded-lg bg-amber-400 text-amber-900 font-semibold hover:bg-amber-300 flex items-center gap-1">
                <Zap className="w-3.5 h-3.5" /> Test lệch
              </button>
              <button onClick={() => stopMut.mutate(activeRoute.id)}
                className="text-xs px-3 py-1.5 rounded-lg bg-white text-red-700 font-semibold hover:bg-red-50 flex items-center gap-1">
                <Square className="w-3.5 h-3.5" /> Dừng
              </button>
            </div>
          </div>

          {/* 2 columns */}
          <div className="flex flex-col lg:flex-row">
            {/* Map (60%) */}
            <div className="lg:w-[60%] h-[320px] lg:h-[480px] relative">
              <MapContainer
                center={activeBounds[0] ?? [10.7769, 106.7009]}
                zoom={14}
                className="h-full w-full"
              >
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  attribution='&copy; <a href="https://openstreetmap.org">OSM</a>' />
                <MapController fitPoints={activeBounds.length >= 2 ? activeBounds : undefined} />
                <MapClick enabled={demoMode} onPick={(lat, lng) => sendLocation(activeRoute.id, lat, lng, 10, 10)} />
                {activeLine.length > 1 && <Polyline positions={activeLine} color="#16a34a" weight={5} opacity={0.9} />}
                {activeWps.map((wp, i) => (
                  <Marker key={i} position={[wp.latitude, wp.longitude]} icon={makeNumberedIcon(i + 1)}>
                    <Popup><strong>Điểm {i + 1}</strong><br />{wp.name}</Popup>
                  </Marker>
                ))}
                {trail.length > 1 && <Polyline positions={trail} color="#3b82f6" weight={3} dashArray="5 5" />}
                {pos && (
                  <>
                    <Marker position={[pos.lat, pos.lng]} icon={currentPosIcon}>
                      <Popup>📍 Vị trí hiện tại</Popup>
                    </Marker>
                    <Circle center={[pos.lat, pos.lng]} radius={activeRoute.deviationThresholdMeters ?? 200}
                      pathOptions={{ color: liveStatus?.isDeviating ? '#dc2626' : '#2563eb', fillColor: liveStatus?.isDeviating ? '#dc2626' : '#3b82f6', fillOpacity: 0.1, weight: 2 }} />
                  </>
                )}
              </MapContainer>
              {demoMode && (
                <div className="absolute bottom-3 left-3 right-3 bg-purple-900/80 text-white text-xs rounded-lg px-3 py-2 backdrop-blur-sm">
                  💡 Click bất kỳ điểm nào trên bản đồ để di chuyển vị trí giả lập
                </div>
              )}
            </div>

            {/* Right panel (40%) */}
            <div className="lg:w-[40%] p-4 space-y-4 border-t lg:border-t-0 lg:border-l border-gray-200">

              {/* Status cards */}
              <div className="space-y-2">
                <div className={`rounded-xl p-3 flex items-center gap-3 ${liveStatus?.isDeviating ? 'bg-red-50 border border-red-200' : 'bg-green-50 border border-green-200'}`}>
                  {liveStatus?.isDeviating
                    ? <AlertTriangle className="w-6 h-6 text-red-500 shrink-0" />
                    : <ShieldCheck className="w-6 h-6 text-green-500 shrink-0" />}
                  <div>
                    <p className={`text-sm font-bold ${liveStatus?.isDeviating ? 'text-red-700' : 'text-green-700'}`}>
                      {liveStatus?.isDeviating ? 'Đang lệch tuyến!' : liveStatus ? 'Đang đi đúng tuyến' : 'Chờ tín hiệu GPS...'}
                    </p>
                    {liveStatus && (
                      <p className="text-xs text-gray-500">
                        Cách tuyến {Math.round(liveStatus.distanceMeters)}m / ngưỡng {activeRoute.deviationThresholdMeters}m
                        {!liveStatus.isDeviating && liveStatus.consecutiveCount > 0 && ` · ⚠️ ${liveStatus.consecutiveCount}/3 tín hiệu lệch`}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Waypoints list */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Các điểm dừng</p>
                <div className="space-y-1.5">
                  {activeWps.map((wp, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm">
                      <span className="w-6 h-6 bg-red-600 text-white rounded-full flex items-center justify-center text-xs font-bold shrink-0">{i + 1}</span>
                      <span className="text-gray-700 truncate">{wp.name || `${wp.latitude.toFixed(4)}, ${wp.longitude.toFixed(4)}`}</span>
                      {i < activeWps.length - 1 && <ChevronRight className="w-3 h-3 text-gray-300 shrink-0" />}
                    </div>
                  ))}
                </div>
              </div>

              {/* Relatives panel */}
              <div>
                <div className="flex items-center justify-between mb-2">
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Người thân khẩn cấp
                  </p>
                  <button onClick={() => setShowAddRel(s => !s)} className="text-xs text-red-600 hover:underline font-semibold flex items-center gap-1">
                    <UserPlus className="w-3.5 h-3.5" /> Thêm
                  </button>
                </div>

                {showAddRel && (
                  <form onSubmit={saveRelative} className="bg-gray-50 rounded-xl p-3 space-y-2 mb-2 border border-gray-200">
                    <input value={relForm.name} onChange={e => setRelForm(f => ({ ...f, name: e.target.value }))}
                      className="input text-sm py-2" placeholder="Họ tên *" required />
                    <input value={relForm.phoneNumber} onChange={e => setRelForm(f => ({ ...f, phoneNumber: e.target.value }))}
                      className="input text-sm py-2" placeholder="Số điện thoại" type="tel" />
                    <input value={relForm.email} onChange={e => setRelForm(f => ({ ...f, email: e.target.value }))}
                      className="input text-sm py-2" placeholder="Email (nhận SOS)" type="email" />
                    <div className="flex gap-2">
                      <button type="submit" disabled={savingRel} className="btn-primary text-xs py-1.5 flex-1 justify-center">
                        {savingRel ? <Loader2 className="w-3 h-3 animate-spin" /> : null} Lưu
                      </button>
                      <button type="button" onClick={() => setShowAddRel(false)} className="btn-secondary text-xs py-1.5">Huỷ</button>
                    </div>
                  </form>
                )}

                {relatives.length === 0 ? (
                  <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 text-center">
                    <p className="text-xs text-amber-700 font-medium">Chưa có người thân</p>
                    <p className="text-xs text-amber-600 mt-0.5">Thêm để nhận cảnh báo SOS tự động</p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {relatives.map((r: any) => (
                      <div key={r.id} className="flex items-center gap-2 bg-white rounded-lg px-3 py-2 border border-gray-100">
                        <div className="w-8 h-8 bg-red-100 rounded-full flex items-center justify-center shrink-0">
                          <span className="text-red-600 font-bold text-xs">{r.name?.[0]?.toUpperCase()}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-800 truncate">{r.name}</p>
                          <div className="flex items-center gap-2 mt-0.5">
                            {r.phoneNumber && <span className="text-xs text-gray-400 flex items-center gap-0.5"><Phone className="w-3 h-3" />{r.phoneNumber}</span>}
                            {r.email && <span className="text-xs text-gray-400 flex items-center gap-0.5"><Mail className="w-3 h-3" />{r.email.split('@')[0]}</span>}
                          </div>
                        </div>
                        <button onClick={() => deleteRelative(r.id)} className="text-gray-300 hover:text-red-500 transition-colors">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Create Form ── */}
      {creating && (
        <div className="card border-2 border-red-200 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-lg text-gray-800">Tạo lộ trình mới</h3>
            <button onClick={() => { setCreating(false); setWaypoints([]) }} className="text-gray-400 hover:text-gray-600 p-1">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <input ref={nameRef} value={routeName} onChange={e => setRouteName(e.target.value)} className="input" placeholder="Tên lộ trình * (VD: Nhà → Trường ĐH)" />
            <input value={notes} onChange={e => setNotes(e.target.value)} className="input" placeholder="Ghi chú (VD: Xe buýt tuyến 08)" />
          </div>

          <div>
            <div className="flex justify-between text-sm text-gray-600 mb-1">
              <span>Ngưỡng lệch cho phép:</span>
              <strong className="text-red-600">{threshold}m</strong>
            </div>
            <input type="range" min={50} max={1000} step={50} value={threshold} onChange={e => setThreshold(+e.target.value)} className="w-full accent-red-600" />
          </div>

          {/* Search */}
          <div className="space-y-2">
            <div className="flex gap-2 flex-wrap">
              <form onSubmit={searchPlace} className="flex-1 flex gap-2 min-w-[200px]">
                <input value={searchQ} onChange={e => setSearchQ(e.target.value)} className="input flex-1 text-sm" placeholder="Tìm địa điểm (VD: Hồ Gươm, Chợ Bến Thành...)" />
                <button type="submit" disabled={searching} className="btn-secondary text-sm shrink-0">
                  {searching ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />} Tìm
                </button>
              </form>
              <button onClick={addCurrentLocation} className="btn-secondary text-sm shrink-0">
                <Navigation className="w-4 h-4 text-blue-600" /> Vị trí tôi
              </button>
            </div>
            {searchResults.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl divide-y max-h-44 overflow-y-auto shadow-sm">
                {searchResults.map((item, i) => (
                  <button key={i} onClick={() => addFromSearch(item)}
                    className="w-full text-left px-3 py-2.5 text-xs hover:bg-red-50 text-gray-700 flex justify-between gap-2">
                    <span className="truncate">{item.display_name}</span>
                    <span className="text-red-600 font-bold shrink-0">+ Thêm</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Map + meta */}
          <div>
            <div className="flex items-center justify-between mb-2 flex-wrap gap-2">
              <p className="text-sm text-gray-600">
                Click bản đồ để thêm điểm dừng <span className="font-semibold text-red-600">({waypoints.length} điểm)</span>
              </p>
              {routeMeta && (
                <span className="text-xs bg-blue-50 text-blue-700 font-semibold px-2.5 py-1 rounded-full">
                  🛣️ {routeMeta.distanceKm}km · ~{routeMeta.durationMin}p
                </span>
              )}
            </div>
            <div className="rounded-xl overflow-hidden border border-gray-200 h-72">
              <MapContainer center={[10.7769, 106.7009]} zoom={12} className="h-full w-full">
                <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
                <MapController center={createCenter} zoom={14} />
                <MapClick enabled={true} onPick={(lat, lng) => setWaypoints(p => [...p, { latitude: lat, longitude: lng, name: `Điểm ${p.length + 1}`, order: p.length + 1 }])} />
                {waypoints.map((wp, i) => (
                  <Marker key={i} position={[wp.latitude, wp.longitude]} icon={makeNumberedIcon(i + 1)}>
                    <Popup>{wp.name}</Popup>
                  </Marker>
                ))}
                {createLine.length > 1 && <Polyline positions={createLine} color="#dc2626" weight={4} />}
              </MapContainer>
            </div>
          </div>

          {/* Waypoint list */}
          {waypoints.length > 0 && (
            <div className="bg-gray-50 rounded-xl p-3 max-h-36 overflow-y-auto space-y-1.5">
              {waypoints.map((wp, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-5 h-5 bg-red-600 text-white rounded-full text-xs flex items-center justify-center font-bold shrink-0">{i + 1}</span>
                  <span className="text-sm text-gray-700 truncate flex-1">{wp.name}</span>
                  <button onClick={() => setWaypoints(p => p.filter((_, j) => j !== i))} className="text-gray-300 hover:text-red-500">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}

          <div className="flex gap-3 pt-1">
            <button onClick={() => { setCreating(false); setWaypoints([]) }} className="btn-secondary flex-1 justify-center">Huỷ</button>
            <button onClick={() => {
              if (!routeName.trim()) { toast.error('Vui lòng nhập tên lộ trình!'); nameRef.current?.focus(); return }
              if (waypoints.length < 2) { toast.error('Chọn ít nhất 2 điểm dừng!'); return }
              createMut.mutate({ routeName: routeName.trim(), notes: notes || undefined, waypoints, deviationThresholdMeters: threshold })
            }} disabled={createMut.isPending} className="btn-primary flex-1 justify-center">
              {createMut.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Lưu lộ trình
            </button>
          </div>
        </div>
      )}

      {/* ── Route list ── */}
      <div>
        <h2 className="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
          <MapPin className="w-4 h-4 text-red-500" /> Lộ trình của tôi
          <span className="text-xs text-gray-400 font-normal">({routes.length})</span>
        </h2>

        {routes.length === 0 ? (
          <div className="text-center py-14 text-gray-400">
            <Map className="w-14 h-14 mx-auto mb-3 opacity-20" />
            <p className="font-medium">Chưa có lộ trình nào</p>
            <p className="text-sm mt-1">Tạo lộ trình để bắt đầu theo dõi an toàn</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {routes.map((r: any) => {
              const isActive = activeRoute?.id === r.id
              const statusMap: Record<number, { label: string; color: string; dot: string }> = {
                0: { label: 'Lên kế hoạch', color: 'bg-blue-100 text-blue-700', dot: 'bg-blue-500' },
                1: { label: 'Đang theo dõi', color: 'bg-green-100 text-green-700', dot: 'bg-green-500' },
                3: { label: 'Hoàn thành', color: 'bg-gray-100 text-gray-500', dot: 'bg-gray-400' },
                4: { label: 'Đã huỷ', color: 'bg-gray-100 text-gray-400', dot: 'bg-gray-300' },
              }
              const st = statusMap[r.status] ?? statusMap[0]
              return (
                <div key={r.id} className={`card flex flex-col gap-3 hover:shadow-md transition-all ${isActive ? 'border-2 border-green-400' : ''}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-gray-800 truncate">{r.routeName}</p>
                      {r.notes && <p className="text-xs text-gray-400 mt-0.5 truncate">{r.notes}</p>}
                    </div>
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold shrink-0 ${st.color}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dot}`} />
                      {st.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 text-xs text-gray-500">
                    <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{r.waypoints?.length ?? 0} điểm</span>
                    <span className="flex items-center gap-1"><Navigation className="w-3 h-3" />Ngưỡng {r.deviationThresholdMeters}m</span>
                  </div>

                  <div className="flex gap-2 mt-auto pt-1">
                    {r.status === 0 && !isTracking && (
                      <button onClick={() => startMut.mutate(r.id)} disabled={startMut.isPending} className="btn-primary flex-1 justify-center text-sm py-2">
                        {startMut.isPending ? <Loader2 className="w-3 h-3 animate-spin" /> : <Play className="w-3 h-3" />} Bắt đầu
                      </button>
                    )}
                    {isActive && (
                      <button onClick={() => stopMut.mutate(r.id)} className="btn-secondary flex-1 justify-center text-sm py-2">
                        <Square className="w-3 h-3" /> Dừng
                      </button>
                    )}
                    {r.status === 1 && !isActive && (
                      <span className="text-xs text-green-600 font-semibold flex-1 text-center py-2">Đang theo dõi ở tab khác</span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {/* ── Floating SOS (chỉ hiện khi đang tracking) ── */}
      {isTracking && (
        <div className="fixed bottom-6 right-6 z-[1500]">
          <button
            onClick={() => sosMut.mutate(activeRoute.id)}
            className="bg-red-600 hover:bg-red-700 active:scale-95 text-white font-extrabold text-sm px-5 py-3.5 rounded-2xl shadow-2xl shadow-red-400 flex items-center gap-2 transition-all"
          >
            🆘 <span>SOS</span>
          </button>
        </div>
      )}
    </div>
  )
}
