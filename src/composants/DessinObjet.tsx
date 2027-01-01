// Dessins des objets de l'inventaire : ils servent tant que l'objet n'a pas d'image. La couleur d'une potion teinte son flacon.
import type { ReactNode } from 'react';
import { COULEURS } from '../services/inventaire';

const SIGNES: Record<string, ReactNode> = {
  flamme: <path d="M40 30c6 6 8 9 8 13a8 8 0 01-16 0c0-3 2-5 4-7 0 3 1 4 2 4 2-2 2-6 2-10z" fill="#c4472f" />,
  coeur: <path d="M40 48c-8-6-9-10-7-13 2-2.500 5.500-2 7 1 1.500-3 5-3.500 7-1 2 3 1 7-7 13z" fill="#a8487e" />,
  oeil: <><path d="M30 40q10-9 20 0-10 9-20 0z" fill="none" stroke="#3f63a0" strokeWidth="2" /><circle cx="40" cy="40" r="3.500" fill="#3f63a0" /></>,
  etoile: <path d="M40 30l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" fill="#7a5a9c" />,
};
const OBJETS: Record<string, ReactNode> = {
  trousse: <><path d="M29 24v-6a5 5 0 015-5h12a5 5 0 015 5v6" fill="none" stroke="#5d3b2a" strokeWidth="4" /><rect x="11" y="23" width="58" height="42" rx="7" fill="#8f5e3a" stroke="#4b2d19" strokeWidth="2" /><path d="M11 36h58" stroke="#4b2d19" strokeWidth="2" /><circle cx="40" cy="45" r="13" fill="#efe6d2" stroke="#4b2d19" strokeWidth="1.500" /><path d="M37 37h6v5h5v6h-5v5h-6v-5h-5v-6h5z" fill="#c9443a" /></>,
  epee: <g transform="rotate(45 40 40)"><path d="M37 6h6l1 40h-8z" fill="#dfe5ee" stroke="#8b93a3" /><path d="M40 8v38" stroke="#a7afbd" strokeWidth="1.500" /><path d="M40 50c-6-6-14-5-20-1 6 0 10 2 13 5h14c3-3 7-5 13-5-6-4-14-5-20 1z" fill="#d4b26a" stroke="#7d6025" /><rect x="37" y="54" width="6" height="14" fill="#5d3b2a" /><circle cx="40" cy="71" r="4" fill="#d4b26a" /></g>,
  baton: <><g transform="rotate(35 40 40)"><rect x="37" y="16" width="6" height="58" rx="3" fill="#a9d8e6" fillOpacity=".65" stroke="#dff4fb" /><path d="M40 3l8 9-8 10-8-10z" fill="#c9eef8" fillOpacity=".85" stroke="#fff" /></g><circle cx="58" cy="18" r="13" fill="#a9d8e6" fillOpacity=".16" /></>,
  peigne: <><path d="M14 34q26-22 52 0v8H14z" fill="#cfd4de" stroke="#8d94a3" strokeWidth="1.500" /><path d="M17 42v20M23 42v21M29 42v22M35 42v22M41 42v22M47 42v22M53 42v21M59 42v20M64 42v18" stroke="#cfd4de" strokeWidth="3" strokeLinecap="round" /><circle cx="40" cy="31" r="4" fill="#5fa8d3" /><circle cx="28" cy="34" r="3" fill="#b0506a" /><circle cx="52" cy="34" r="3" fill="#b0506a" /></>,
  etui: <g transform="rotate(-35 40 40)"><rect x="12" y="29" width="56" height="22" rx="6" fill="#7a4d2e" stroke="#4b2d19" strokeWidth="2" /><rect x="50" y="27" width="16" height="26" rx="5" fill="#8f5e3a" stroke="#4b2d19" strokeWidth="2" /><path d="M20 29v22M44 29v22" stroke="#d4b26a" strokeWidth="2.500" /></g>,
  grenouille: <><path d="M13 60c-6-13 3-26 14-23 7-9 19-9 26 0 11-3 20 10 14 23z" fill="#3f9470" stroke="#1f5a44" strokeWidth="2" strokeLinejoin="round" /><path d="M10 62c6-6 12-6 18 0zM52 62c6-6 12-6 18 0z" fill="#58b38b" stroke="#1f5a44" strokeWidth="1.500" /><path d="M22 36c0-12 36-12 36 0 4 8-6 14-18 14s-22-6-18-14z" fill="#58b38b" stroke="#1f5a44" strokeWidth="2" /><circle cx="28" cy="25" r="7.500" fill="#d4a93b" stroke="#1f5a44" strokeWidth="2" /><circle cx="52" cy="25" r="7.500" fill="#d4a93b" stroke="#1f5a44" strokeWidth="2" /><circle cx="26" cy="23" r="2" fill="#fff3c4" /><circle cx="50" cy="23" r="2" fill="#fff3c4" /><path d="M27 40q13 7 26 0" fill="none" stroke="#1f5a44" strokeWidth="2" strokeLinecap="round" /></>,
  gemme: <><path d="M24 26h32l10 13-26 27-26-27z" fill="#8a7bd8" stroke="#d5ccff" strokeWidth="1.500" strokeLinejoin="round" /><path d="M14 39h52M24 26l8 13 8 27 8-27 8-13M32 39l8-13 8 13" fill="none" stroke="#d5ccff" strokeWidth="1.200" /></>,
};

