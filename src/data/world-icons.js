// Small, original SVG drawings. No emoji glyphs, icon service, or font dependency.
export const WORLD_ICON_DRAWINGS = {
    repeat: '<path d="M32 12a14 14 0 1 0 1 16M32 4v9H23"/>',
    book: '<path fill="#e5b658" d="M6 9q8-3 14 1v22q-7-4-14-1z"/><path fill="#f7e9bd" d="M20 10q7-4 14-1v22q-7-3-14 1z"/><path d="M20 11v21M10 15l6 1m9-1 5-1m-20 7 6 1m9-1 5-1"/>',
    trail:
      '<path fill="#e7bd7b" d="M11 35c-10-12 23-9 15-19S15 9 22 3l7 1c-8 6-2 7 3 13s-7 12-14 13-3 3-1 5z"/><circle fill="#6c9979" cx="16" cy="13" r="4"/><circle fill="#cf845c" cx="22" cy="27" r="4"/>',
    leaf: '<path fill="#8fb77c" d="M7 31C2 12 16 4 34 6c2 17-11 31-27 25z"/><path d="m8 31 18-18m-11 11-2-8m8 3 8 1"/>',
    game: '<path fill="#e3af80" d="M10 11h20c6 0 10 21 4 22-4 1-6-7-10-6h-8c-4-1-6 7-10 6-6-1-2-22 4-22z"/><path d="M12 15v10m-5-5h10"/><circle fill="#bc7467" cx="28" cy="17" r="2"/><circle fill="#6d9b8c" cx="32" cy="23" r="2"/>',
    flag: '<path d="M10 36V5"/><path fill="#d49665" d="M11 6c10-6 11 6 22 0v16c-11 6-12-6-22 0z"/><path d="m7 36 9 0"/>',
    star: '<path fill="#e9b953" d="m20 3 5 11 12 2-9 9 2 12-10-6-11 6 2-12-9-9 13-2z"/>',
    sound:
      '<path fill="#e9c17c" d="m5 15 8 0 10-9v28l-10-9H5z"/><path d="M28 13q7 7 0 14m5-20q13 13 0 26"/>',
    sun: '<circle fill="#e9c274" cx="20" cy="20" r="10"/><path d="M20 2v4m0 28v4M2 20h4m28 0h4M7 7l3 3m20 20 3 3M7 33l3-3m20-20 3-3"/>',
    heart:
      '<path fill="#d7918d" d="M20 34S3 24 3 14C3 3 16 3 20 12 24 3 37 3 37 14c0 10-17 20-17 20z"/>',
    balloon:
      '<ellipse fill="#dca093" cx="20" cy="15" rx="12" ry="13"/><path fill="#dca093" d="m20 27-4 5h8z"/><path d="M20 32q7 4 0 7M14 9l-2 4"/>',
    train:
      '<path fill="#9eb9bc" d="M3 16h17v14H3zM23 11h12v19H23z"/><path fill="#d5ae75" d="M6 7h7v9H6zm17-1h13v5H23"/><path d="M20 27h3"/><circle fill="#6d8374" cx="9" cy="31" r="4"/><circle fill="#6d8374" cx="29" cy="31" r="4"/>',
    puzzle:
      '<path fill="#abc094" d="M4 7h11c-3-8 13-8 10 0h11v12c-8-3-8 13 0 10v7H23c3-8-11-8-8 0H4V24c8 3 8-11 0-8z"/>',
    search:
      '<circle fill="#c6dbd3" cx="17" cy="16" r="12"/><path d="m26 25 10 11M11 13q1-5 7-5"/>',
    pencil:
      '<path fill="#d9b576" d="m8 26 18-22 9 8-18 22-13 3z"/><path fill="#c59696" d="m26 4 3-2 9 8-3 2z"/><path d="m8 26 9 8m-7-5-5 7M15 25l15-18"/>',
    compass:
      '<circle fill="#f4dfae" cx="20" cy="21" r="16"/><path fill="#ce8b75" d="m27 10-4 14-14 7 7-15z"/><path d="m16 16 7 8M18 2h4"/>',
    settings:
      '<path fill="#b6c6ab" d="m16 4 8 0 2 6 6 2 5 6-4 6-1 7-7 1-5 5-6-4-7-1-1-7-4-5 4-6 1-7 7-1z"/><circle fill="#f8eccd" cx="20" cy="20" r="7"/>',
    arrow: '<path d="M6 20h27M24 10l10 10-10 10"/>',
    mic: '<rect fill="#d9a3b3" x="13" y="3" width="14" height="22" rx="7"/><path d="M8 19a12 12 0 0 0 24 0M20 31v6m-6 0h12"/>',
    left: '<path d="M34 20H7m9-10L6 20l10 10"/>',
    check: '<path d="m7 21 9 10L34 8"/>',
    lock: '<path d="M11 17V12a9 9 0 0 1 18 0v5"/><rect fill="#dbb573" x="7" y="17" width="26" height="20" rx="5"/><path d="M20 24v6"/>',
    close: '<path d="m10 10 20 20m0-20L10 30"/>',
    play: '<path fill="#6e9a7a" d="m12 6 22 14-22 14z"/>',
    pause: '<rect fill="#e9c17c" x="9" y="7" width="8" height="26" rx="3"/><rect fill="#e9c17c" x="23" y="7" width="8" height="26" rx="3"/>',
    up: '<path fill="#e9c17c" d="m20 4 14 15H25v16H15V19H6z"/>',
};
export function worldIcon(name) {
  const drawings = WORLD_ICON_DRAWINGS;
  return `<svg class="world-icon icon-${name}" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${drawings[name] || drawings.star}</svg>`;
}
