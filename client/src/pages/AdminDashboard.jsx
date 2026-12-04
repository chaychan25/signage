import React, { useEffect, useState, useRef } from 'react';
import { io } from 'socket.io-client';
import {
  Monitor,
  Image as ImageIcon,
  ListVideo,
  MapPin,
  Plus,
  Trash2,
  ExternalLink,
  RotateCw,
  Wifi,
  Upload,
} from 'lucide-react';

export default function AdminDashboard() {
  const [db, setDb] = useState({ screens: [], media: [], playlists: [], floorplans: [] });
  const [netInfo, setNetInfo] = useState({ port: 3001, addresses: [] });
  const [tab, setTab] = useState('screens');

  // Forms
  const [newScreenName, setNewScreenName] = useState('');
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newFloorplanName, setNewFloorplanName] = useState('');
  const [selectedFloorplanId, setSelectedFloorplanId] = useState(null);
  const [pinForm, setPinForm] = useState({ label: 'จุดที่ 1', description: '', color: '#ef4444' });

  const mediaInputRef = useRef(null);
  const fpInputRef = useRef(null);

  useEffect(() => {
    fetch('/api/network-info')
      .then((r) => r.json())
      .then(setNetInfo)
      .catch(() => {});

    const socket = io();
    socket.emit('admin-join');
    socket.on('state-updated', (newState) => {
      setDb(newState);
      if (newState.floorplans.length > 0 && !selectedFloorplanId) {
        setSelectedFloorplanId(newState.floorplans[0].id);
      }
    });

    return () => socket.disconnect();
  }, []);

  const addScreen = async () => {
    if (!newScreenName.trim()) return;
    await fetch('/api/screens', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newScreenName }),
    });
    setNewScreenName('');
  };

  const updateScreen = async (id, patch) => {
    await fetch(`/api/screens/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  };

  const deleteScreen = async (id) => {
    await fetch(`/api/screens/${id}`, { method: 'DELETE' });
  };

  const uploadMedia = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append('file', file);
    await fetch('/api/media', { method: 'POST', body: form });
    e.target.value = '';
  };

  const deleteMedia = async (id) => {
    await fetch(`/api/media/${id}`, { method: 'DELETE' });
  };

  const addPlaylist = async () => {
    if (!newPlaylistName.trim()) return;
    await fetch('/api/playlists', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: newPlaylistName, items: [] }),
    });
    setNewPlaylistName('');
  };

  const updatePlaylist = async (id, patch) => {
    await fetch(`/api/playlists/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
    });
  };

  const deletePlaylist = async (id) => {
    await fetch(`/api/playlists/${id}`, { method: 'DELETE' });
  };

  const uploadFloorplan = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const form = new FormData();
    form.append('image', file);
    form.append('name', newFloorplanName.trim() || file.name);
    const res = await fetch('/api/floorplans', { method: 'POST', body: form });
    const created = await res.json();
    setSelectedFloorplanId(created.id);
    setNewFloorplanName('');
    e.target.value = '';
  };

  const deleteFloorplan = async (id) => {
    await fetch(`/api/floorplans/${id}`, { method: 'DELETE' });
    if (selectedFloorplanId === id) setSelectedFloorplanId(null);
  };

  const handleMapClick = async (e, fp) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * 100;
    const newPin = {
      id: `pin-${Date.now()}`,
      x: Number(x.toFixed(2)),
      y: Number(y.toFixed(2)),
      label: pinForm.label || 'Point',
      description: pinForm.description || '',
      color: pinForm.color || '#ef4444',
    };
    await fetch(`/api/floorplans/${fp.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pins: [...fp.pins, newPin] }),
    });
  };

  const removePin = async (fp, pinId) => {
    await fetch(`/api/floorplans/${fp.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pins: fp.pins.filter((p) => p.id !== pinId) }),
    });
  };

  const activeFp = db.floorplans.find((f) => f.id === selectedFloorplanId) || db.floorplans[0];

  return (
    <div style={{ maxWidth: 1200, margin: '0 auto', padding: '24px 20px' }}>
      {/* Header */}
      <header style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 16, marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>Digital Signage CMS</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            จัดการหน้าจอ สื่อ แผนผัง และส่งข้อมูลแบบ Real-time ผ่าน LAN / Wi-Fi / Internet
          </p>
        </div>
        <div className="card" style={{ padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 13 }}>
          <Wifi size={16} color="#22c55e" />
          <div>
            <div style={{ fontWeight: 600 }}>Player URL (LAN / Wi-Fi):</div>
            <div style={{ color: 'var(--text-muted)' }}>
              {netInfo.addresses.length > 0
                ? netInfo.addresses.map((a) => `http://${a.address}:${window.location.port || netInfo.port}/player/screen-1`).join(' | ')
                : `${window.location.origin}/player/screen-1`}
            </div>
          </div>
        </div>
      </header>

      {/* Tabs */}
      <nav style={{ display: 'flex', gap: 8, marginBottom: 24, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>
        {[
          { id: 'screens', label: 'หน้าจอ (Screens)', icon: Monitor },
          { id: 'media', label: 'คลังสื่อ (Media)', icon: ImageIcon },
          { id: 'playlists', label: 'รายการเล่น (Playlists)', icon: ListVideo },
          { id: 'floorplans', label: 'ผังแต่ละจุด (Floor Plans)', icon: MapPin },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`btn ${active ? 'btn-primary' : 'btn-secondary'}`}
            >
              <Icon size={16} />
              {t.label}
            </button>
          );
        })}
      </nav>

      {/* TAB 1: SCREENS */}
      {tab === 'screens' && (
        <div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
            <input
              placeholder="ชื่อหน้าจอใหม่ (เช่น จอหน้าร้าน, จอชั้น 2)"
              value={newScreenName}
              onChange={(e) => setNewScreenName(e.target.value)}
              style={{ flex: 1, maxWidth: 360 }}
            />
            <button className="btn btn-primary" onClick={addScreen}>
              <Plus size={16} /> เพิ่มหน้าจอ
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: 16 }}>
            {db.screens.map((screen) => (
              <div key={screen.id} className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <span
                      style={{
                        width: 10,
                        height: 10,
                        borderRadius: '50%',
                        background: screen.online ? 'var(--success)' : 'var(--text-muted)',
                      }}
                    />
                    <strong style={{ fontSize: 16 }}>{screen.name}</strong>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>({screen.id})</span>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <a
                      href={`/player/${screen.id}`}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-secondary"
                      style={{ padding: '6px 10px', textDecoration: 'none' }}
                      title="เปิดหน้าจอ Player"
                    >
                      <ExternalLink size={14} /> เปิดจอ
                    </a>
                    <button className="btn btn-danger" style={{ padding: '6px 10px' }} onClick={() => deleteScreen(screen.id)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      <RotateCw size={12} style={{ verticalAlign: 'middle' }} /> การหมุนหน้าจอ
                    </label>
                    <select
                      value={screen.orientation}
                      onChange={(e) => updateScreen(screen.id, { orientation: Number(e.target.value) })}
                      style={{ width: '100%' }}
                    >
                      <option value={0}>0° (แนวนอนปกติ)</option>
                      <option value={90}>90° (แนวตั้ง)</option>
                      <option value={180}>180° (แนวนอนกลับหัว)</option>
                      <option value={270}>270° (แนวตั้งกลับด้าน)</option>
                    </select>
                  </div>

                  <div>
                    <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      โหมดแสดงผล
                    </label>
                    <select
                      value={screen.mode}
                      onChange={(e) => updateScreen(screen.id, { mode: e.target.value })}
                      style={{ width: '100%' }}
                    >
                      <option value="playlist">เล่น Playlist (สื่อ)</option>
                      <option value="floorplan">แสดงผัง (Floor Plan)</option>
                    </select>
                  </div>
                </div>

                {screen.mode === 'playlist' ? (
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      เลือก Playlist
                    </label>
                    <select
                      value={screen.playlistId || ''}
                      onChange={(e) => updateScreen(screen.id, { playlistId: e.target.value || null })}
                      style={{ width: '100%' }}
                    >
                      <option value="">-- ยังไม่เลือก --</option>
                      {db.playlists.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                      เลือกผัง (Floor Plan)
                    </label>
                    <select
                      value={screen.floorplanId || ''}
                      onChange={(e) => updateScreen(screen.id, { floorplanId: e.target.value || null })}
                      style={{ width: '100%' }}
                    >
                      <option value="">-- ยังไม่เลือก --</option>
                      {db.floorplans.map((f) => (
                        <option key={f.id} value={f.id}>{f.name}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label style={{ fontSize: 12, color: 'var(--text-muted)', display: 'block', marginBottom: 4 }}>
                    ข้อความตัววิ่งด้านล่าง (Ticker)
                  </label>
                  <input
                    value={screen.tickerText || ''}
                    onChange={(e) => updateScreen(screen.id, { tickerText: e.target.value })}
                    placeholder="พิมพ์ข้อความประกาศ..."
                    style={{ width: '100%' }}
                  />
                </div>

                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginTop: 4 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={screen.loop !== false}
                      onChange={(e) => updateScreen(screen.id, { loop: e.target.checked })}
                    />
                    เล่นวนตลอด (Loop)
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={!!screen.freeze}
                      onChange={(e) => updateScreen(screen.id, { freeze: e.target.checked })}
                    />
                    แช่ภาพ (Freeze)
                  </label>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: MEDIA */}
      {tab === 'media' && (
        <div>
          <div style={{ marginBottom: 20 }}>
            <input
              ref={mediaInputRef}
              type="file"
              accept="image/*,video/*,.mp4,.webm,.ogg,.mov,.avi,.mkv,.wmv,.flv,.m4v,.3gp,.ts"
              onChange={uploadMedia}
              style={{ display: 'none' }}
            />
            <button className="btn btn-primary" onClick={() => mediaInputRef.current?.click()}>
              <Upload size={16} /> อัปโหลดรูปภาพ / วิดีโอ
            </button>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 16 }}>
            {db.media.map((m) => (
              <div key={m.id} className="card" style={{ padding: 12 }}>
                <div style={{ height: 140, background: '#000', borderRadius: 6, overflow: 'hidden', marginBottom: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {m.type === 'video' ? (
                    <video src={m.url} style={{ maxWidth: '100%', maxHeight: '100%' }} controls />
                  ) : (
                    <img src={m.url} alt={m.name} style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} />
                  )}
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                  <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</span>
                  <button className="btn btn-danger" style={{ padding: '4px 8px' }} onClick={() => deleteMedia(m.id)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: PLAYLISTS */}
      {tab === 'playlists' && (
        <div>
          <div style={{ display: 'flex', gap: 10, marginBottom: 20 }}>
            <input
              placeholder="ชื่อ Playlist ใหม่"
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
              style={{ flex: 1, maxWidth: 320 }}
            />
            <button className="btn btn-primary" onClick={addPlaylist}>
              <Plus size={16} /> สร้าง Playlist
            </button>
          </div>

          <div style={{ display: 'grid', gap: 16 }}>
            {db.playlists.map((pl) => (
              <div key={pl.id} className="card">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <strong style={{ fontSize: 16 }}>{pl.name}</strong>
                  <button className="btn btn-danger" style={{ padding: '6px 10px' }} onClick={() => deletePlaylist(pl.id)}>
                    <Trash2 size={14} /> ลบ
                  </button>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 12 }}>
                  {pl.items.map((item, idx) => {
                    const media = db.media.find((m) => m.id === item.mediaId);
                    return (
                      <div key={item.id || idx} style={{ background: 'var(--bg)', padding: '8px 12px', borderRadius: 6, display: 'flex', alignItems: 'center', gap: 10, border: '1px solid var(--border)' }}>
                        <span style={{ fontSize: 13 }}>{media ? media.name : 'Unknown Media'}</span>
                        <input
                          type="number"
                          min={1}
                          value={item.duration}
                          onChange={(e) => {
                            const updated = pl.items.map((it, i) => (i === idx ? { ...it, duration: Number(e.target.value) || 5 } : it));
                            updatePlaylist(pl.id, { items: updated });
                          }}
                          style={{ width: 64, padding: '4px 6px' }}
                          title="ระยะเวลา (วินาที)"
                        />
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>วิ</span>
                        <button
                          className="btn btn-danger"
                          style={{ padding: '4px 6px' }}
                          onClick={() => updatePlaylist(pl.id, { items: pl.items.filter((_, i) => i !== idx) })}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <select
                    onChange={(e) => {
                      if (!e.target.value) return;
                      const newItem = { id: `item-${Date.now()}`, mediaId: e.target.value, duration: 8 };
                      updatePlaylist(pl.id, { items: [...pl.items, newItem] });
                      e.target.value = '';
                    }}
                    defaultValue=""
                  >
                    <option value="">+ เพิ่มสื่อเข้า Playlist...</option>
                    {db.media.map((m) => (
                      <option key={m.id} value={m.id}>{m.name} ({m.type})</option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: FLOOR PLANS */}
      {tab === 'floorplans' && (
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 20, alignItems: 'center' }}>
            <input
              placeholder="ชื่อผัง (เช่น ผังชั้น 1, ผังบูธงาน)"
              value={newFloorplanName}
              onChange={(e) => setNewFloorplanName(e.target.value)}
              style={{ width: 260 }}
            />
            <input ref={fpInputRef} type="file" accept="image/*" onChange={uploadFloorplan} style={{ display: 'none' }} />
            <button className="btn btn-primary" onClick={() => fpInputRef.current?.click()}>
              <Upload size={16} /> อัปโหลดรูปผังใหม่
            </button>

            {db.floorplans.length > 0 && (
              <select
                value={activeFp?.id || ''}
                onChange={(e) => setSelectedFloorplanId(e.target.value)}
                style={{ marginLeft: 'auto' }}
              >
                {db.floorplans.map((f) => (
                  <option key={f.id} value={f.id}>{f.name}</option>
                ))}
              </select>
            )}
          </div>

          {activeFp ? (
            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
                <div>
                  <strong>{activeFp.name}</strong>
                  <span style={{ fontSize: 13, color: 'var(--text-muted)', marginLeft: 10 }}>
                    คลิกบนรูปผังเพื่อปักหมุดจุดต่างๆ (คลิกที่หมุดเพื่อลบ)
                  </span>
                </div>
                <button className="btn btn-danger" onClick={() => deleteFloorplan(activeFp.id)}>
                  <Trash2 size={14} /> ลบผังนี้
                </button>
              </div>

              {/* Pin settings */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginBottom: 14, padding: 12, background: 'var(--bg)', borderRadius: 8 }}>
                <input
                  placeholder="ชื่อจุด (เช่น ประชาสัมพันธ์)"
                  value={pinForm.label}
                  onChange={(e) => setPinForm({ ...pinForm, label: e.target.value })}
                />
                <input
                  placeholder="รายละเอียดเพิ่มเติม"
                  value={pinForm.description}
                  onChange={(e) => setPinForm({ ...pinForm, description: e.target.value })}
                  style={{ flex: 1, minWidth: 200 }}
                />
                <input
                  type="color"
                  value={pinForm.color}
                  onChange={(e) => setPinForm({ ...pinForm, color: e.target.value })}
                  style={{ width: 46, padding: 2, height: 38 }}
                  title="สีของหมุด"
                />
              </div>

              {/* Interactive Map */}
              <div
                onClick={(e) => handleMapClick(e, activeFp)}
                style={{
                  position: 'relative',
                  width: '100%',
                  maxWidth: 900,
                  margin: '0 auto',
                  cursor: 'crosshair',
                  borderRadius: 8,
                  overflow: 'hidden',
                  border: '1px solid var(--border)',
                }}
              >
                <img src={activeFp.imageUrl} alt={activeFp.name} style={{ width: '100%', display: 'block' }} />
                {activeFp.pins.map((pin) => (
                  <div
                    key={pin.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      removePin(activeFp, pin.id);
                    }}
                    title="คลิกเพื่อลบหมุดนี้"
                    style={{
                      position: 'absolute',
                      left: `${pin.x}%`,
                      top: `${pin.y}%`,
                      transform: 'translate(-50%, -100%)',
                      cursor: 'pointer',
                      textAlign: 'center',
                    }}
                  >
                    <div
                      style={{
                        background: pin.color,
                        color: '#fff',
                        padding: '4px 8px',
                        borderRadius: 6,
                        fontSize: 12,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        boxShadow: '0 2px 8px rgba(0,0,0,0.5)',
                      }}
                    >
                      {pin.label}
                    </div>
                    <div
                      style={{
                        width: 12,
                        height: 12,
                        borderRadius: '50%',
                        background: pin.color,
                        border: '2px solid #fff',
                        margin: '2px auto 0',
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="card" style={{ textAlign: 'center', padding: 40, color: 'var(--text-muted)' }}>
              ยังไม่มีผัง กรุณาอัปโหลดรูปภาพผังอาคาร/สถานที่ด้านบน
            </div>
          )}
        </div>
      )}
    </div>
  );
}
