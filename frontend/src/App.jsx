import { useState } from 'react'
import MapView from './components/MapView'
import SidebarForm from './components/SidebarForm'

// California bounds
const CA_BOUNDS = {
  LAT_MIN: 32.0,
  LAT_MAX: 42.1,
  LON_MIN: -124.5,
  LON_MAX: -114.1
}

const initialFormState = {
  rooms: '',
  bedrooms: '',
  housing_median_age: ''
}

function App() {
  const [markerPos, setMarkerPos] = useState({ lat: null, lng: null })
  const [formData, setFormData] = useState(initialFormState)
  const [isDragging, setIsDragging] = useState(false)
  const [prediction, setPrediction] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Tema
  const [isDark, setIsDark] = useState(false)

  return (
    <div
      style={{
        position: 'relative',
        height: '100vh',
        width: '100vw',
        overflow: 'hidden',
        backgroundColor: isDark ? '#343541' : '#f3f4f6'
      }}
    >
      {/* Harita */}
      <div style={{ position: 'absolute', inset: 0 }}>
        <MapView
          markerPos={markerPos}
          setMarkerPos={setMarkerPos}
          isDragging={isDragging}
          setIsDragging={setIsDragging}
          setPrediction={setPrediction}
          bounds={CA_BOUNDS}
          isDark={isDark}
        />
      </div>

      {/* Sidebar */}
      <div
        style={{
          position: 'absolute',
          right: 16,
          top: 12,
          width: 360,
          maxWidth: '92vw',
          zIndex: 1000
        }}
      >
        <div
          style={{
            backgroundColor: isDark ? '#2b2d35' : '#ffffff',
            color: isDark ? '#E8EAED' : '#111827',
            borderRadius: 12,
            border: `1px solid ${isDark ? '#424556' : '#e5e7eb'}`,
            boxShadow: isDark
              ? '0 12px 30px rgba(0,0,0,0.45)'
              : '0 12px 30px rgba(0,0,0,0.18)',
            overflow: 'hidden'
          }}
        >
          <div
            style={{
              maxHeight: 'calc(100vh - 24px)',
              overflowY: 'auto'
            }}
          >
            <SidebarForm
              markerPos={markerPos}
              formData={formData}
              setFormData={setFormData}
              prediction={prediction}
              setPrediction={setPrediction}
              loading={loading}
              setLoading={setLoading}
              error={error}
              setError={setError}
              isDark={isDark}
              onToggleTheme={() => setIsDark(v => !v)}
            />
          </div>
        </div>
      </div>
    </div>
  )
}

export default App
