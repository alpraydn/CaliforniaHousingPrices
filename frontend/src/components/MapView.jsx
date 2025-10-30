import { MapContainer, TileLayer, Marker, useMapEvents, GeoJSON, Pane } from 'react-leaflet'
import { useState, useCallback, useEffect, useRef, useMemo } from 'react'
import 'leaflet/dist/leaflet.css'
import L from 'leaflet'

delete L.Icon.Default.prototype._getIconUrl
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
})

const inBoundsBox = (pos, bounds) =>
  pos.lat >= bounds.LAT_MIN && pos.lat <= bounds.LAT_MAX &&
  pos.lng >= bounds.LON_MIN && pos.lng <= bounds.LON_MAX

const pointOnSegment = (px, py, x1, y1, x2, y2, eps = 1e-9) => {
  const cross = (y2 - y1) * (px - x1) - (py - y1) * (x2 - x1)
  if (Math.abs(cross) > eps) return false
  const dot = (px - x1) * (px - x2) + (py - y1) * (py - y2)
  return dot <= eps
}

const pointInRing = (lng, lat, ring) => {
  let inside = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i]; const [xj, yj] = ring[j]
    if (pointOnSegment(lng, lat, xi, yi, xj, yj)) return true
    const intersect = ((yi > lat) !== (yj > lat)) && (lng < (xj - xi) * (lat - yi) / (yj - yi + 0.0) + xi)
    if (intersect) inside = !inside
  }
  return inside
}

const pointInPolygonGeoJSON = (lat, lng, geometry) => {
  if (!geometry) return false
  const testPolygon = (coords) => {
    const outer = coords[0]
    if (!pointInRing(lng, lat, outer)) return false
    for (let r = 1; r < coords.length; r++) if (pointInRing(lng, lat, coords[r])) return false
    return true
  }
  switch (geometry.type) {
    case 'Polygon': return testPolygon(geometry.coordinates)
    case 'MultiPolygon': for (const poly of geometry.coordinates) if (testPolygon(poly)) return true; return false
    default: return false
  }
}

const pointInFeature = (lat, lng, featureLike) => {
  if (!featureLike) return false
  if (featureLike.type === 'Feature') return pointInPolygonGeoJSON(lat, lng, featureLike.geometry)
  if (featureLike.type === 'FeatureCollection') {
    for (const f of (featureLike.features || [])) if (pointInPolygonGeoJSON(lat, lng, f.geometry)) return true
    return false
  }
  if (featureLike.type === 'Polygon' || featureLike.type === 'MultiPolygon') return pointInPolygonGeoJSON(lat, lng, featureLike)
  return false
}

// Marker
const makeHouseIcon = (hex = '#EF4444', houseYOffset = -3) => {
  const html = `
    <svg width="34" height="42" viewBox="0 0 34 42" xmlns="http://www.w3.org/2000/svg" style="display:block">
      <defs>
        <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="1.5" stdDeviation="1.6" flood-color="rgba(0,0,0,0.35)" />
        </filter>
      </defs>
      <path d="M17 2c-7 0-13 6-13 13 0 9.5 13 25 13 25s13-15.5 13-25C30 8 24 2 17 2z"
            fill="${hex}" stroke="#ffffff" stroke-width="2" filter="url(#shadow)"/>
      <g transform="translate(0, ${houseYOffset})">
        <path d="M10 22 L17 16 L24 22 V29 H20 V25 H14 V29 H10 Z" fill="#ffffff" />
      </g>
    </svg>
  `
  return L.divIcon({
    className: 'house-pin',
    html,
    iconSize: [34, 42],
    iconAnchor: [17, 42],
    popupAnchor: [0, -36],
  })
}

function MapClickHandler({ onMapClick }) {
  useMapEvents({ click(e) { onMapClick(e.latlng) } })
  return null
}

