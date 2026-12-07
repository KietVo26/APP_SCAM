import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { MapContainer, TileLayer, Marker, Polyline, Circle, Popup, useMap } from 'react-leaflet'
import {
  Radio, AlertTriangle, ShieldCheck, MapPin, ExternalLink, RefreshCw, Clock, Navigation
} from 'lucide-react'
import { travelApi } from '../api/endpoints'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

delete (L.Icon.Default.prototype as any)._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
})

const makeLiveIcon = (danger: boolean) => L.divIcon({
  className: 'custom-live-gps',
  html: `<div style="width:20px;height:20px;background:${danger ? '#dc2626' : '#2563eb'};border:3px solid #fff;border-radius:50%;box-shadow:0 0 0 6px ${danger ? 'rgba(220,38,38,0.35)' : 'rgba(37,99,235,0.35)'};"></div>`,
  iconSize: [20, 20],
  iconAnchor: [10, 10],
})

function AutoFollowMap({ target, enabled }: { target?: [number, number] | null; enabled: boolean }) {
  const map = useMap()
  useEffect(() => {
    if (enabled && target) {
      map.panTo(target, { animate: true })
    }
  }, [target, enabled, map])
  return null
}

export default function LiveTrackPage() {
  const { id } = useParams<{ id: string }>()
  const [autoFollow, setAutoFollow] = useState(true)
  const [routeLine, setRouteLine] = useState<[number, number][]>([])

  const { data, isLoading, isError, dataUpdatedAt } = useQuery({
    queryKey: ['public-track', id],
    queryFn: () => travelApi.getPublicTrack(id!).then(r => r.data?.value ?? r.data),
    enabled: !!id,
    refetchInterval: (query) => {
      const status = (query.state.data as any)?.status
      return status === 1 ? 3000 : 10000
    },
  })

  // Vẽ tuyến đường chuẩn theo OSRM nếu có >= 2 điểm dừng
  useEffect(() => {
    const wps: any[] = data?.waypoints ?? []
    if (wps.length < 2) return
    let cancelled = false
    const coordStr = wps.map(w => `${w.longitude},${w.latitude}`).join(';')
    fetch(`https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=full&geometries=geojson`)
      .then(r => r.json())
      .then(res => {
        if (cancelled) return
        const coords = res?.routes?.[0]?.geometry?.coordinates
        if (coords) {
          setRouteLine(coords.map((c: [number, number]) => [c[1], c[0]]))
        } else {
          setRouteLine(wps.map(w => [w.latitude, w.longitude]))
        }
      })
      .catch(() => {
        if (!cancelled) setRouteLine(wps.map(w => [w.latitude, w.longitude]))
      })
    return () => { cancelled = true }
  }, [data?.routeId, data?.waypoints?.length])

  if (isLoading) {
    return (
      <div className="text-center py-20 text-gray-500">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto mb-3 text-red-600" />
        <p className="text-sm">Đang tải dữ liệu theo dõi trực tiếp...</p>
      </div>
    )
  }

  if (isError || !data) {
    return (
      <div className="max-w-md mx-auto text-center py-16 card">
        <AlertTriangle className="w-12 h-12 text-orange-500 mx-auto mb-3" />
        <h2 className="text-lg font-bold text-gray-900">Không tìm thấy lộ trình</h2>
        <p className="text-sm text-gray-500 mt-1 mb-4">Liên kết theo dõi không hợp lệ hoặc lộ trình đã bị xoá.</p>
        <Link to="/" className="btn-primary text-sm inline-flex">Về trang chủ</Link>
      </div>
    )
  }

  const isActive = data.status === 1
  const latest = data.latestLocation
  const trail: [number, number][] = (data.recentTrail ?? []).map((p: any) => [p.latitude, p.longitude])
  const waypoints: any[] = data.waypoints ?? []
  const isDanger = latest?.isDeviation || data.latestAlert?.alertType === 'SOS'
  const currentCenter: [number, number] = latest
    ? [latest.latitude, latest.longitude]
    : waypoints[0]
      ? [waypoints[0].latitude, waypoints[0].longitude]
      : [10.7769, 106.7009]

  const gmapsLatestUrl = latest
    ? `https://www.google.com/maps?q=${latest.latitude.toFixed(6)},${latest.longitude.toFixed(6)}`
    : null

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      {/* Banner trạng thái */}
      <div className={`rounded-2xl p-5 border-2 ${
        isDanger
          ? 'bg-red-50 border-red-400'
          : isActive
            ? 'bg-green-50 border-green-300'
            : 'bg-gray-50 border-gray-300'
      }`}>
        <div className="flex items-start justify-between flex-wrap gap-3">
          <div className="flex items-start gap-3">
            {isDanger ? (
              <AlertTriangle className="w-7 h-7 text-red-600 shrink-0 animate-bounce" />
            ) : isActive ? (
              <Radio className="w-7 h-7 text-green-600 shrink-0 animate-pulse" />
            ) : (
              <ShieldCheck className="w-7 h-7 text-gray-500 shrink-0" />
            )}
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-lg font-bold text-gray-900">
                  Theo dõi trực tiếp: {data.userFullName}
                </h1>
                <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${
                  isDanger
                    ? 'bg-red-600 text-white'
                    : isActive
                      ? 'bg-green-600 text-white'
                      : 'bg-gray-500 text-white'
                }`}>
                  {isDanger
                    ? (data.latestAlert?.alertType === 'SOS' ? '🆘 KHẨN CẤP SOS' : '⚠️ ĐANG LỆCH TUYẾN')
                    : isActive
                      ? '● Đang di chuyển'
                      : 'Đã kết thúc'}
                </span>
              </div>
              <p className="text-sm text-gray-700 mt-1">
                Lộ trình: <strong>{data.routeName}</strong>
              </p>
              {data.latestAlert && (
                <p className="text-xs text-red-700 font-medium mt-1">
                  Cảnh báo gần nhất: {data.latestAlert.message}
                </p>
              )}
            </div>
          </div>

          {gmapsLatestUrl && (
            <a
              href={gmapsLatestUrl}
              target="_blank"
              rel="noreferrer"
              className="btn-primary text-sm shrink-0"
            >
              <ExternalLink className="w-4 h-4" /> Mở Google Maps mới nhất
            </a>
          )}
        </div>
      </div>

      {/* Thông số GPS mới nhất */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="card p-3.5">
          <p className="text-xs text-gray-500 flex items-center gap-1"><MapPin className="w-3.5 h-3.5" /> Toạ độ hiện tại</p>
          <p className="text-sm font-bold text-gray-900 mt-1">
            {latest ? `${latest.latitude.toFixed(6)}, ${latest.longitude.toFixed(6)}` : 'Chưa có tín hiệu GPS'}
          </p>
        </div>
        <div className="card p-3.5">
          <p className="text-xs text-gray-500 flex items-center gap-1"><Navigation className="w-3.5 h-3.5" /> Khoảng cách so với tuyến</p>
          <p className={`text-sm font-bold mt-1 ${latest?.isDeviation ? 'text-red-600' : 'text-green-600'}`}>
            {latest ? `${Math.round(latest.distanceFromRoute)}m` : '--'}
            <span className="text-xs font-normal text-gray-400"> / ngưỡng {data.deviationThresholdMeters}m</span>
          </p>
        </div>
        <div className="card p-3.5">
          <p className="text-xs text-gray-500 flex items-center gap-1"><Clock className="w-3.5 h-3.5" /> Cập nhật tự động (3s)</p>
          <p className="text-sm font-bold text-gray-900 mt-1">
            {latest
              ? new Date(latest.recordedAt).toLocaleTimeString('vi-VN')
              : new Date(dataUpdatedAt).toLocaleTimeString('vi-VN')}
          </p>
        </div>
      </div>

      {/* Bản đồ Live */}
      <div className="card p-3 space-y-2">
        <div className="flex items-center justify-between px-1">
          <p className="text-xs text-gray-500">
            Đường xanh lá: lộ trình dự kiến · Đường xanh dương nét đứt: đường đã di chuyển
          </p>
          <label className="flex items-center gap-1.5 text-xs text-gray-700 cursor-pointer">
            <input
              type="checkbox"
              checked={autoFollow}
              onChange={e => setAutoFollow(e.target.checked)}
              className="accent-red-600"
            />
            Tự bám theo vị trí
          </label>
        </div>
        <div className="rounded-xl overflow-hidden border border-gray-200 h-[420px]">
          <MapContainer center={currentCenter} zoom={15} className="h-full w-full">
            <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <AutoFollowMap target={latest ? [latest.latitude, latest.longitude] : null} enabled={autoFollow} />

            {routeLine.length > 1 && (
              <Polyline positions={routeLine} color="#16a34a" weight={5} opacity={0.8} />
            )}

            {waypoints.map((wp: any, i: number) => (
              <Marker key={i} position={[wp.latitude, wp.longitude]}>
                <Popup>Điểm {i + 1}: {wp.name || 'Điểm dừng'}</Popup>
              </Marker>
            ))}

            {trail.length > 1 && (
              <Polyline positions={trail} color="#2563eb" weight={4} dashArray="6 6" />
            )}

            {latest && (
              <>
                <Marker position={[latest.latitude, latest.longitude]} icon={makeLiveIcon(!!isDanger)}>
                  <Popup>
                    <strong>{data.userFullName}</strong><br />
                    Cập nhật lúc {new Date(latest.recordedAt).toLocaleTimeString('vi-VN')}
                  </Popup>
                </Marker>
                <Circle
                  center={[latest.latitude, latest.longitude]}
                  radius={data.deviationThresholdMeters ?? 200}
                  pathOptions={{
                    color: isDanger ? '#dc2626' : '#2563eb',
                    fillColor: isDanger ? '#dc2626' : '#3b82f6',
                    fillOpacity: 0.12,
                  }}
                />
              </>
            )}
          </MapContainer>
        </div>
      </div>
    </div>
  )
}
