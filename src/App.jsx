import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Ticket,
  Sun,
  Moon,
  Camera,
  MapPin,
  Users,
  Trophy,
  Sparkles,
  Calendar,
  Eye,
  Check,
  Shield,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Globe,
  Move,
  RefreshCw,
  Radio,
  X,
  Box,
  Image as ImageIcon,
  Sunset,
  Video,
  EyeOff,
  Volume2,
  VolumeX,
  Film,
} from 'lucide-react';
import Stadium3D from './components/Stadium3D';
import RealStadiumExplorer from './components/RealStadiumExplorer';
import StadiumVectorMap from './components/StadiumVectorMap';
import BookingModal from './components/BookingModal';
import {
  CLUB_INFO,
  STADIUM_ZONES,
  UPCOMING_MATCHES,
  CAMERA_PRESETS,
} from './data/stadiumData';
import { fetchCssMatches } from './services/matchesApi';

const GALLERY_ITEMS = [
  {
    src: '/images/real-taieb-mhiri-top.jpg',
    title: 'Aerial View — Stade Taïeb Mhiri',
    subtitle: 'Full aerial view of Stade Taïeb Mhiri, perimeter track, training pitch, and Sfax.',
  },
  {
    src: '/images/real-taieb-mhiri-inside.jpg',
    title: 'Inside Bowl & CSS Stands',
    subtitle: 'Interior view across the natural grass pitch and black-and-white CSS stands.',
  },
  {
    src: '/images/real-taieb-mhiri-tribune.jpg',
    title: "Tribune d'Honneur (C S S)",
    subtitle: 'Close-up of the covered main grandstand, steel roof, and iconic CSS seating.',
  },
  {
    src: '/images/real-taieb-mhiri-scoreboard.jpg',
    title: 'Virage Nord & Live Scoreboard',
    subtitle: 'Curved Virage roof, live scoreboard screen, and Bianconeri supporter stands.',
  },
];

