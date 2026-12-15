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