function Potion({ couleur }: { couleur?: string }) {
  const vide = couleur === 'Incolore';
  return <>
    <path d="M33 14h14v16l15 26a9 9 0 01-8 13H26a9 9 0 01-8-13l15-26z" fill="#c9d3e0" fillOpacity=".13" stroke="#c9d3e0" strokeWidth="2.400" strokeLinejoin="round" />
    <path d="M27.500 43h25l7.500 13.500a6.500 6.500 0 01-6 9.500H26a6.500 6.500 0 01-6-9.500z" fill={COULEURS[couleur ?? ''] ?? COULEURS.Violet} fillOpacity={vide ? 0.22 : 1} stroke={vide ? '#e8f0fa' : 'none'} strokeDasharray="3 3" />
    <ellipse cx="40" cy="43" rx="12.500" ry="2.600" fill="#fff" fillOpacity=".28" /><circle cx="33" cy="55" r="2.400" fill="#fff" fillOpacity=".5" /><circle cx="43" cy="51" r="1.600" fill="#fff" fillOpacity=".5" /><circle cx="47" cy="59" r="2" fill="#fff" fillOpacity=".35" />
    <rect x="31" y="8" width="18" height="8" rx="2.500" fill="#8a5f3a" /><path d="M31 27h18" stroke="#d4b26a" strokeWidth="3" />
  </>;
}

function Parchemin({ signe }: { signe?: string }) {
  return <>
    <path d="M20 18h40v44H20z" fill="#e3cfa0" stroke="#a5834d" strokeWidth="1.500" />
    <rect x="14" y="11" width="52" height="10" rx="5" fill="#c9ac72" stroke="#8a6a38" strokeWidth="1.500" /><rect x="14" y="59" width="52" height="10" rx="5" fill="#c9ac72" stroke="#8a6a38" strokeWidth="1.500" />
    <circle cx="40" cy="40" r="13" fill="none" stroke="#8a6a38" strokeWidth="1.500" />{SIGNES[signe ?? ''] ?? SIGNES.etoile}
  </>;
}

export function DessinObjet({ categorie, couleur, dessin }: { categorie: string; couleur?: string; dessin?: string }) {
  return (
    <svg viewBox="0 0 80 80" aria-hidden="true">
      {categorie === 'potion' && !OBJETS[dessin ?? ''] ? <Potion couleur={couleur} /> : categorie === 'parchemin' ? <Parchemin signe={dessin} /> : OBJETS[dessin ?? ''] ?? OBJETS.gemme}
    </svg>
  );
}
