import React, { useRef, useState } from 'react';
import { ZoomIn, ZoomOut, RotateCcw, Upload, MapPin, Ticket } from 'lucide-react';
import { STADIUM_ZONES } from '../data/stadiumData';

const HOTSPOTS = [
  { id: 'tribune', label: "Tribune d'Honneur (VIP)", top: '28%', left: '22%' },
  { id: 'pelouse', label: 'Gradins Pelouse', top: '42%', left: '62%' },
  { id: 'virage_nord', label: 'Virage Nord & Scoreboard', top: '72%', left: '28%' },
  { id: 'virage_sud', label: 'Virage Sud', top: '16%', left: '46%' },
];

const PHOTO_VIEWS = [
  { id: 'aerial', label: 'Aerial View', src: '/images/real-taieb-mhiri-top.jpg' },
  { id: 'inside', label: 'Inside Bowl', src: '/images/real-taieb-mhiri-inside.jpg' },
  { id: 'tribune', label: "Tribune CSS", src: '/images/real-taieb-mhiri-tribune.jpg' },
  { id: 'scoreboard', label: 'Scoreboard & Virage', src: '/images/real-taieb-mhiri-scoreboard.jpg' },
  { id: 'lights', label: 'Night Floodlights', src: '/images/real-taieb-mhiri-lights.jpg' },
];

export default function RealStadiumExplorer({
  selectedZoneId,
  onSelectZone,
  onBookZone,
  customPhotoUrl,
  onUploadPhoto,
}) {
  const [activeView, setActiveView] = useState('aerial');
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const fileInputRef = useRef(null);

  const currentSrc =
    customPhotoUrl && activeView === 'custom'
      ? customPhotoUrl
      : PHOTO_VIEWS.find((v) => v.id === activeView)?.src || PHOTO_VIEWS[0].src;

  const selectedZone = STADIUM_ZONES.find((z) => z.id === selectedZoneId) || STADIUM_ZONES[0];

  const handlePointerDown = (e) => {
    if (e.target.closest('button')) return;
    setDragging(true);
    dragStart.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  };

  const handlePointerMove = (e) => {
    if (!dragging) return;
    const maxOffset = (zoom - 1) * 260 + 40;
    const nx = Math.max(-maxOffset, Math.min(maxOffset, e.clientX - dragStart.current.x));
    const ny = Math.max(-maxOffset, Math.min(maxOffset, e.clientY - dragStart.current.y));
    setPan({ x: nx, y: ny });
  };

  const handlePointerUp = () => {
    setDragging(false);
  };

  const handleReset = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onUploadPhoto(file);
    setActiveView('custom');
    handleReset();
  };

  return (
    <div
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        cursor: dragging ? 'grabbing' : zoom > 1 ? 'grab' : 'default',
        background: '#050507',
        userSelect: 'none',
      }}
    >
      {/* Real High-Res Stadium Photograph with Smooth Pan & Zoom */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transition: dragging ? 'none' : 'transform 0.35s cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <img
          src={currentSrc}
          alt="Stade Taïeb Mhiri Real Photograph"
          draggable={false}
          style={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            objectPosition: 'center',
            filter: 'contrast(1.04) saturate(1.06)',
          }}
        />

        {/* Interactive Clickable Hotspots on the Real Aerial Photo */}
        {activeView === 'aerial' &&
          HOTSPOTS.map((spot) => {
            const isActive = spot.id === selectedZoneId;
            return (
              <button
                key={spot.id}
                onClick={() => onSelectZone(spot.id)}
                style={{
                  position: 'absolute',
                  top: spot.top,
                  left: spot.left,
                  transform: 'translate(-50%, -50%)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.4rem 0.75rem',
                  borderRadius: '999px',
                  background: isActive ? '#d4af37' : 'rgba(9, 9, 11, 0.84)',
                  color: isActive ? '#070708' : '#ffffff',
                  border: isActive ? '2px solid #ffffff' : '1px solid rgba(255,255,255,0.35)',
                  backdropFilter: 'blur(8px)',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  boxShadow: '0 8px 24px rgba(0,0,0,0.55)',
                  zIndex: 5,
                }}
              >
                <MapPin size={13} />
                {spot.label}
              </button>
            );
          })}
      </div>

      {/* Subtle Cinematic Vignette */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background:
            'linear-gradient(90deg, rgba(7,7,8,0.82) 0%, rgba(7,7,8,0.32) 45%, rgba(7,7,8,0.22) 100%), linear-gradient(180deg, rgba(7,7,8,0.45) 0%, transparent 28%, rgba(7,7,8,0.88) 100%)',
        }}
      />

      {/* Bottom-Left Real Photo Angle Switcher & Zoom Controls */}
      <div className="hud-controls-bottom">
        {PHOTO_VIEWS.map((view) => (
          <button
            key={view.id}
            onClick={() => {
              setActiveView(view.id);
              handleReset();
            }}
            className={`cam-btn ${activeView === view.id ? 'active' : ''}`}
          >
            {view.label}
          </button>
        ))}

        {customPhotoUrl && (
          <button
            onClick={() => {
              setActiveView('custom');
              handleReset();
            }}
            className={`cam-btn ${activeView === 'custom' ? 'active' : ''}`}
          >
            Your Photo
          </button>
        )}

        <div style={{ width: '1px', height: '20px', background: 'var(--border-subtle)', margin: '0 0.2rem' }} />

        <button
          className="cam-btn"
          onClick={() => setZoom((z) => Math.min(2.6, +(z + 0.35).toFixed(2)))}
          title="Zoom In"
        >
          <ZoomIn size={14} />
        </button>
        <button
          className="cam-btn"
          onClick={() => setZoom((z) => Math.max(1, +(z - 0.35).toFixed(2)))}
          title="Zoom Out"
        >
          <ZoomOut size={14} />
        </button>
        <button className="cam-btn" onClick={handleReset} title="Reset View">
          <RotateCcw size={14} />
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleFileChange}
          style={{ display: 'none' }}
        />
        <button className="cam-btn" onClick={() => fileInputRef.current?.click()} title="Upload another real photo">
          <Upload size={14} /> Upload
        </button>
      </div>

      {/* Quick Mobile/Tablet Book Bar if zone card hidden */}
      <div
        style={{
          position: 'absolute',
          bottom: '1.5rem',
          right: '2rem',
          zIndex: 10,
          display: 'none',
        }}
      >
        <button className="btn-gold" onClick={() => onBookZone(selectedZone.id)}>
          <Ticket size={15} /> Book {selectedZone.shortName}
        </button>
      </div>
    </div>
  );
}
