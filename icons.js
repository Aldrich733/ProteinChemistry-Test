// Single, local icon set. Keep controls identifiable even without colour.
const glyphs = {
 video:'<rect x="2" y="4" width="20" height="16" rx="4"/><path d="m10 9 5 3-5 3z" fill="currentColor" stroke-width="1.25"/>',
 vplay:'<path d="M7 4.6Q7 3 8.6 4l12 7q1.3 1 0 2l-12 7Q7 21 7 19.4z" stroke-width="1.15" fill="currentColor"/>',
 vpause:'<path d="M8 5v14m8-14v14" stroke-width="4.4"/>',
 vback:'<path d="M6 6a9 9 0 1 1-3.2 8M6 2v4H2M7.2 10.7l2-1v6"/><rect x="12.6" y="9.4" width="4.1" height="6.7" rx="2" stroke-width="1.6"/>',
 vfull:'<path d="M8 3H3v5m13-5h5v5m-5 13h5v-5m-13 5H3v-5"/>',
 slides:'<rect x="2.5" y="4" width="19" height="13" rx="2.5"/><path d="M12 17v4m-4 0h8M6 13l3.7-3.7 2.8 2.7 4.4-4.4"/>',
 home:'<path d="M3 10.5 12 3l9 7.5v8.8a1.7 1.7 0 0 1-1.7 1.7H15v-7H9v7H4.7A1.7 1.7 0 0 1 3 19.3z"/>',
 book:'<path d="M12 6C9.3 4 5.8 3.3 2 4.4v15c3.5-1.1 7.6-.5 10 1.3 2.4-1.8 6.5-2.4 10-1.3v-15C18.2 3.3 14.7 4 12 6v14.7"/>',
 library:'<rect x="3" y="3" width="4" height="18" rx="1.2"/><path d="M10.5 3v18m3-16.5 4.6-1.1 3.7 16.5-4.6 1.1z"/>',
 pen:'<path d="M12 4H5.5A2.5 2.5 0 0 0 3 6.5v12A2.5 2.5 0 0 0 5.5 21h12a2.5 2.5 0 0 0 2.5-2.5V12"/><path d="m9 15 1-4 8.2-8.2a1.8 1.8 0 0 1 2.6 0l.4.4a1.8 1.8 0 0 1 0 2.6L13 14Z"/>',
 wrong:'<rect x="4.5" y="2.8" width="15.5" height="18.4" rx="2.8"/><path d="M2 8h4m-4 8h4m4.4-7 5.5 6m0-6-5.5 6"/>',
 review:'<path d="M3 11a9 9 0 1 1 2.4 7.2M3 4v7h6"/><path d="M12 7v5l3 2"/>',
 search:'<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
 stats:'<path d="M5 20v-7m7 7V4m7 16V9" stroke-width="3" />',
 arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',left:'<path d="m14.5 5-7 7 7 7"/>',right:'<path d="m9 5 7 7-7 7"/>',
 down:'<path d="m5 9 7 7 7-7"/>', close:'<path d="m6 6 12 12M6 18 18 6"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/>',
 list:'<path d="M8 5h13M8 12h13M8 19h13M3 5h.6M3 12h.6M3 19h.6"/>',
 layers:'<path d="m12 2 10 5.5L12 13 2 7.5Z"/><path d="m2 12.3 10 5.4 10-5.4M2 17l10 5 10-5"/>',
 shuffle:'<path d="M3 6h2c5.7 0 7.3 12 13 12h3m-3-3 3 3-3 3M3 18h2c1.9 0 3.3-1.2 4.6-3.1M21 6h-3c-1.9 0-3.4 1.3-4.7 3.1M18 3l3 3-3 3"/>',
 mark:'<path d="M5 5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.4L5 21z"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 done:'<circle cx="12" cy="12" r="9"/><path d="m8 12 2.8 2.8L16 9.6"/>',
 zoom:'<path d="M4 10V4h6m10 10v6h-6M4 14v6h6M20 10V4h-6"/>',
 pdf:'<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6m-12 5h8m-8 4h6"/>',
 bulb:'<path d="M9.5 21h5M9 17c0-4-4-3.6-4-9a7 7 0 0 1 14 0c0 5.4-4 5-4 9z"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
 clock:'<circle cx="12" cy="12" r="9"/><path d="M12 6v6l3.8 2.4"/>',
 next:'<path d="m9 5 7 7-7 7"/>',
 plus:'<path d="M5 12h14M12 5v14"/>',minus:'<path d="M5 12h14"/>',
 font:'<path d="m2 19 4-10 4 10m-6.8-3h5.6M10 19l6-15 6 15m-10-5h8"/>',
 cards:'<rect x="3" y="8" width="18" height="13" rx="3"/><path d="M5 5h14M8 2h8"/>'
};
function icon(name,n=22,fill=false){
 return `<svg class="ic ic-${name}" width="${n}" height="${n}" viewBox="0 0 24 24" stroke="currentColor" fill="${fill?'currentColor':'none'}" stroke-width="1.95" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${glyphs[name]}</svg>`;
}
