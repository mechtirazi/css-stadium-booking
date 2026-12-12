import React, { useMemo, useState } from 'react';
import { X, CheckCircle2, Calendar, MapPin, Ticket, QrCode, ShieldCheck, ArrowRight } from 'lucide-react';
import { STADIUM_ZONES, UPCOMING_MATCHES } from '../data/stadiumData';

function generateOccupiedSeats(zoneId, matchId) {
  // Deterministic pseudo-random occupied seats per match & zone
  const seed = (zoneId + matchId).split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  const occupied = new Set();
  const zone = STADIUM_ZONES.find((z) => z.id === zoneId);
  if (!zone) return occupied;

  zone.rows.forEach((row, rIdx) => {
    for (let s = 1; s <= zone.seatsPerRow; s++) {
      if ((seed + rIdx * 7 + s * 13) % 5 === 0) {
        occupied.add(`${row}-${s}`);
      }
    }
  });
  return occupied;
}

export default function BookingModal({ isOpen, onClose, initialZoneId, initialMatchId, matches = UPCOMING_MATCHES }) {
  const matchList = matches.length > 0 ? matches : UPCOMING_MATCHES;
  const [step, setStep] = useState(1); // 1: Match & Zone, 2: Seats, 3: Supporter Info, 4: E-Ticket
  const [matchId, setMatchId] = useState(initialMatchId || matchList[0].id);
  const [zoneId, setZoneId] = useState(initialZoneId || STADIUM_ZONES[0].id);
  const [selectedSeats, setSelectedSeats] = useState([]);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [hospitalityAddon, setHospitalityAddon] = useState(false);

  const selectedMatch = useMemo(
    () => matchList.find((m) => m.id === matchId) || matchList[0],
    [matchList, matchId]
  );
  const selectedZone = useMemo(
    () => STADIUM_ZONES.find((z) => z.id === zoneId) || STADIUM_ZONES[0],
    [zoneId]
  );
  const occupiedSeats = useMemo(() => generateOccupiedSeats(zoneId, matchId), [zoneId, matchId]);

  const bookingRef = useMemo(() => {
    const code = Math.abs(
      (fullName + matchId + zoneId + selectedSeats.join(',')).split('').reduce((a, b) => (a * 31 + b.charCodeAt(0)) | 0, 7)
    );
    return `CSS-${String(code).slice(0, 6).padStart(6, '0')}`;
  }, [fullName, matchId, zoneId, selectedSeats]);

  if (!isOpen) return null;

  const toggleSeat = (seatCode) => {
    setSelectedSeats((prev) =>
      prev.includes(seatCode) ? prev.filter((s) => s !== seatCode) : prev.length < 6 ? [...prev, seatCode] : prev
    );
  };

  const ticketSubtotal = selectedSeats.length * selectedZone.priceTND;
  const addonTotal = hospitalityAddon ? selectedSeats.length * 15 : 0;
  const grandTotal = ticketSubtotal + addonTotal;

  const handleZoneChange = (newZoneId) => {
    setZoneId(newZoneId);
    setSelectedSeats([]);
  };

  const handleConfirmBooking = (e) => {
    e.preventDefault();
    if (!fullName.trim() || !email.trim()) return;
    setStep(4);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingBottom: '1rem',
            borderBottom: '1px solid var(--border-subtle)',
            marginBottom: '1.25rem',
          }}
        >
          <div>
            <span className="section-kicker">Stade Taïeb Mhiri • Official Box Office</span>
            <h2 className="font-display" style={{ fontSize: '1.65rem', textTransform: 'uppercase' }}>
              {step === 4 ? 'Digital Matchday Pass' : 'Book Your Bianconeri Seat'}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close booking modal"
            style={{
              padding: '0.45rem',
              borderRadius: '8px',
              background: 'rgba(255,255,255,0.08)',
            }}
          >
            <X size={20} />
          </button>
        </div>

        {/* Stepper */}
        {step < 4 && (
          <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem' }}>
            {['1. Match & Stand', '2. Select Seats', '3. Supporter Details'].map((label, idx) => {
              const stepNum = idx + 1;
              const active = step === stepNum;
              const done = step > stepNum;
              return (
                <div
                  key={label}
                  style={{
                    flex: 1,
                    padding: '0.5rem 0.75rem',
                    borderRadius: '8px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    textAlign: 'center',
                    background: active
                      ? '#ffffff'
                      : done
                      ? 'rgba(34, 197, 94, 0.16)'
                      : 'rgba(255, 255, 255, 0.05)',
                    color: active ? '#070708' : done ? '#4ade80' : '#9ca3af',
                    border: '1px solid rgba(255,255,255,0.1)',
                  }}
                >
                  {label}
                </div>
              );
            })}
          </div>
        )}

        {/* STEP 1: Match & Stand */}
        {step === 1 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.6rem', color: '#d1d5db' }}>
                Select Upcoming Match at Stade Taïeb Mhiri
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0.75rem' }}>
                {matchList.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => {
                      setMatchId(m.id);
                      setSelectedSeats([]);
                    }}
                    style={{
                      textAlign: 'left',
                      padding: '0.9rem',
                      borderRadius: '10px',
                      border: matchId === m.id ? '1.5px solid var(--accent-gold)' : '1px solid var(--border-subtle)',
                      background: matchId === m.id ? 'rgba(212, 175, 55, 0.1)' : 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--accent-gold)', fontWeight: 700 }}>
                      <span>{m.tag.toUpperCase()}</span>
                      <span>{m.availability}</span>
                    </div>
                    <div style={{ fontWeight: 700, fontSize: '0.98rem', marginTop: '0.25rem' }}>
                      {m.home} vs {m.away}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>
                      {m.date} • {m.time}
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 600, marginBottom: '0.6rem', color: '#d1d5db' }}>
                Choose Stadium Stand / Zone
              </label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.75rem' }}>
                {STADIUM_ZONES.map((z) => (
                  <button
                    key={z.id}
                    type="button"
                    onClick={() => handleZoneChange(z.id)}
                    style={{
                      textAlign: 'left',
                      padding: '0.9rem',
                      borderRadius: '10px',
                      border: zoneId === z.id ? '1.5px solid #ffffff' : '1px solid var(--border-subtle)',
                      background: zoneId === z.id ? 'rgba(255,255,255,0.1)' : 'rgba(255,255,255,0.03)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontWeight: 700, fontSize: '0.92rem' }}>{z.shortName}</span>
                      <span style={{ fontWeight: 800, color: 'var(--accent-gold)' }}>{z.priceTND} TND</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '0.25rem' }}>{z.side}</div>
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.5rem' }}>
              <button className="btn-primary" onClick={() => setStep(2)}>
                Choose Seats <ArrowRight size={16} />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Interactive Seat Map */}
        {step === 2 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div>
                <div style={{ fontWeight: 700 }}>{selectedZone.name}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Click up to 6 available seats • {selectedZone.priceTND} TND / seat
                </div>
              </div>
              <div style={{ display: 'flex', gap: '0.85rem', fontSize: '0.75rem', color: '#d1d5db' }}>
                <span>⬜ Available</span>
                <span style={{ color: 'var(--accent-gold)' }}>🟨 Selected</span>
                <span style={{ color: '#f87171' }}>🟥 Occupied</span>
              </div>
            </div>

            <div
              style={{
                textAlign: 'center',
                fontSize: '0.72rem',
                letterSpacing: '0.15em',
                textTransform: 'uppercase',
                color: '#4ade80',
                padding: '0.35rem',
                borderBottom: '2px solid rgba(74, 222, 128, 0.35)',
              }}
            >
              ▼ Pitch Direction — Stade Taïeb Mhiri ▼
            </div>

            <div className="seat-grid">
              {selectedZone.rows.map((row) => (
                <div key={row} className="seat-row">
                  <span style={{ width: '48px', fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    {row}
                  </span>
                  {Array.from({ length: selectedZone.seatsPerRow }, (_, i) => {
                    const seatNum = i + 1;
                    const code = `${row}-${seatNum}`;
                    const isTaken = occupiedSeats.has(code);
                    const isSel = selectedSeats.includes(code);
                    return (
                      <button
                        key={code}
                        type="button"
                        disabled={isTaken}
                        onClick={() => toggleSeat(code)}
                        className={`seat-btn ${isSel ? 'selected' : ''} ${isTaken ? 'taken' : ''}`}
                        title={isTaken ? `${code} (Occupied)` : `${code} (${selectedZone.priceTND} TND)`}
                      >
                        {seatNum}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                paddingTop: '0.5rem',
                flexWrap: 'wrap',
                gap: '0.75rem',
              }}
            >
              <button className="btn-outline" onClick={() => setStep(1)}>
                Back
              </button>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                <span style={{ fontSize: '0.88rem', color: '#d1d5db' }}>
                  Selected: <strong>{selectedSeats.length}</strong> ({ticketSubtotal} TND)
                </span>
                <button
                  className="btn-primary"
                  disabled={selectedSeats.length === 0}
                  style={{ opacity: selectedSeats.length === 0 ? 0.5 : 1 }}
                  onClick={() => setStep(3)}
                >
                  Continue <ArrowRight size={16} />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: Supporter Info */}
        {step === 3 && (
          <form onSubmit={handleConfirmBooking} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <div
              style={{
                padding: '0.9rem 1rem',
                borderRadius: '10px',
                background: 'rgba(255,255,255,0.04)',
                border: '1px solid var(--border-subtle)',
                display: 'flex',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '0.5rem',
              }}
            >
              <div>
                <div style={{ fontWeight: 700 }}>{selectedMatch.home} vs {selectedMatch.away}</div>
                <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {selectedZone.name} • Seats: {selectedSeats.join(', ')}
                </div>
              </div>
              <div style={{ fontWeight: 800, fontSize: '1.15rem', color: 'var(--accent-gold)' }}>
                {grandTotal} TND
              </div>
            </div>

            <div className="grid-2">
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '0.35rem', color: '#d1d5db' }}>
                  Full Name *
                </label>
                <input
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Yassine Ben Ali"
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-strong)',
                    background: '#09090b',
                    color: '#fff',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '0.35rem', color: '#d1d5db' }}>
                  Email Address *
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="supporter@css.tn"
                  style={{
                    width: '100%',
                    padding: '0.65rem 0.85rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-strong)',
                    background: '#09090b',
                    color: '#fff',
                  }}
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.8rem', marginBottom: '0.35rem', color: '#d1d5db' }}>
                Phone Number (Tunisia +216)
              </label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+216 XX XXX XXX"
                style={{
                  width: '100%',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-strong)',
                  background: '#09090b',
                  color: '#fff',
                }}
              />
            </div>

            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.65rem',
                padding: '0.75rem',
                borderRadius: '10px',
                border: '1px solid var(--border-subtle)',
                background: 'rgba(212, 175, 55, 0.06)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={hospitalityAddon}
                onChange={(e) => setHospitalityAddon(e.target.checked)}
              />
              <span style={{ fontSize: '0.85rem' }}>
                Add <strong>Bianconero Matchday Scarf & Lounge Refreshment</strong> (+15 TND / seat)
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
              <button type="button" className="btn-outline" onClick={() => setStep(2)}>
                Back
              </button>
              <button type="submit" className="btn-gold">
                <Ticket size={17} /> Confirm & Generate E-Ticket ({grandTotal} TND)
              </button>
            </div>
          </form>
        )}

        {/* STEP 4: E-Ticket Confirmation */}
        {step === 4 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.75rem',
                padding: '0.9rem 1rem',
                borderRadius: '10px',
                background: 'rgba(34, 197, 94, 0.14)',
                border: '1px solid rgba(34, 197, 94, 0.35)',
                color: '#86efac',
              }}
            >
              <CheckCircle2 size={22} />
              <div>
                <strong>Reservation Confirmed!</strong> Your digital pass for Stade Taïeb Mhiri is ready.
              </div>
            </div>

            <div
              style={{
                borderRadius: '14px',
                overflow: 'hidden',
                border: '1px solid var(--border-strong)',
                background: '#0a0a0d',
              }}
            >
              <div className="css-stripes" style={{ height: '10px' }} />
              <div style={{ padding: '1.25rem', display: 'flex', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--accent-gold)', fontWeight: 700, letterSpacing: '0.1em' }}>
                    {selectedMatch.competition.toUpperCase()}
                  </span>
                  <h3 className="font-display" style={{ fontSize: '1.5rem' }}>
                    {selectedMatch.home} vs {selectedMatch.away}
                  </h3>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', color: '#d1d5db' }}>
                    <Calendar size={15} /> {selectedMatch.date} at {selectedMatch.time}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.84rem', color: '#d1d5db' }}>
                    <MapPin size={15} /> Stade Taïeb Mhiri — {selectedZone.gate}
                  </div>
                  <div style={{ marginTop: '0.5rem', fontSize: '0.88rem' }}>
                    <strong>Supporter:</strong> {fullName} ({email})
                  </div>
                  <div style={{ fontSize: '0.88rem' }}>
                    <strong>Stand:</strong> {selectedZone.name} • <strong>Seats:</strong> {selectedSeats.join(', ')}
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    padding: '1rem',
                    borderRadius: '12px',
                    background: '#ffffff',
                    color: '#070708',
                    minWidth: '150px',
                  }}
                >
                  <QrCode size={84} strokeWidth={1.6} />
                  <span style={{ fontWeight: 800, fontSize: '0.85rem', marginTop: '0.35rem' }}>{bookingRef}</span>
                  <span style={{ fontSize: '0.7rem', color: '#52525b' }}>Total: {grandTotal} TND</span>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                <ShieldCheck size={15} /> Valid for CAF Cat. 3 Turnstile Scan
              </span>
              <div style={{ display: 'flex', gap: '0.75rem' }}>
                <button className="btn-outline" onClick={() => window.print()}>
                  Print Pass
                </button>
                <button className="btn-primary" onClick={onClose}>
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
