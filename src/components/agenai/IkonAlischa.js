import React from 'react';
import PropTypes from 'prop-types';

// Ikon Alischa: gelembung chat berbentuk kepala bot (antena, telinga, ekor gelembung) berisi maskot kartun bergaya logo PEMA:
// delapan kelopak biru mengelilingi wajah hijau yang tersenyum (mengikuti bunga pada logo PEMA, dibuat vektor agar tajam di ukuran kecil).
const UNGU = '#673ab7';
const KELOPAK = Array.from({ length: 8 }, (_, i) => i * 45);

const IkonAlischa = ({ className }) => (
  <svg className={className} viewBox="0 0 64 64" role="img" aria-hidden="true" focusable="false">
    <defs>
      <radialGradient id="alischa-wajah" cx="50%" cy="42%" r="62%">
        <stop offset="0" stopColor="#9cf0b8" />
        <stop offset="1" stopColor="#3fbf86" />
      </radialGradient>
      <linearGradient id="alischa-kelopak" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#2f86e8" />
        <stop offset="1" stopColor="#0b5fc4" />
      </linearGradient>
    </defs>
    {/* antena */}
    <line x1="32" y1="12" x2="32" y2="6.5" stroke={UNGU} strokeWidth="3.6" strokeLinecap="round" />
    <circle cx="32" cy="5" r="3.2" fill={UNGU} />
    {/* telinga */}
    <rect x="2.5" y="26" width="6" height="14" rx="3" fill={UNGU} />
    <rect x="55.5" y="26" width="6" height="14" rx="3" fill={UNGU} />
    {/* ekor gelembung chat */}
    <path d="M17 47 L12 60 L29 49" fill="#fff" stroke={UNGU} strokeWidth="4.6" strokeLinejoin="round" />
    {/* badan gelembung */}
    <rect x="8" y="12" width="48" height="38" rx="13" fill="#fff" stroke={UNGU} strokeWidth="4.6" />
    <line x1="18" y1="49.6" x2="27.5" y2="49.6" stroke="#fff" strokeWidth="5" />
    {/* maskot: kelopak biru bergaya bunga PEMA + wajah hijau */}
    <g transform="translate(32 31)">
      {KELOPAK.map((sudut) => (
        <ellipse key={sudut} cx="0" cy="-10.4" rx="3.4" ry="5.1" fill="url(#alischa-kelopak)" transform={`rotate(${sudut})`} />
      ))}
      <circle r="9" fill="url(#alischa-wajah)" />
      {/* mata besar dengan kilau */}
      <ellipse cx="-3.3" cy="-1.4" rx="1.9" ry="2.5" fill="#1f2a44" />
      <ellipse cx="3.3" cy="-1.4" rx="1.9" ry="2.5" fill="#1f2a44" />
      <circle cx="-2.7" cy="-2.4" r="0.75" fill="#fff" />
      <circle cx="3.9" cy="-2.4" r="0.75" fill="#fff" />
      {/* pipi dan senyum */}
      <circle cx="-5.6" cy="2.6" r="1.4" fill="#ff8fa3" opacity="0.7" />
      <circle cx="5.6" cy="2.6" r="1.4" fill="#ff8fa3" opacity="0.7" />
      <path d="M-3.2 3 Q0 6.4 3.2 3" fill="none" stroke="#1f2a44" strokeWidth="1.3" strokeLinecap="round" />
    </g>
  </svg>
);

IkonAlischa.propTypes = { className: PropTypes.string };
IkonAlischa.defaultProps = { className: '' };

export default IkonAlischa;
