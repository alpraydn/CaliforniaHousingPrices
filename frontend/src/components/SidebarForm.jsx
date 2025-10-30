import axios from 'axios'

function SidebarForm({
  markerPos,
  formData,
  setFormData,
  prediction,
  setPrediction,
  loading,
  setLoading,
  error,
  setError,
  isDark,
  onToggleTheme
}) {
  const handleInputChange = (field, value) =>
    setFormData(prev => ({ ...prev, [field]: value }))

  const handlePredict = async () => {
    if (!markerPos?.lat || !markerPos?.lng) { setError('Haritadan konum seçiniz.'); return }
    if (!formData.rooms || !formData.bedrooms || !formData.housing_median_age) {
      setError('Tüm alanları doldurunuz.'); return
    }
    setLoading(true); setError(null)
    try {
      const { data } = await axios.post(`${import.meta.env.VITE_API_BASE}/predict`, {
        data: {
          longitude: markerPos.lng,
          latitude: markerPos.lat,
          rooms: parseInt(formData.rooms),
          bedrooms: parseInt(formData.bedrooms),
          housing_median_age: parseInt(formData.housing_median_age)
        }
      })
      setPrediction(data.prediction)
    } catch (err) {
      setError(err.response?.data?.detail || 'Tahmin sırasında bir hata oluştu')
    } finally {
      setLoading(false)
    }
  }

  const handleReset = () => {
    setFormData({ rooms: '', bedrooms: '', housing_median_age: '' })
    setPrediction(null)
    setError(null)
  }

  const T = isDark
    ? {
      text: '#E8EAED', sub: '#B6BAC1',
      cardBg: '#2f313a', cardBr: '#424556',
      inputBg: '#1f2128', inputBr: '#3a3d4a', inputTx: '#E8EAED',
      primary: '#3B82F6', primaryTx: '#ffffff',
      secondary: '#6b7280', secondaryTx: '#ffffff',
      infoBg: 'rgba(59,130,246,0.12)', infoBr: '#3B82F6', infoTx: '#C7D2FE',
      errorBg: '#3b0d0d', errorBr: '#7f1d1d', errorTx: '#fecaca',
      successBg: '#0E2A1B', successBr: '#14532d', successTx: '#A7F3D0',
      shadow: '0 8px 18px rgba(0,0,0,.35)',
      divider: 'rgba(255,255,255,.06)'
    }
    : {
      text: '#111827', sub: '#4b5563',
      cardBg: '#ffffff', cardBr: '#e5e7eb',
      inputBg: '#f9fafb', inputBr: '#d1d5db', inputTx: '#111827',
      primary: '#2563eb', primaryTx: '#ffffff',
      secondary: '#6b7280', secondaryTx: '#ffffff',
      infoBg: '#e9f1ff', infoBr: '#93c5fd', infoTx: '#1e40af',
      errorBg: '#fef2f2', errorBr: '#fca5a5', errorTx: '#dc2626',
      successBg: '#eefaf3', successBr: '#bbf7d0', successTx: '#166534',
      shadow: '0 8px 18px rgba(17,24,39,.06)',
      divider: 'rgba(17,24,39,.06)'
    }

  const wrap = { padding: 20, color: T.text }
  const header = { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }
  const titleWrap = { display: 'flex', flexDirection: 'column' }
  const title = { fontSize: 20, fontWeight: 700, margin: 0 }
  const subtitle = { fontSize: 12, color: T.sub, marginTop: 4 }

  const card = {
    backgroundColor: T.cardBg, border: `1px solid ${T.cardBr}`,
    borderRadius: 12, padding: 16, marginBottom: 16, boxShadow: T.shadow
  }
  const sectionTitle = { fontSize: 14, fontWeight: 700, margin: '0 0 12px 0', color: T.text }
  const label = { display: 'block', fontSize: 12, fontWeight: 600, color: T.sub, marginBottom: 6 }
  const input = {
    width: '100%', padding: '10px 12px', fontSize: 14,
    backgroundColor: T.inputBg, border: `1px solid ${T.inputBr}`,
    color: T.inputTx, borderRadius: 8, outline: 'none'
  }
  const grid2 = { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }
  const divider = { height: 1, background: T.divider, margin: '12px 0' }

  return (
    <div style={wrap}>
      <style>{`
        .dm-switch__checkbox,
        .dm-switch__checkbox:focus,
        .dm-switch__checkbox:focus-visible {
          outline: none !important;
        }
        .dm-switch__checkbox:focus + .dm-switch__track,
        .dm-switch__checkbox:focus-visible + .dm-switch__track,
        .dm-switch__track:focus,
        .dm-switch__track:focus-visible {
          outline: none !important;
          box-shadow: none !important;
        }
      `}</style>

      <div style={header}>
        <div style={titleWrap}>
          <h2 style={title}>California Konut Fiyat Tahmini</h2>
        </div>

        <div className="dm-switch dm-switch--minimal">
          <input
            id="themeToggle"
            className="dm-switch__checkbox"
            type="checkbox"
            checked={isDark}
            onChange={onToggleTheme}
            aria-label="Tema değiştir"
          />
          <label htmlFor="themeToggle" className="dm-switch__track">
            <span className="dm-switch__icon dm-switch__icon--sun" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M12 4a1 1 0 0 1 1-1h0a1 1 0 1 1-2 0h1zM4.22 5.64a1 1 0 1 1 1.42-1.41l.01.01a1 1 0 1 1-1.43 1.4zM4 13a1 1 0 1 1 0-2h0a1 1 0 1 1 0 2zm1.64 8.14a1 1 0 1 1 1.41-1.41h0a1 1 0 1 1-1.41 1.41zM13 20a1 1 0 1 1-2 0h0a1 1 0 1 1 2 0zm8.36-1.86a1 1 0 1 1-1.41 1.41h0a1 1 0 1 1 1.41-1.41zM20 11a1 1 0 1 1 0 2h0a1 1 0 1 1 0-2zm-1.64-6.36a1 1 0 0 1 1.41 1.41h0a1 1 0 1 1-1.41-1.41zM12 8a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" />
              </svg>
            </span>
            <span className="dm-switch__icon dm-switch__icon--moon" aria-hidden="true">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
                <path d="M21 12.79A9 9 0 1 1 11.21 3a7 7 0 1 0 9.79 9.79z" />
              </svg>
            </span>
            <span className="dm-switch__knob" />
          </label>
        </div>
      </div>

      {/* Koordinatlar */}
      {!markerPos?.lat ? (
        <div style={{ ...card, background: T.infoBg, border: `1px solid ${T.infoBr}`, boxShadow: 'none' }}>
          <div style={{ fontSize: 14, color: T.infoTx }}>Haritadan bir konum seçiniz.</div>
        </div>
      ) : (
        <div style={card}>
          <div style={sectionTitle}>Koordinatlar</div>
          <div style={grid2}>
            <div>
              <label style={label}>Enlem (Lat)</label>
              <input type="text" value={markerPos.lat.toFixed(6)} readOnly style={input} />
            </div>
            <div>
              <label style={label}>Boylam (Lng)</label>
              <input type="text" value={markerPos.lng.toFixed(6)} readOnly style={input} />
            </div>
          </div>
        </div>
      )}

      {/* Ev Bilgileri */}
      <div style={card}>
        <div style={sectionTitle}>Ev Bilgileri</div>
        <div style={grid2}>
          <div>
            <label style={label}>Toplam Oda Sayısı</label>
            <input
              type="number" min="1"
              value={formData.rooms}
              onChange={e => handleInputChange('rooms', e.target.value)}
              disabled={!markerPos?.lat} style={input}
            />
          </div>
          <div>
            <label style={label}>Yatak Odası Sayısı</label>
            <input
              type="number" min="0"
              value={formData.bedrooms}
              onChange={e => handleInputChange('bedrooms', e.target.value)}
              disabled={!markerPos?.lat} style={input}
            />
          </div>
          <div>
            <label style={label}>Bina Yaşı (Yıl)</label>
            <input
              type="number" min="0"
              value={formData.housing_median_age}
              onChange={e => handleInputChange('housing_median_age', e.target.value)}
              disabled={!markerPos?.lat} style={input}
            />
          </div>
        </div>

        <div style={divider} />

        <div style={{ display: 'flex', gap: 12 }}>
          <button
            onClick={handlePredict}
            disabled={!markerPos?.lat || loading}
            style={{
              flex: 1, padding: '12px 14px',
              backgroundColor: (!markerPos?.lat || loading) ? '#9ca3af' : T.primary,
              color: T.primaryTx, border: 'none', borderRadius: 10,
              fontSize: 15, fontWeight: 700, cursor: (!markerPos?.lat || loading) ? 'not-allowed' : 'pointer'
            }}
          >
            {loading ? 'Tahmin ediliyor…' : 'Tahmin Et'}
          </button>

          <button
            onClick={handleReset}
            style={{
              padding: '12px 14px', backgroundColor: T.secondary,
              color: T.secondaryTx, border: 'none', borderRadius: 10,
              fontSize: 15, fontWeight: 700, minWidth: 96, cursor: 'pointer'
            }}
          >
            Sıfırla
          </button>
        </div>
      </div>

      {/* Hata / Sonuç Kartları */}
      {error && (
        <div style={{ ...card, background: T.errorBg, border: `1px solid ${T.errorBr}`, boxShadow: 'none', marginBottom: 16 }}>
          <div style={{ color: T.errorTx, fontSize: 14 }}>{error}</div>
        </div>
      )}

      {prediction != null && (
        <div style={{ ...card, background: T.successBg, border: `1px solid ${T.successBr}`, boxShadow: 'none' }}>
          <div style={{ fontSize: 14, fontWeight: 700, color: T.successTx, marginBottom: 6 }}>Fiyat Tahmini</div>
          <div style={{ fontSize: 30, fontWeight: 800, color: T.successTx, marginBottom: 6 }}>
            ${Math.trunc(Number(prediction)).toLocaleString('en-US')}
          </div>
          <div style={{ fontSize: 12, color: T.successTx, opacity: .9 }}>
            Seçilen konum ve girilen ev bilgilerine göre.
          </div>
        </div>
      )}
    </div>
  )
}

export default SidebarForm
