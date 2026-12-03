import React, { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { io } from 'socket.io-client';

export default function PlayerPage() {
  const { screenId } = useParams();
  const [config, setConfig] = useState(null);
  const [connected, setConnected] = useState(false);
  const [slideIndex, setSlideIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(!!document.fullscreenElement);

  const enterFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    }
  };

  useEffect(() => {
    enterFullscreen();
    const onFsChange = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const socket = io({ reconnection: true, reconnectionDelay: 2000 });

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('register-screen', { screenId });
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('screen-config', (payload) => {
      setConfig(payload);
      setSlideIndex(0);
    });

    return () => socket.disconnect();
  }, [screenId]);

  const screen = config?.screen;
  const playlist = config?.playlist;
  const floorplan = config?.floorplan;
  const items = playlist?.items || [];
  const currentItem = items[slideIndex % Math.max(items.length, 1)];

  // Auto-advance playlist for images
  useEffect(() => {
    if (screen?.mode !== 'playlist' || items.length === 0) return;
    const item = items[slideIndex % items.length];
    if (!item || item.media?.type === 'video') return;

    const timer = setTimeout(() => {
      setSlideIndex((prev) => (prev + 1) % items.length);
    }, (item.duration || 8) * 1000);

    return () => clearTimeout(timer);
  }, [slideIndex, items, screen?.mode]);

  const orientation = screen?.orientation || 0;
  const isPortraitRotated = orientation === 90 || orientation === 270;

  const containerStyle = {
    position: 'fixed',
    top: '50%',
    left: '50%',
    width: isPortraitRotated ? '100vh' : '100vw',
    height: isPortraitRotated ? '100vw' : '100vh',
    transform: `translate(-50%, -50%) rotate(${orientation}deg)`,
    backgroundColor: '#000',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  };

  return (
    <div
      onClick={enterFullscreen}
      style={{ width: '100vw', height: '100vh', background: '#000', overflow: 'hidden', cursor: isFullscreen ? 'none' : 'pointer' }}
    >
      <div style={containerStyle}>
        {!isFullscreen && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              enterFullscreen();
            }}
            style={{
              position: 'absolute',
              top: 12,
              left: 12,
              zIndex: 60,
              background: 'rgba(15, 23, 42, 0.8)',
              color: '#f8fafc',
              border: '1px solid rgba(255,255,255,0.2)',
              borderRadius: 6,
              padding: '6px 12px',
              fontSize: 13,
            }}
          >
            คลิกที่ใดก็ได้เพื่อเปิด Fullscreen
          </button>
        )}
        {/* Connection indicator (subtle dot in corner) */}
        <div
          title={connected ? 'Online' : 'Reconnecting...'}
          style={{
            position: 'absolute',
            top: 10,
            right: 10,
            zIndex: 50,
            width: 10,
            height: 10,
            borderRadius: '50%',
            background: connected ? 'rgba(34,197,94,0.7)' : 'rgba(239,68,68,0.9)',
          }}
        />

        {/* Main Content Area */}
        <div style={{ flex: 1, position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' }}>
          {!screen ? (
            <div style={{ color: '#94a3b8', fontSize: 18 }}>
              กำลังเชื่อมต่อหน้าจอ {screenId}...
            </div>
          ) : screen.mode === 'floorplan' && floorplan ? (
            <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0f172a' }}>
              <div style={{ position: 'relative', maxWidth: '100%', maxHeight: '100%' }}>
                <img
                  src={floorplan.imageUrl}
                  alt={floorplan.name}
                  style={{ maxWidth: '100%', maxHeight: '90vh', display: 'block', objectFit: 'contain' }}
                />
                {floorplan.pins.map((pin) => (
                  <div
                    key={pin.id}
                    style={{
                      position: 'absolute',
                      left: `${pin.x}%`,
                      top: `${pin.y}%`,
                      transform: 'translate(-50%, -100%)',
                      textAlign: 'center',
                    }}
                  >
                    <div
                      style={{
                        background: pin.color || '#ef4444',
                        color: '#fff',
                        padding: '5px 10px',
                        borderRadius: 6,
                        fontSize: 14,
                        fontWeight: 700,
                        whiteSpace: 'nowrap',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.6)',
                      }}
                    >
                      {pin.label}
                      {pin.description && (
                        <div style={{ fontSize: 11, fontWeight: 400, opacity: 0.9 }}>{pin.description}</div>
                      )}
                    </div>
                    <div style={{ position: 'relative', width: 14, height: 14, margin: '4px auto 0' }}>
                      <div
                        style={{
                          position: 'absolute',
                          inset: 0,
                          borderRadius: '50%',
                          background: pin.color || '#ef4444',
                          animation: 'pulse-ring 2s infinite',
                        }}
                      />
                      <div
                        style={{
                          position: 'relative',
                          width: 14,
                          height: 14,
                          borderRadius: '50%',
                          background: pin.color || '#ef4444',
                          border: '2px solid #fff',
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : currentItem?.media ? (
            currentItem.media.type === 'video' ? (
              <video
                key={currentItem.media.id}
                src={currentItem.media.url}
                autoPlay
                muted
                playsInline
                onEnded={() => setSlideIndex((prev) => (prev + 1) % items.length)}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            ) : (
              <img
                key={currentItem.media.id}
                src={currentItem.media.url}
                alt={currentItem.media.name}
                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
              />
            )
          ) : (
            <div style={{ textAlign: 'center', color: '#94a3b8', padding: 24 }}>
              <h2 style={{ color: '#f8fafc', marginBottom: 8 }}>{screen.name}</h2>
              <p>ยังไม่มีสื่อใน Playlist หรือยังไม่ได้เลือกผังแสดงผล</p>
              <p style={{ fontSize: 13, marginTop: 6 }}>ID: {screen.id} | หมุนจอ: {orientation}°</p>
            </div>
          )}
        </div>

        {/* Bottom Ticker */}
        {screen?.tickerText && (
          <div
            style={{
              height: 44,
              background: 'rgba(15, 23, 42, 0.92)',
              borderTop: '2px solid #3b82f6',
              display: 'flex',
              alignItems: 'center',
              overflow: 'hidden',
              whiteSpace: 'nowrap',
            }}
          >
            <div
              style={{
                display: 'inline-block',
                paddingLeft: '100%',
                fontSize: 20,
                fontWeight: 600,
                color: '#f8fafc',
                animation: 'ticker-scroll 22s linear infinite',
              }}
            >
              {screen.tickerText}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
