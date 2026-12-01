import { normalizeColor } from './colors.js';
const validColor=normalizeColor;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function buttonMarkup(b, key, x) {
  return `<g class="hardware-button ${b.inputs[key] ? 'pressed' : ''}" role="button" tabindex="0" aria-label="Кнопка ${key}, плата ${esc(b.name)}" aria-pressed="${b.inputs[key]}" data-board="${b.id}" data-key="${key}" transform="translate(${x} 235)"><rect x="-26" y="-26" width="52" height="52" rx="9" fill="#9aa5b5"/><circle cx="-19" cy="-19" r="2" fill="#d2dae7"/><circle cx="19" cy="19" r="2" fill="#d2dae7"/><rect class="button-face" x="-19" y="-19" width="38" height="38" rx="9" fill="#2d3646" stroke="#475268"/><text y="6" text-anchor="middle" fill="#e0e9f7" font-size="18" font-weight="600">${key}</text></g>`;
}
export function boardSVG(b) {
  const step = 300 / b.size, r = Math.min(10, step * 0.31), start = 150 + step / 2, top = 87 + step / 2;
  let lights = '';
  for (let y = 0; y < b.size; y++) for (let x = 0; x < b.size; x++) {
    const value = b.pixels[y * b.size + x], on = value !== null;
    const cx = start + x * step, cy = top + y * step;
    lights += `<g data-pixel="${y * b.size + x}"><circle class="halo" cx="${cx}" cy="${cy}" r="${r * 1.9}" fill="${on ? esc(validColor(value)) : 'none'}" opacity="${0.42 * b.brightness / 100}"/><circle class="led" cx="${cx}" cy="${cy}" r="${r}" fill="${on ? esc(validColor(value)) : '#303b4d'}" opacity="${on ? b.brightness / 100 : 1}"/><circle class="led-core" cx="${cx - r * .17}" cy="${cy - r * .2}" r="${r * .4}" fill="${on ? '#ffffff' : '#485467'}" opacity="${on ? .88 * b.brightness / 100 : .35}"/><rect class="pixel-hit" data-board="${b.id}" data-index="${y * b.size + x}" x="${cx - step / 2}" y="${cy - step / 2}" width="${step}" height="${step}" fill="transparent"/></g>`;
  }
  return `<svg viewBox="0 0 600 490" role="group" aria-label="ilboard ${esc(b.name)}, матрица ${b.size} на ${b.size}"><defs><linearGradient id="pcb-${b.id}" x2="0" y2="1"><stop stop-color="#202a3c"/><stop offset="1" stop-color="#141c2a"/></linearGradient><linearGradient id="gold-${b.id}" x2="0" y2="1"><stop stop-color="#e2c980"/><stop offset="1" stop-color="#b79549"/></linearGradient></defs><rect x="6" y="16" width="588" height="462" rx="34" fill="#0d1523"/><rect x="6" y="9" width="588" height="462" rx="34" fill="url(#pcb-${b.id})" stroke="#3b475e" stroke-width="2"/>
<path d="M39 10H155l-26 27H6v6Q6 10 39 10" fill="#2563eb"/><path d="M146 10h20l-27 27h-20Z" fill="#4b82f0"/><path d="M538 10h26q30 0 30 30v39l-56-56Z" fill="#2563eb"/>
<rect x="266" y="0" width="68" height="27" rx="5" fill="#9ba6b9" stroke="#59677e"/><rect x="277" y="0" width="46" height="15" rx="3" fill="#253044"/><rect x="286" y="4" width="28" height="5" rx="2" fill="#131c2c"/>
<text x="39" y="66" fill="#e3ebf7" font-size="23" font-weight="600" letter-spacing="-.8">ilboard</text><text x="560" y="62" text-anchor="end" fill="#8394ae" font-size="15">${b.size} × ${b.size}</text>
<rect x="140" y="77" width="320" height="320" rx="15" fill="#111a28" stroke="#2d3a50"/>
${lights}${buttonMarkup(b, 'A', 76)}${buttonMarkup(b, 'B', 524)}
<path d="M48 114h51v47h21m-72 161h52v43h20M550 114h-50v47h-20m70 161h-50v43h-20" stroke="#34415a" stroke-width="1.6" fill="none"/><g fill="#4d5e78"><circle cx="48" cy="114" r="3"/><circle cx="48" cy="322" r="3"/><circle cx="550" cy="114" r="3"/><circle cx="550" cy="322" r="3"/></g>
<text x="300" y="425" text-anchor="middle" fill="#8293ad" font-size="14" letter-spacing="1.5">${esc(b.name)}</text><circle cx="49" cy="413" r="7" fill="#111a28" stroke="#657187" stroke-width="3"/><circle cx="551" cy="413" r="7" fill="#111a28" stroke="#657187" stroke-width="3"/>
${Array.from({ length: 12 }, (_, i) => `<rect x="${46 + i * 43}" y="443" width="35" height="28" rx="2" fill="url(#gold-${b.id})"/><path d="M${63.5 + i * 43} 446v22" stroke="#f0db9a" stroke-width="1" opacity=".45"/>`).join('')}
<rect x="100" y="463" width="3" height="9" fill="#111a28"/><rect x="497" y="463" width="3" height="9" fill="#111a28"/></svg>`;
}
