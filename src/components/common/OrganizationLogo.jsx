import React from 'react';

const LOGO_BY_CODE = {
  UACSC: 'UACSC_LOGO.png',
  AAA: 'AAA.png',
  BACC: 'BACC.png',
  'BHS-PHS': 'BHS-PHS.jpg',
  BATAS: 'BATAS_logo.png',
  CHARMS: 'CHARMS_Logo.png',
  CREATE: 'CREATE_LOGO.jpg',
  ICEP: 'ICPEP.png',
  JPIA: 'JPIA UA.png',
  JPPhA: 'JPPA.png',
  LEAD: 'LEAD.png',
  LTSP: 'LTSP_LOGO.JPEG',
  MCSA: 'MCSA.png',
  NSC: 'NSC LOGO.png',
  'PICE-UA': 'PICE UA.png',
  PIIE: 'PIIE_Logo.png',
  PsychSoc: 'PsychSoc.png',
  SSITE: 'SSITE.png'
};

export function getOrganizationLogoUrl(shortCode) {
  const filename = LOGO_BY_CODE[shortCode];
  return filename ? `/rso-logos/${encodeURIComponent(filename)}` : null;
}

export default function OrganizationLogo({ shortCode, name, className = '' }) {
  const src = getOrganizationLogoUrl(shortCode);
  if (!src) return null;
  return (
    <span className={`portal-logo-frame ${className}`}>
      <img src={src} alt={`${name || shortCode} logo`} className="portal-logo-image" />
    </span>
  );
}
