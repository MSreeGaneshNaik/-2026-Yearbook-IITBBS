// Branch symbols: flat vector line art, black + radium red, drawn in a 64x64 box.
// The hero floats them behind the 3D book; the book's chapter pages reuse them.
const K = '#141416', R = '#ff2e1f';
const st = `fill="none" stroke="${K}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"`;
const gear = (() => { // 10-tooth gear outline
  const p = [], n = 10;
  for (let i = 0; i < n * 4; i++) {
    const a = i / (n * 4) * Math.PI * 2, r = (i % 4 < 2) ? 27 : 21;
    p.push(`${(32 + r * Math.cos(a)).toFixed(1)},${(32 + r * Math.sin(a)).toFixed(1)}`);
  }
  return p.join(' ');
})();
const hex = [0, 1, 2, 3, 4, 5].map(i => [32 + 22 * Math.cos(Math.PI / 3 * i - Math.PI / 2), 32 + 22 * Math.sin(Math.PI / 3 * i - Math.PI / 2)]);
export const ICON: Record<string, string> = {
  // Computer Science: code window
  cse: `<rect x="6" y="10" width="52" height="44" rx="10" ${st}/><path d="M6 21h52" ${st}/><circle cx="13" cy="15.5" r="1.8" fill="${R}"/><circle cx="19" cy="15.5" r="1.8" fill="${K}"/><path d="M24 30l-7 7 7 7M40 30l7 7-7 7" ${st}/><path d="M35 28l-6 18" stroke="${R}" stroke-width="2.8" stroke-linecap="round"/>`,
  // Electronics & Communication: chip with signal
  ece: `<rect x="17" y="17" width="30" height="30" rx="7" ${st}/>${[24, 32, 40].map(v => `<path d="M${v} 17v-8M${v} 47v8M17 ${v}h-8M47 ${v}h8" ${st}/>`).join('')}<path d="M22 33c2.5-6 5-6 7.5 0s5 6 7.5 0 3-4 5-2" stroke="${R}" stroke-width="2.6" fill="none" stroke-linecap="round"/>`,
  // Electrical: bolt in a ring
  ee: `<circle cx="32" cy="32" r="26" ${st}/><path d="M36 11L20 35h11l-3 18 16-25H33z" fill="${R}" stroke="${K}" stroke-width="2.4" stroke-linejoin="round"/>`,
  // Mechanical: gear
  me: `<polygon points="${gear}" ${st}/><circle cx="32" cy="32" r="9" fill="none" stroke="${R}" stroke-width="3"/><circle cx="32" cy="32" r="2.6" fill="${K}"/>`,
  // Civil: arch bridge
  ce: `<path d="M5 44Q32 6 59 44" ${st}/>${[14, 23, 32, 41, 50].map(x => { const t = (x - 5) / 54, y = (1 - t) * (1 - t) * 44 + 2 * (1 - t) * t * 6 + t * t * 44; return `<path d="M${x} ${y.toFixed(1)}V44" fill="none" stroke="${K}" stroke-width="1.6"/>`; }).join('')}<path d="M3 44h58" stroke="${R}" stroke-width="3.2" stroke-linecap="round"/><path d="M12 44v12M52 44v12" ${st}/>`,
  // Metallurgy & Materials: crystal lattice
  mme: `<polygon points="${hex.map(p => p.map(v => v.toFixed(1)).join(',')).join(' ')}" ${st}/>${hex.map(([x, y]) => `<path d="M32 32L${x.toFixed(1)} ${y.toFixed(1)}" stroke="${K}" stroke-width="1.6"/>`).join('')}${hex.map(([x, y], i) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.6" fill="${i % 2 ? K : R}"/>`).join('')}<circle cx="32" cy="32" r="6" fill="${R}" stroke="${K}" stroke-width="2.2"/>`,
};
ICON.secs = ICON.ece;

// "Find me online" logos, each in its brand's own shape, all inline vector (reader.css .logo adds the radium sheen and glow).
// X, GitHub and Facebook marks from Simple Icons (CC0; a white disc under Facebook's circle fills its "f"); Gmail's M is the four-colour mark; Instagram's camera,
// LinkedIn's "in" and the phone handset are drawn here on 24x24 tiles.
const W = 'fill="#fff"';
export const NET_ICON: Record<string, [viewBox: string, svg: string]> = {
  instagram: ["0 0 24 24", '<rect x="4.6" y="4.6" width="14.8" height="14.8" rx="4.4" fill="none" stroke="#fff" stroke-width="1.9"/><circle cx="12" cy="12" r="3.5" fill="none" stroke="#fff" stroke-width="1.9"/><circle cx="16.4" cy="7.6" r="1.1" fill="#fff"/>'],
  linkedin: ["0 0 24 24", `<path ${W} d="M5.4 9.4h2.9v9.2H5.4zM6.85 4.9a1.65 1.65 0 1 1 0 3.3 1.65 1.65 0 0 1 0-3.3zM10.1 9.4h2.8v1.26h.04c.39-.74 1.34-1.5 2.76-1.5 2.95 0 3.5 1.94 3.5 4.47v5.07h-2.9v-4.5c0-1.07-.02-2.45-1.5-2.45-1.5 0-1.73 1.17-1.73 2.38v4.57H10.1z"/>`],
  github: ["0 0 24 24", `<path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12"/>`],
  x: ["0 0 24 24", `<path d="M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z"/>`],
  facebook: ["0 0 24 24", `<circle cx="12" cy="12" r="11" fill="#fff"/><path d="M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"/>`],
  phone: ["0 0 24 24", `<path ${W} d="M8.1 5.2c.4-.1.8.1 1 .5l1.2 2.7c.2.4.1.8-.2 1.1l-1.1 1c.8 1.6 2 2.8 3.6 3.6l1-1.1c.3-.3.7-.4 1.1-.2l2.7 1.2c.4.2.6.6.5 1l-.4 1.9c-.1.5-.5.8-1 .8C10.6 17.4 6.6 13.4 6.3 7.5c0-.5.3-.9.8-1z"/>`],
  email: ["52 42 88 66", '<path fill="#3d8bff" d="M58 108h14V74L52 59v43c0 3.32 2.69 6 6 6"/><path fill="#22d36a" d="M120 108h14c3.32 0 6-2.69 6-6V59l-20 15"/><path fill="#ffc414" d="M120 48v26l20-15v-8c0-7.42-8.47-11.65-14.4-7.2"/><path fill="#ff3b2f" d="M72 74V48l24 18 24-18v26L96 92"/><path fill="#e0221a" d="M52 51v8l20 15V48l-5.6-4.2c-5.94-4.45-14.4-.22-14.4 7.2"/>'],
};
