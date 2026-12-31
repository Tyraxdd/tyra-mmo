// Small drawn weapon icons, one per class.
'use strict';

const WEAPON_ART = {
  paladin: '<path d="M7 2l2 2v13H5V4z" fill="#dfe6ee"/><path d="M2 17h10v2H8v4H6v-4H2z" fill="#ffc93c"/><path d="M14 8h9v7q-1 5-4.500 7Q15 20 14 15z" fill="#4a7bd0" stroke="#ffc93c" stroke-width="1.500"/>',
  wizard: '<path d="M6 22L16 8" stroke="#a9723f" stroke-width="2.500"/><circle cx="17.500" cy="6" r="4.500" fill="#ffb13d" stroke="#fff3c4"/>',
  priest: '<path d="M7 23L15 11" stroke="#d9b46a" stroke-width="2.500"/><path d="M15 1h4v4h4v4h-4v5h-4V9h-4V5h4z" fill="#ffe27a" stroke="#8a6a20"/>',
  warrior: '<path d="M20 1l3 3-12 14-5-5z" fill="#dfe6ee" stroke="#8a96a6"/><path d="M3 11l10 10-2 1.500L1.500 13z" fill="#c9a24a"/><path d="M6 16l2 2-5 5-2-2z" fill="#8a5a38"/>',
  rogue: '<path d="M3 2l11 11-2.500 2.500L2 5z" fill="#dfe6ee"/><path d="M21 2L10 13l2.500 2.500L22 5z" fill="#c3ced9"/><path d="M14 13l6 7-2 2-6-7zM10 13l-6 7 2 2 6-7z" fill="#8a5a38"/>',
  warlock: '<path d="M14 23L11 4" stroke="#6a4a8a" stroke-width="2.500"/><path d="M11 3q9-3 12 9-5-6-11-4z" fill="#b98cff"/><circle cx="11" cy="4" r="2.500" fill="#8dff6a"/>',
  enchanter: '<path d="M4 21L20 3" stroke="#c99c58" stroke-width="3"/><path d="M3 18l4 4M5 16l4 4M15 4l4 4M17 2l4 4" stroke="#3fa89a" stroke-width="2"/>',
  hunter: '<path d="M6 2q16 10 0 20" fill="none" stroke="#a9723f" stroke-width="2.500"/><path d="M6 2v20" stroke="#e8e2d0"/><path d="M2 12h18" stroke="#dfe6ee" stroke-width="1.500"/><path d="M23 12l-5-3v6z" fill="#dfe6ee"/>',
};
const weaponIcon = classId => `<svg viewBox="0 0 24 24">${WEAPON_ART[classId]}</svg>`;