export default function App() {
  const [selectedZoneId, setSelectedZoneId] = useState('tribune');
  const [viewStage, setViewStage] = useState('overview'); // 'overview' | 'stand' | 'seat'
  const [selectedSeat, setSelectedSeat] = useState(null);
  const [heroMode, setHeroMode] = useState('3d'); // '3d' | 'photos' | 'pano'
  const [cameraPreset, setCameraPreset] = useState(CAMERA_PRESETS[0]);
  const [lightingMode, setLightingMode] = useState('daylight'); // 'daylight' | 'sunset' | 'night'
  const [autoRotate, setAutoRotate] = useState(false);
  const [hudHidden, setHudHidden] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);
  const [isRecordingReel, setIsRecordingReel] = useState(false);
  const [reelSeconds, setReelSeconds] = useState(0);

  useEffect(() => {
    if (!isRecordingReel) {
      setReelSeconds(0);
      return;
    }
    const id = setInterval(() => setReelSeconds((s) => Math.min(14, s + 1)), 1000);
    return () => clearInterval(id);
  }, [isRecordingReel]);

  const [bookingOpen, setBookingOpen] = useState(false);
  const [matches, setMatches] = useState(UPCOMING_MATCHES);
  const [lastResults, setLastResults] = useState([]);
  const [matchesLoading, setMatchesLoading] = useState(true);
  const [matchesSource, setMatchesSource] = useState('loading');
  const [bookingMatchId, setBookingMatchId] = useState(UPCOMING_MATCHES[0].id);

  const [realPhotoUrl, setRealPhotoUrl] = useState('/images/real-taieb-mhiri-top.jpg');
  const [customPhotoUrl, setCustomPhotoUrl] = useState(null);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [musicPlaying, setMusicPlaying] = useState(true);
  const [showPlayer, setShowPlayer] = useState(true);

  const moveActionRef = useRef(null);
  const ytContainerRef = useRef(null);
  const ytPlayerRef = useRef(null);

  // Initialize official YouTube IFrame Player API (visible mini-player avoids YouTube pausing hidden 1x1 iframes)
  useEffect(() => {
    let mounted = true;
    const initPlayer = () => {
      if (!mounted || !ytContainerRef.current || !window.YT?.Player) return;
      ytPlayerRef.current = new window.YT.Player(ytContainerRef.current, {
        videoId: 'wOjTte0Dv4c',
        width: '210',
        height: '118',
        playerVars: {
          autoplay: 1,
          loop: 1,
          playlist: 'wOjTte0Dv4c',
          controls: 1,
          modestbranding: 1,
          rel: 0,
        },
        events: {
          onReady: (event) => {
            event.target.playVideo();
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      window.onYouTubeIframeAPIReady = initPlayer;
      if (!document.getElementById('yt-iframe-api')) {
        const tag = document.createElement('script');
        tag.id = 'yt-iframe-api';
        tag.src = 'https://www.youtube.com/iframe_api';
        document.body.appendChild(tag);
      }
    }

    const resumeOnGesture = () => {
      if (ytPlayerRef.current?.playVideo && musicPlaying) {
        ytPlayerRef.current.unMute?.();
        ytPlayerRef.current.playVideo();
      }
      window.removeEventListener('pointerdown', resumeOnGesture);
    };
    window.addEventListener('pointerdown', resumeOnGesture);

    return () => {
      mounted = false;
      window.removeEventListener('pointerdown', resumeOnGesture);
      ytPlayerRef.current?.destroy?.();
    };
  }, []);

  const toggleMusic = () => {
    const player = ytPlayerRef.current;
    if (musicPlaying) {
      player?.pauseVideo?.();
      setMusicPlaying(false);
    } else {
      player?.unMute?.();
      player?.playVideo?.();
      setMusicPlaying(true);
    }
  };

  const loadLiveMatches = useCallback(async () => {
    setMatchesLoading(true);
    try {
      const data = await fetchCssMatches();
      setMatches(data.nextMatches);
      setLastResults(data.lastResults || []);
      setBookingMatchId(data.nextMatches[0]?.id || UPCOMING_MATCHES[0].id);
      setMatchesSource(data.usingFallback ? 'fallback' : 'live');
    } catch {
      setMatches(UPCOMING_MATCHES);
      setMatchesSource('fallback');
    } finally {
      setMatchesLoading(false);
    }
  }, []);

  useEffect(() => {
    loadLiveMatches();
  }, [loadLiveMatches]);

  const selectedZone =
    STADIUM_ZONES.find((z) => z.id === selectedZoneId) || STADIUM_ZONES[0];

  const handleSelectZone = useCallback((zoneId) => {
    setSelectedZoneId(zoneId);
    setSelectedSeat(null);
    setViewStage('stand');
    const zone = STADIUM_ZONES.find((z) => z.id === zoneId);
    if (zone) {
      if (zone.image) setRealPhotoUrl(zone.image);
      setCameraPreset({
        id: zone.id,
        label: zone.shortName,
        pos: zone.cameraPos,
        target: zone.cameraTarget,
      });
    }
  }, []);

  const handleSelectSeatFrom3D = useCallback((seatMeta) => {
    setSelectedZoneId(seatMeta.zoneId);
    setSelectedSeat(seatMeta);
    setViewStage('seat');
  }, []);

  const openBookingFor = (zoneId = selectedZoneId, matchId = matches[0]?.id || UPCOMING_MATCHES[0].id) => {
    setSelectedZoneId(zoneId);
    setBookingMatchId(matchId);
    setBookingOpen(true);
  };

  const handleUploadPhoto = (file) => {
    const objectUrl = URL.createObjectURL(file);
    setCustomPhotoUrl(objectUrl);
    setRealPhotoUrl(objectUrl);
  };

  const handleSceneReady = useCallback(() => {
    setSceneReady(true);
  }, []);

  const startMove = (dir) => {
    moveActionRef.current = dir;
  };
  const stopMove = () => {
    moveActionRef.current = null;
  };

  return (
    <div>
      {/* Sticky Navbar */}
      <header className="navbar">
        <div className="nav-brand">
          <img
            src="/images/css-logo.png"
            alt="Club Sportif Sfaxien Logo"
            style={{ width: '42px', height: '42px', objectFit: 'contain' }}
          />
          <div>
            <div className="font-display" style={{ fontSize: '1.1rem', fontWeight: 700, lineHeight: 1.1 }}>
              STADE TAÏEB MHIRI 3D
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Club Sportif Sfaxien • Est. 1928
            </div>
          </div>
        </div>

        <nav className="nav-links">
          <a href="#tour-3d" className="nav-link">3D &amp; Real Tour</a>
          <a href="#booking" className="nav-link">Matches &amp; Map</a>
          <a href="#gallery" className="nav-link">Real Photos</a>
          <a href="#stadium" className="nav-link">Stadium Info</a>
          <a href="#heritage" className="nav-link">CSS Heritage</a>
        </nav>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
          <button
            className="btn-outline"
            onClick={toggleMusic}
            title={musicPlaying ? 'Pause Stadium Anthem' : 'Play Stadium Anthem'}
            style={{ padding: '0.55rem 0.9rem' }}
          >
            {musicPlaying ? <Volume2 size={16} color="#d4af37" /> : <VolumeX size={16} />}
            {musicPlaying ? 'Anthem On' : 'Anthem Off'}
          </button>
          <button className="btn-gold" onClick={() => openBookingFor(selectedZoneId)}>
            <Ticket size={17} /> Book Tickets
          </button>
        </div>
      </header>

      {/* Collapsible Official YouTube Anthem Mini-Player (wOjTte0Dv4c) */}
      <div
        style={{
          position: 'fixed',
          bottom: '5.2rem',
          left: '2rem',
          zIndex: 40,
          borderRadius: '12px',
          overflow: 'hidden',
          border: '1px solid rgba(255,255,255,0.18)',
          background: 'rgba(10,10,14,0.9)',
          boxShadow: '0 14px 36px rgba(0,0,0,0.6)',
          display: showPlayer ? 'block' : 'none',
        }}
      >
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            padding: '0.3rem 0.55rem',
            fontSize: '0.7rem',
            fontWeight: 700,
            color: 'var(--accent-gold)',
          }}
        >
          <span>CSS ANTHEM</span>
          <button onClick={() => setShowPlayer(false)} style={{ color: '#9ca3af', fontSize: '0.7rem' }}>
            Hide
          </button>
        </div>
        <div ref={ytContainerRef} />
      </div>

      {/* Hero: 3D Stadium + Real-Photo Explorer + 360° Dome */}
      <section id="tour-3d" className="hero-3d-section">
        <div className="canvas-container">
          {heroMode === 'photos' ? (
            <RealStadiumExplorer
              selectedZoneId={selectedZoneId}
              onSelectZone={handleSelectZone}
              onBookZone={(zId) => openBookingFor(zId)}
              customPhotoUrl={customPhotoUrl}
              onUploadPhoto={handleUploadPhoto}
            />
          ) : (
            <Stadium3D
              selectedZoneId={selectedZoneId}
              onSelectZone={handleSelectZone}
              viewStage={viewStage}
              selectedSeat={selectedSeat}
              onSelectSeat={handleSelectSeatFrom3D}
              cameraPreset={cameraPreset}
              lightingMode={lightingMode}
              realPhotoUrl={realPhotoUrl}
              panoMode={heroMode === 'pano'}
              autoRotate={autoRotate}
              isRecordingReel={isRecordingReel}
              onReelComplete={() => setIsRecordingReel(false)}
              moveActionRef={moveActionRef}
              onReady={handleSceneReady}
            />
          )}
          {heroMode !== 'photos' && !sceneReady && (
            <div
              style={{
                position: 'absolute',
                inset: 0,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#070708',
                zIndex: 30,
                gap: '0.6rem',
              }}
            >
              <div className="font-display" style={{ fontSize: '1.4rem', letterSpacing: '0.1em' }}>
                LOADING STADE TAÏEB MHIRI 3D DIGITAL TWIN...
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                Building PBR turf, instanced crowd &amp; Sfax environment
              </div>
            </div>
          )}
        </div>

        {/* Top-Left Title & Mode Switcher */}
        {!hudHidden && !isRecordingReel && (
        <div className="hud-overlay-top-left">
          <span className="badge-pill">
            <span className="live-dot" /> Next Match: {matches[0]?.home} vs {matches[0]?.away} • {matches[0]?.date}
          </span>
          <h1 className="hero-title">Stade Taïeb Mhiri</h1>
          <p className="hero-subtitle">
            Home of <strong>Club Sportif Sfaxien</strong> ({CLUB_INFO.arabicName}). Switch between the{' '}
            <strong>3D Simulation</strong>, <strong>Real-Photo Explorer</strong>, and <strong>360° Photo Dome</strong>.
          </p>

          <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.9rem', flexWrap: 'wrap' }}>
            <button
              className={heroMode === '3d' ? 'btn-primary' : 'btn-outline'}
              onClick={() => setHeroMode('3d')}
            >
              <Box size={15} /> 3D Stadium
            </button>
            <button
              className={heroMode === 'photos' ? 'btn-primary' : 'btn-outline'}
              onClick={() => setHeroMode('photos')}
            >
              <ImageIcon size={15} /> Real Photos
            </button>
            <button
              className={heroMode === 'pano' ? 'btn-primary' : 'btn-outline'}
              onClick={() => setHeroMode('pano')}
            >
              <Globe size={15} /> 360° Dome
            </button>
            <button className="btn-gold" onClick={() => openBookingFor(selectedZoneId)}>
              <Ticket size={15} /> Book {selectedZone.shortName} ({selectedZone.priceTND} TND)
            </button>
          </div>
        </div>
        )}

        {/* Right Floating Zone Inspector */}
        {!hudHidden && !isRecordingReel && (
        <aside className="hud-zone-card">
          {selectedZone.image && (
            <div style={{ borderRadius: '10px', overflow: 'hidden', height: '125px', marginBottom: '0.85rem', border: '1px solid var(--border-subtle)' }}>
              <img
                src={selectedZone.image}
                alt={selectedZone.name}
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
              />
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
            <span className="section-kicker">Selected Stand</span>
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '0.2rem 0.55rem',
                borderRadius: '999px',
                background: 'rgba(212, 175, 55, 0.16)',
                color: 'var(--accent-gold)',
              }}
            >
              {selectedZone.priceTND} TND
            </span>
          </div>

          <h2 className="font-display" style={{ fontSize: '1.35rem', textTransform: 'uppercase' }}>
            {selectedZone.name}
          </h2>
          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '0.65rem' }}>
            {selectedZone.side} • {selectedZone.capacity.toLocaleString()} seats
          </p>

          <p style={{ fontSize: '0.82rem', color: '#d1d5db', marginBottom: '0.8rem', lineHeight: 1.45 }}>
            {selectedZone.description}
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', marginBottom: '0.9rem' }}>
            {selectedZone.amenities.map((item) => (
              <div key={item} style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.76rem', color: '#e5e7eb' }}>
                <Check size={13} color="#22c55e" /> {item}
              </div>
            ))}
          </div>

          <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
            {STADIUM_ZONES.map((z) => (
              <button
                key={z.id}
                onClick={() => handleSelectZone(z.id)}
                className={`cam-btn ${selectedZoneId === z.id ? 'active' : ''}`}
                style={{ fontSize: '0.72rem', padding: '0.32rem 0.55rem', border: '1px solid var(--border-subtle)' }}
              >
                {z.shortName}
              </button>
            ))}
          </div>

          {/* 2-Step Guided 3D Stand -> Chair Selection Status */}
          <div
            style={{
              padding: '0.65rem',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid var(--border-subtle)',
              marginBottom: '0.8rem',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent-gold)', textTransform: 'uppercase' }}>
                {viewStage === 'overview'
                  ? 'Step 1: Select a Stand'
                  : viewStage === 'stand'
                  ? 'Step 2: Pick a 3D Chair'
                  : 'Seated Pitch View'}
              </span>
              {viewStage === 'seat' && (
                <button
                  onClick={() => handleSelectZone(selectedZoneId)}
                  style={{ fontSize: '0.68rem', color: '#f87171', fontWeight: 600 }}
                >
                  Back to Stand
                </button>
              )}
              {viewStage === 'stand' && (
                <button
                  onClick={() => {
                    setViewStage('overview');
                    setSelectedSeat(null);
                    setCameraPreset({ ...CAMERA_PRESETS[0] });
                  }}
                  style={{ fontSize: '0.68rem', color: '#9ca3af', fontWeight: 600 }}
                >
                  Overview
                </button>
              )}
            </div>
            {viewStage === 'seat' && selectedSeat ? (
              <div style={{ fontSize: '0.76rem', color: '#4ade80', marginTop: '0.35rem', fontWeight: 600 }}>
                Block {selectedSeat.block} • Row {selectedSeat.row} • Seat #{selectedSeat.seatNum}
              </div>
            ) : viewStage === 'stand' ? (
              <div style={{ fontSize: '0.74rem', color: '#e5e7eb', marginTop: '0.3rem' }}>
                Zoomed into <strong>{selectedZone.shortName}</strong>. Hover &amp; click any chair in 3D to sit there!
              </div>
            ) : (
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '0.3rem' }}>
                Click any stand in the 3D stadium (or above) to zoom in and pick your chair.
              </div>
            )}
          </div>

          <button className="btn-gold" style={{ width: '100%' }} onClick={() => openBookingFor(selectedZone.id)}>
            <Ticket size={16} /> Reserve in {selectedZone.shortName}
          </button>
        </aside>
        )}

        {/* Bottom-Right On-Screen All-Direction D-Pad (hidden while locked in Seat POV) */}
        {heroMode !== 'photos' && !hudHidden && viewStage !== 'seat' && (
          <div
            style={{
              position: 'absolute',
              bottom: '1.5rem',
              right: '2rem',
              zIndex: 10,
              background: 'rgba(12, 12, 16, 0.85)',
              backdropFilter: 'blur(12px)',
              border: '1px solid var(--border-subtle)',
              borderRadius: '14px',
              padding: '0.65rem',
              display: 'flex',
              alignItems: 'center',
              gap: '0.75rem',
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 30px)', gap: '4px' }}>
              <div />
              <button
                className="cam-btn"
                style={{ padding: '4px', justifyContent: 'center', border: '1px solid var(--border-subtle)' }}
                onPointerDown={() => startMove('forward')}
                onPointerUp={stopMove}
                onPointerLeave={stopMove}
                title="Move Forward (W / Up)"
              >
                <ArrowUp size={14} />
              </button>
              <div />
              <button
                className="cam-btn"
                style={{ padding: '4px', justifyContent: 'center', border: '1px solid var(--border-subtle)' }}
                onPointerDown={() => startMove('left')}
                onPointerUp={stopMove}
                onPointerLeave={stopMove}
                title="Move Left (A / Left)"
              >
                <ArrowLeft size={14} />
              </button>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--accent-gold)' }}>
                <Move size={13} />
              </div>
              <button
                className="cam-btn"
                style={{ padding: '4px', justifyContent: 'center', border: '1px solid var(--border-subtle)' }}
                onPointerDown={() => startMove('right')}
                onPointerUp={stopMove}
                onPointerLeave={stopMove}
                title="Move Right (D / Right)"
              >
                <ArrowRight size={14} />
              </button>
              <div />
              <button
                className="cam-btn"
                style={{ padding: '4px', justifyContent: 'center', border: '1px solid var(--border-subtle)' }}
                onPointerDown={() => startMove('backward')}
                onPointerUp={stopMove}
                onPointerLeave={stopMove}
                title="Move Backward (S / Down)"
              >
                <ArrowDown size={14} />
              </button>
              <div />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <button
                className="cam-btn"
                style={{ fontSize: '0.7rem', padding: '0.3rem 0.55rem', border: '1px solid var(--border-subtle)' }}
                onPointerDown={() => startMove('up')}
                onPointerUp={stopMove}
                onPointerLeave={stopMove}
                title="Fly Up (E / Space)"
              >
                ▲ Up
              </button>
              <button
                className="cam-btn"
                style={{ fontSize: '0.7rem', padding: '0.3rem 0.55rem', border: '1px solid var(--border-subtle)' }}
                onPointerDown={() => startMove('down')}
                onPointerUp={stopMove}
                onPointerLeave={stopMove}
                title="Fly Down (Q / C)"
              >
                ▼ Down
              </button>
            </div>
          </div>
        )}

        {/* Floating X Exit Banner for BOTH Stand Focus and Locked Seat POV */}
        {heroMode === '3d' && (viewStage === 'stand' || (viewStage === 'seat' && selectedSeat)) && (
          <div
            style={{
              position: 'absolute',
              top: '88px',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 25,
              display: 'flex',
              alignItems: 'center',
              gap: '0.85rem',
              padding: '0.6rem 1rem',
              borderRadius: '999px',
              background: 'rgba(10, 10, 14, 0.9)',
              backdropFilter: 'blur(16px)',
              border: '1.5px solid var(--accent-gold)',
              boxShadow: '0 16px 40px rgba(0,0,0,0.65)',
            }}
          >
            <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#f8fafc' }}>
              {viewStage === 'seat' && selectedSeat
                ? `Seated: ${selectedZone.shortName} • Block ${selectedSeat.block} • Row ${selectedSeat.row} • Seat #${selectedSeat.seatNum}`
                : `${selectedZone.name} — Hover & click any chair to preview view`}
            </span>
            <button
              onClick={() => {
                if (viewStage === 'seat') {
                  handleSelectZone(selectedZoneId);
                } else {
                  setViewStage('overview');
                  setSelectedSeat(null);
                  setCameraPreset({ ...CAMERA_PRESETS[0] });
                }
              }}
              aria-label={viewStage === 'seat' ? 'Exit Seat View' : 'Exit Stand View'}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '28px',
                height: '28px',
                borderRadius: '999px',
                background: '#ef4444',
                color: '#ffffff',
                fontWeight: 800,
              }}
              title={viewStage === 'seat' ? 'Back to Stand' : 'Back to Overview'}
            >
              <X size={16} />
            </button>
          </div>
        )}

        {/* Bottom-Left Camera Presets & 3-Mode Lighting Controls (hidden while locked in Seat POV) */}
        {heroMode !== 'photos' && viewStage !== 'seat' && (
          <div className="hud-controls-bottom">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.35rem', fontSize: '0.75rem', color: 'var(--text-muted)', padding: '0 0.4rem' }}>
              <Camera size={14} /> Views:
            </span>
            {CAMERA_PRESETS.map((preset) => (
              <button
                key={preset.id}
                onClick={() => {
                  setSelectedSeat(null);
                  setViewStage(preset.id === 'tribune' || preset.id === 'virage_nord' ? 'stand' : 'overview');
                  if (preset.id === 'tribune' || preset.id === 'virage_nord') setSelectedZoneId(preset.id);
                  setCameraPreset({ ...preset });
                }}
                className={`cam-btn ${!selectedSeat && cameraPreset?.id === preset.id ? 'active' : ''}`}
              >
                {preset.label}
              </button>
            ))}
            <button
              onClick={() => setAutoRotate((a) => !a)}
              className={`cam-btn ${autoRotate ? 'active' : ''}`}
              title="Toggle smooth cinematic drone orbit"
            >
              <Video size={14} /> Drone
            </button>
            <div style={{ width: '1px', height: '20px', background: 'var(--border-subtle)', margin: '0 0.2rem' }} />
            <button
              onClick={() => setLightingMode('daylight')}
              className={`cam-btn ${lightingMode === 'daylight' ? 'active' : ''}`}
            >
              <Sun size={14} /> Day
            </button>
            <button
              onClick={() => setLightingMode('sunset')}
              className={`cam-btn ${lightingMode === 'sunset' ? 'active' : ''}`}
            >
              <Sunset size={14} /> Sunset
            </button>
            <button
              onClick={() => setLightingMode('night')}
              className={`cam-btn ${lightingMode === 'night' ? 'active' : ''}`}
            >
              <Moon size={14} /> Night
            </button>
            <button
              onClick={() => setIsRecordingReel((r) => !r)}
              className={`cam-btn ${isRecordingReel ? 'active' : ''}`}
              style={{ color: isRecordingReel ? '#ef4444' : '#f87171' }}
              title="Record a 14s 60fps cinematic video Reel of the 3D stadium"
            >
              <Film size={14} /> {isRecordingReel ? `REC ${reelSeconds}s/14s` : 'Record Reel'}
            </button>
            <div style={{ width: '1px', height: '20px', background: 'var(--border-subtle)', margin: '0 0.2rem' }} />
            <button
              onClick={() => setHudHidden((h) => !h)}
              className="cam-btn"
              title="Toggle HUD overlays for unobstructed view"
            >
              <EyeOff size={14} /> {hudHidden ? 'Show UI' : 'Clean View'}
            </button>
          </div>
        )}
      </section>

      {/* Upcoming Matches & Interactive Vector Stadium Map */}
      <section id="booking" className="section">
        <div className="section-header" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <span className="section-kicker" style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem' }}>
              <Radio size={13} color={matchesSource === 'live' ? '#22c55e' : '#d4af37'} />
              {matchesSource === 'live' ? 'Live Fixtures API • TheSportsDB (Team #139866)' : 'Matchday Box Office'}
            </span>
            <h2 className="section-title">Next CS Sfaxien Matches &amp; Stand Map</h2>
            <p style={{ color: 'var(--text-muted)', maxWidth: '640px' }}>
              Live upcoming Club Sportif Sfaxien fixtures and interactive architectural stadium map. Click any stand to preview in 3D and reserve seats.
            </p>
          </div>
          <button className="btn-outline" onClick={loadLiveMatches} disabled={matchesLoading}>
            <RefreshCw size={14} /> {matchesLoading ? 'Refreshing...' : 'Refresh Live Matches'}
          </button>
        </div>

        {lastResults.length > 0 && (
          <div
            style={{
              marginBottom: '1.5rem',
              padding: '0.85rem 1.15rem',
              borderRadius: '10px',
              background: 'rgba(255,255,255,0.04)',
              border: '1px solid var(--border-subtle)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '0.5rem',
              fontSize: '0.84rem',
            }}
          >
            <span>
              <strong style={{ color: 'var(--accent-gold)' }}>Latest Result:</strong>{' '}
              {lastResults[0].home} <strong>{lastResults[0].homeScore} - {lastResults[0].awayScore}</strong> {lastResults[0].away}
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              {lastResults[0].league} • {lastResults[0].date}
            </span>
          </div>
        )}

        <div className="grid-2" style={{ marginBottom: '2.5rem' }}>
          {matches.map((match) => (
            <div key={match.id} className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.35rem' }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--accent-gold)', textTransform: 'uppercase' }}>
                    {match.tag}
                  </span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>• {match.competition}</span>
                </div>
                <h3 className="font-display" style={{ fontSize: '1.35rem' }}>
                  {match.home} <span style={{ color: 'var(--text-muted)' }}>vs</span> {match.away}
                </h3>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.35rem' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.3rem' }}>
                    <Calendar size={14} /> {match.date} • {match.time}
                  </span>
                  {match.venue && (
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.25rem' }}>
                      <MapPin size={13} /> {match.venue}
                    </span>
                  )}
                </div>
              </div>
              <button className="btn-primary" onClick={() => openBookingFor(selectedZoneId, match.id)}>
                <Ticket size={15} /> Book Match
              </button>
            </div>
          ))}
        </div>

        {/* Interactive Architectural SVG Map */}
        <div style={{ marginBottom: '2.5rem' }}>
          <StadiumVectorMap
            selectedZoneId={selectedZoneId}
            onSelectZone={handleSelectZone}
          />
        </div>

        <div className="grid-4">
          {STADIUM_ZONES.map((zone) => (
            <div
              key={zone.id}
              className="card"
              style={{
                padding: 0,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                borderColor: selectedZoneId === zone.id ? 'var(--accent-gold)' : undefined,
              }}
            >
              <div>
                <div style={{ height: '140px', overflow: 'hidden' }}>
                  <img
                    src={zone.image}
                    alt={zone.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>
                <div style={{ padding: '1.15rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{zone.side}</span>
                    <span style={{ fontWeight: 800, color: 'var(--accent-gold)' }}>{zone.priceTND} TND</span>
                  </div>
                  <h3 className="font-display" style={{ fontSize: '1.2rem', marginBottom: '0.35rem' }}>{zone.name}</h3>
                  <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.65rem' }}>
                    {zone.description}
                  </p>
                  <div style={{ fontSize: '0.75rem', color: '#d1d5db' }}>
                    Capacity: <strong>{zone.capacity.toLocaleString()}</strong> • {zone.gate}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.5rem', padding: '0 1.15rem 1.15rem' }}>
                <a
                  href="#tour-3d"
                  onClick={() => handleSelectZone(zone.id)}
                  className="btn-outline"
                  style={{ flex: 1, textDecoration: 'none', fontSize: '0.8rem' }}
                >
                  <Eye size={14} /> 3D View
                </a>
                <button
                  className="btn-gold"
                  style={{ flex: 1, fontSize: '0.8rem' }}
                  onClick={() => openBookingFor(zone.id)}
                >
                  Book
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Real Stadium Photo Gallery */}
      <section id="gallery" className="section" style={{ paddingTop: '2rem' }}>
        <div className="section-header">
          <span className="section-kicker">Real Stade Taïeb Mhiri Photography</span>
          <h2 className="section-title">Inside &amp; Around the Arena</h2>
        </div>

        <div className="grid-4">
          {GALLERY_ITEMS.map((item, idx) => (
            <div
              key={idx}
              className="gallery-card"
              style={{ cursor: 'pointer' }}
              onClick={() => setLightboxItem(item)}
            >
              <div className="gallery-img-wrap" style={{ height: '190px' }}>
                <img src={item.src} alt={item.title} loading="lazy" />
              </div>
              <div style={{ padding: '1rem' }}>
                <h3 className="font-display" style={{ fontSize: '1.1rem', marginBottom: '0.3rem' }}>{item.title}</h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>{item.subtitle}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Stadium Info & Specifications */}
      <section id="stadium" className="section">
        <div className="section-header">
          <span className="section-kicker">Arena Architecture &amp; History</span>
          <h2 className="section-title">Stade Taïeb Mhiri Specifications</h2>
          <p style={{ color: 'var(--text-muted)', maxWidth: '720px' }}>
            Opened in 1938 as <em>Stade Henri Coudrec</em> and renamed after Tunisian nationalist leader Taïeb Mhiri, the arena was modernized for the 2004 Africa Cup of Nations and upgraded to CAF Category 3 standards.
          </p>
        </div>

        <div className="grid-4">
          <div className="card">
            <Users size={22} color="#d4af37" />
            <div className="font-display" style={{ fontSize: '2rem', marginTop: '0.5rem' }}>12,600</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>Official Seating Capacity across 4 stands</div>
          </div>
          <div className="card">
            <Sparkles size={22} color="#d4af37" />
            <div className="font-display" style={{ fontSize: '2rem', marginTop: '0.5rem' }}>1,200 LUX</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>CAF Category 3 Floodlighting &amp; Natural Grass</div>
          </div>
          <div className="card">
            <Calendar size={22} color="#d4af37" />
            <div className="font-display" style={{ fontSize: '2rem', marginTop: '0.5rem' }}>1938 / 2004</div>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>Inaugurated 1938 • Renovated for CAN 2004</div>
          </div>
          <div className="card">
            <MapPin size={22} color="#d4af37" />
            <div className="font-display" style={{ fontSize: '1.35rem', marginTop: '0.65rem' }}>Sfax, Tunisia</div>
            <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{CLUB_INFO.stadium.location}</div>
          </div>
        </div>
      </section>

      {/* CSS Club Heritage */}
      <section id="heritage" className="section" style={{ paddingBottom: '6rem' }}>
        <div className="section-header">
          <span className="section-kicker">Founded May 28, 1928 • El Ka7la Wel Bidha</span>
          <h2 className="section-title">Club Sportif Sfaxien Honours</h2>
          <p style={{ color: 'var(--text-muted)', maxWidth: '720px' }}>
            Originally founded as <em>Club Tunisien</em> in 1928 and adopting the iconic black-and-white Bianconeri stripes in 1962, CSS is one of Tunisia and Africa’s most decorated football institutions.
          </p>
        </div>

        <div className="grid-3">
          {CLUB_INFO.honours.map((h) => (
            <div key={h.title} className="card" style={{ display: 'flex', alignItems: 'flex-start', gap: '1rem' }}>
              <div
                style={{
                  minWidth: '48px',
                  height: '48px',
                  borderRadius: '10px',
                  background: 'rgba(212, 175, 55, 0.14)',
                  border: '1px solid rgba(212, 175, 55, 0.35)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--accent-gold)',
                }}
              >
                <Trophy size={22} />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: '0.5rem' }}>
                  <span className="font-display" style={{ fontSize: '1.6rem', color: 'var(--accent-gold)' }}>{h.count}×</span>
                  <h3 style={{ fontSize: '1rem', fontWeight: 700 }}>{h.title}</h3>
                </div>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{h.years}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer style={{ borderTop: '1px solid var(--border-subtle)', background: '#050506' }}>
        <div className="css-stripes" style={{ height: '6px' }} />
        <div
          style={{
            maxWidth: '1240px',
            margin: '0 auto',
            padding: '2rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '1rem',
            fontSize: '0.84rem',
            color: 'var(--text-muted)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Shield size={16} color="#d4af37" />
            <span>
              <strong>Club Sportif Sfaxien</strong> — Stade Taïeb Mhiri 3D Experience &amp; Booking
            </span>
          </div>
          <div>{CLUB_INFO.stadium.location} • {CLUB_INFO.stadium.coordinates}</div>
        </div>
      </footer>

      {/* Lightbox Modal for Gallery */}
      {lightboxItem && (
        <div className="modal-backdrop" onClick={() => setLightboxItem(null)}>
          <div
            style={{ maxWidth: '920px', width: '100%', background: '#111115', borderRadius: '14px', overflow: 'hidden', border: '1px solid var(--border-strong)' }}
            onClick={(e) => e.stopPropagation()}
          >
            <img src={lightboxItem.src} alt={lightboxItem.title} style={{ width: '100%', maxHeight: '72vh', objectFit: 'contain', background: '#000' }} />
            <div style={{ padding: '1rem 1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 className="font-display" style={{ fontSize: '1.25rem' }}>{lightboxItem.title}</h3>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>{lightboxItem.subtitle}</p>
              </div>
              <button className="btn-outline" onClick={() => setLightboxItem(null)}>
                <X size={16} /> Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Modal */}
      <BookingModal
        key={`${selectedZoneId}-${bookingMatchId}-${bookingOpen}`}
        isOpen={bookingOpen}
        onClose={() => setBookingOpen(false)}
        initialZoneId={selectedZoneId}
        initialMatchId={bookingMatchId}
        matches={matches}
      />
    </div>
  );
}
