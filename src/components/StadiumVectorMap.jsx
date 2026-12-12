import React from 'react';
import { STADIUM_ZONES } from '../data/stadiumData';

export default function StadiumVectorMap({ selectedZoneId, onSelectZone }) {
  const getZone = (id) => STADIUM_ZONES.find((z) => z.id === id);

  const isSel = (id) => selectedZoneId === id;

  return (
    <div
      style={{
        background: '#0d0e12',
        border: '1px solid var(--border-subtle)',
        borderRadius: '16px',
        padding: '1.25rem',
        display: 'flex',
        flexDirection: 'column',
        gap: '0.85rem',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div>
          <span className="section-kicker">Interactive Stadium Plan</span>
          <h3 className="font-display" style={{ fontSize: '1.35rem', textTransform: 'uppercase' }}>
            Click a Stand to Inspect & Book
          </h3>
        </div>
        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Stade Taïeb Mhiri • 12,600 Capacity
        </span>
      </div>

      <svg
        viewBox="0 0 640 420"
        style={{ width: '100%', maxHeight: '380px', userSelect: 'none' }}
        role="img"
        aria-label="Interactive Stade Taïeb Mhiri Seating Map"
      >
        {/* Outer Track Apron */}
        <rect x="115" y="75" width="410" height="270" rx="115" fill="#7c3323" stroke="#572216" strokeWidth="3" />

        {/* Natural Grass Pitch */}
        <rect x="165" y="112" width="310" height="196" rx="6" fill="#2f6b27" stroke="#ffffff" strokeWidth="2.5" />
        {/* Pitch Markings */}
        <line x1="320" y1="112" x2="320" y2="308" stroke="rgba(255,255,255,0.85)" strokeWidth="2" />
        <circle cx="320" cy="210" r="32" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2" />
        <circle cx="320" cy="210" r="3" fill="#ffffff" />
        {/* Penalty Boxes */}
        <rect x="165" y="152" width="52" height="116" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2" />
        <rect x="423" y="152" width="52" height="116" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="2" />

        {/* 1. Tribune d'Honneur (Top / West Covered Stand) */}
        <g onClick={() => onSelectZone('tribune')} style={{ cursor: 'pointer' }}>
          <rect
            x="160"
            y="18"
            width="320"
            height="50"
            rx="10"
            fill={isSel('tribune') ? '#d4af37' : '#f4f4f5'}
            stroke={isSel('tribune') ? '#ffffff' : '#52525b'}
            strokeWidth="2.5"
          />
          <text
            x="320"
            y="41"
            textAnchor="middle"
            fill="#09090b"
            fontFamily="Oswald, sans-serif"
            fontSize="16"
            fontWeight="700"
          >
            TRIBUNE D&apos;HONNEUR (VIP) — {getZone('tribune')?.priceTND} TND
          </text>
          <text x="320" y="58" textAnchor="middle" fill="#27272a" fontSize="11" fontWeight="600">
            Covered • C S S Seats • Gate A
          </text>
        </g>

        {/* 2. Gradins Pelouse (Bottom / East Lateral Stand) */}
        <g onClick={() => onSelectZone('pelouse')} style={{ cursor: 'pointer' }}>
          <rect
            x="160"
            y="352"
            width="320"
            height="50"
            rx="10"
            fill={isSel('pelouse') ? '#d4af37' : '#d4d4d8'}
            stroke={isSel('pelouse') ? '#ffffff' : '#52525b'}
            strokeWidth="2.5"
          />
          <text
            x="320"
            y="375"
            textAnchor="middle"
            fill="#09090b"
            fontFamily="Oswald, sans-serif"
            fontSize="16"
            fontWeight="700"
          >
            GRADINS PELOUSE — {getZone('pelouse')?.priceTND} TND
          </text>
          <text x="320" y="392" textAnchor="middle" fill="#27272a" fontSize="11" fontWeight="600">
            East Lateral Stand • 4,200 Seats • Gate B &amp; C
          </text>
        </g>

        {/* 3. Virage Nord (Left Curved Ultras Stand) */}
        <g onClick={() => onSelectZone('virage_nord')} style={{ cursor: 'pointer' }}>
          <path
            d="M 110 75 A 135 135 0 0 0 110 345 L 145 315 A 100 105 0 0 1 145 105 Z"
            fill={isSel('virage_nord') ? '#d4af37' : '#27272a'}
            stroke={isSel('virage_nord') ? '#ffffff' : '#71717a'}
            strokeWidth="2.5"
          />
          <text
            x="74"
            y="206"
            textAnchor="middle"
            fill={isSel('virage_nord') ? '#09090b' : '#ffffff'}
            fontFamily="Oswald, sans-serif"
            fontSize="14"
            fontWeight="700"
            transform="rotate(-90, 74, 206)"
          >
            VIRAGE NORD (ULTRAS) • {getZone('virage_nord')?.priceTND} TND
          </text>
        </g>

        {/* 4. Virage Sud (Right Curved Stand) */}
        <g onClick={() => onSelectZone('virage_sud')} style={{ cursor: 'pointer' }}>
          <path
            d="M 530 75 A 135 135 0 0 1 530 345 L 495 315 A 100 105 0 0 0 495 105 Z"
            fill={isSel('virage_sud') ? '#d4af37' : '#3f3f46'}
            stroke={isSel('virage_sud') ? '#ffffff' : '#71717a'}
            strokeWidth="2.5"
          />
          <text
            x="566"
            y="206"
            textAnchor="middle"
            fill={isSel('virage_sud') ? '#09090b' : '#ffffff'}
            fontFamily="Oswald, sans-serif"
            fontSize="14"
            fontWeight="700"
            transform="rotate(90, 566, 206)"
          >
            VIRAGE SUD • {getZone('virage_sud')?.priceTND} TND
          </text>
        </g>
      </svg>
    </div>
  );
}