function MapView({
  markerPos,
  setMarkerPos,
  isDragging,
  setIsDragging,
  setPrediction,
  bounds,
  isDark,
}) {
  const [showOutOfBoundsWarning, setShowOutOfBoundsWarning] = useState(false)
  const [warningText, setWarningText] = useState('California sınırının dışında konum seçemezsiniz!')
  const [caGeoJson, setCaGeoJson] = useState(null)

  const lastValidRef = useRef(null)
  const warnTimeoutRef = useRef(null)
  const suppressClickRef = useRef(false)

  const SOFT_DARK_FILTER = 'invert(0.88) hue-rotate(180deg) saturate(0.58) brightness(0.96) contrast(1.03)'

  useEffect(() => {
    let cancelled = false
    fetch('/california.geojson')
      .then(r => r.json())
      .then(d => { if (!cancelled) setCaGeoJson(d) })
      .catch(() => { if (!cancelled) setCaGeoJson(null) })
    return () => { cancelled = true }
  }, [])

  const isInside = useCallback((lat, lng) => {
    if (caGeoJson) {
      try { return pointInFeature(lat, lng, caGeoJson) }
      catch { return inBoundsBox({ lat, lng }, bounds) }
    }
    return inBoundsBox({ lat, lng }, bounds)
  }, [caGeoJson, bounds])

  const warn = (msg) => {
    if (msg) setWarningText(msg)
    setShowOutOfBoundsWarning(true)
    if (warnTimeoutRef.current) clearTimeout(warnTimeoutRef.current)
    warnTimeoutRef.current = setTimeout(() => setShowOutOfBoundsWarning(false), 1800)
  }

  const handleMapClick = useCallback((latlng) => {
    if (isDragging || suppressClickRef.current) {
      suppressClickRef.current = false
      return
    }
    const pos = { lat: latlng.lat, lng: latlng.lng }
    if (isInside(pos.lat, pos.lng)) {
      setMarkerPos(pos); lastValidRef.current = pos; setPrediction(null)
    } else {
      warn('California sınırının dışında konum seçemezsiniz!')
    }
  }, [isDragging, isInside, setMarkerPos, setPrediction])

  const handleMarkerDragStart = useCallback(() => {
    setIsDragging(true)
    suppressClickRef.current = true
    if (markerPos?.lat && markerPos?.lng) lastValidRef.current = { lat: markerPos.lat, lng: markerPos.lng }
  }, [setIsDragging, markerPos])

  const handleMarkerDrag = useCallback((e) => {
    const ll = e.target.getLatLng()
    const pos = { lat: ll.lat, lng: ll.lng }
    if (isInside(pos.lat, pos.lng)) { setMarkerPos(pos); lastValidRef.current = pos }
    else if (lastValidRef.current) { e.target.setLatLng(lastValidRef.current) }
  }, [isInside, setMarkerPos])

  const handleMarkerDragEnd = useCallback((e) => {
    setIsDragging(false)
    const ll = e.target.getLatLng()
    const pos = { lat: ll.lat, lng: ll.lng }
    if (!isInside(pos.lat, pos.lng) && lastValidRef.current) setMarkerPos(lastValidRef.current)
    suppressClickRef.current = true
    setTimeout(() => { suppressClickRef.current = false }, 120)
  }, [isInside, setMarkerPos, setIsDragging])

  const center = [34.05, -118.24]
  const zoom = 6
  const maxBounds = [[bounds.LAT_MIN, bounds.LON_MIN], [bounds.LAT_MAX, bounds.LON_MAX]]

  const tileFilterCSS = isDark
    ? `.soft-dark-map.leaflet-container{background:#343541}.soft-dark-map .leaflet-tile-pane{filter:${SOFT_DARK_FILTER}}`
    : `.soft-dark-map.leaflet-container{background:#f3f4f6}.soft-dark-map .leaflet-tile-pane{filter:none!important}`

  const houseIcon = useMemo(() => makeHouseIcon('#EF4444'), [])

  return (
    <div style={{ position: 'relative', height: '100%' }}>
      <style dangerouslySetInnerHTML={{ __html: tileFilterCSS }} />
      <MapContainer
        center={center}
        zoom={zoom}
        style={{ height: '100vh', width: '100%' }}
        maxBounds={maxBounds}
        maxBoundsViscosity={1.0}
        minZoom={6}
        scrollWheelZoom={true}
        preferCanvas={true}
        keyboard={false}
        tabIndex={-1}
        className="soft-dark-map"
      >
        <TileLayer
          attribution='&copy; OpenStreetMap contributors, &copy; CARTO'
          url="https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png"
          subdomains={['a', 'b', 'c', 'd']}
          noWrap={true}
        />

        {caGeoJson && (
          <Pane name="boundary-pane" style={{ zIndex: 450 }}>
            <GeoJSON
              data={caGeoJson}
              style={{
                color: isDark ? '#93c5fd' : '#1d4ed8',
                weight: 2, dashArray: '4 4',
                fillColor: isDark ? '#93c5fd' : '#1d4ed8',
                fillOpacity: isDark ? 0.06 : 0.05
              }}
            />
          </Pane>
        )}

        <MapClickHandler onMapClick={handleMapClick} />

        {markerPos.lat && markerPos.lng && (
          <Marker
            position={[markerPos.lat, markerPos.lng]}
            draggable={true}
            icon={houseIcon}
            eventHandlers={{ dragstart: handleMarkerDragStart, drag: handleMarkerDrag, dragend: handleMarkerDragEnd }}
          />
        )}
      </MapContainer>

      {showOutOfBoundsWarning && (
        <div style={{
          position: 'absolute', top: 16, left: 16,
          background: '#ef4444', color: 'white',
          padding: '8px 12px', borderRadius: 8,
          boxShadow: '0 4px 12px rgba(0,0,0,0.3)', zIndex: 1000
        }}>
          {warningText}
        </div>
      )}
    </div>
  )
}

export default MapView
