/** LogoRuche : marque graphique de la plateforme — une abeille dans une
 * alvéole, inspirée du sceau de l'ENSPD (Université de Douala) qui porte
 * l'abeille et la ruche, symboles du travail collectif. Le tracé est le
 * même que public/favicon.svg : un seul dessin, décliné partout. */

import { useId } from 'react'

export function LogoRuche({ className = 'h-9 w-9', titre = 'La Ruche' }) {
  const id = useId()
  const fond = `rucheFond-${id.replace(/[:«»]/g, '')}`
  return (
    <svg viewBox="0 0 64 64" className={className} role="img" aria-label={titre}>
      <defs>
        <linearGradient id={fond} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0F5CAD" />
          <stop offset="1" stopColor="#04305C" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill={`url(#${fond})`} />
      {/* alvéoles satellites */}
      <path d="M13 7.5l4.76 2.75v5.5L13 18.5l-4.76-2.75v-5.5z" fill="#FFC72C" opacity=".42" />
      <path d="M51 45.5l4.76 2.75v5.5L51 56.5l-4.76-2.75v-5.5z" fill="#FFC72C" opacity=".34" />
      {/* alvéole principale */}
      <path d="M32 12l14.72 8.5v17L32 46l-14.72-8.5v-17z" fill="#0A4178" stroke="#FFC72C" strokeWidth="3" strokeLinejoin="round" />
      {/* ailes */}
      <ellipse cx="25" cy="20.5" rx="6" ry="3" transform="rotate(-38 25 20.5)" fill="#E8F1FA" opacity=".92" />
      <ellipse cx="39" cy="20.5" rx="6" ry="3" transform="rotate(38 39 20.5)" fill="#E8F1FA" opacity=".92" />
      {/* antennes */}
      <path d="M30.9 18.2q-1.5-2.6-2.9-3" fill="none" stroke="#FFC72C" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M33.1 18.2q1.5-2.6 2.9-3" fill="none" stroke="#FFC72C" strokeWidth="1.3" strokeLinecap="round" />
      {/* tête */}
      <circle cx="32" cy="20.8" r="3.2" fill="#041F3C" />
      {/* corps rayé */}
      <ellipse cx="32" cy="31" rx="6.5" ry="8" fill="#FFC72C" />
      <rect x="26.3" y="26" width="11.4" height="2.4" rx="1.2" fill="#062E56" />
      <rect x="25.5" y="29.8" width="13" height="2.4" rx="1.2" fill="#062E56" />
      <rect x="26.3" y="33.6" width="11.4" height="2.4" rx="1.2" fill="#062E56" />
      {/* dard */}
      <path d="M31 38.5h2L32 41.5z" fill="#FFC72C" />
    </svg>
  )
}
