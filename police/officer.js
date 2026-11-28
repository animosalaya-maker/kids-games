/* The cartoon officer, drawn as inline SVG (original art).
   Officer.svg('m' | 'f', { crop: true }) returns markup.
   Classes on the <svg> drive the animation (see index.html CSS):
     .mo      mouth open       .blink   eyes closed
     .salute  arm up at the cap brim */
(function(){
'use strict';
const SKIN = '#f6c79c', SKIN_D = '#e9a979', UNI = '#2f6fe0', UNI_D = '#2457b8', NAVY = '#1c2a5e', CAP = '#17224d', GOLD = '#ffc93c';

function star(cx, cy, r1, r2, fill){
  let p = '';
  for(let i = 0; i < 10; i++){
    const r = i % 2 ? r2 : r1, a = -Math.PI / 2 + i * Math.PI / 5;
    p += (i ? 'L' : 'M') + (cx + r * Math.cos(a)).toFixed(1) + ' ' + (cy + r * Math.sin(a)).toFixed(1);
  }
  return `<path d="${p}Z" fill="${fill}"/>`;
}

function svg(g, opt){
  opt = opt || {};
  const f = g === 'f';
  const vb = opt.crop ? '40 28 160 160' : '0 0 240 300';
  const scarf = f ? `
    <path d="M50 128 C46 205 78 222 120 222 C162 222 194 205 190 128 C190 70 50 70 50 128Z" fill="${NAVY}"/>
    <path d="M70 196 C86 214 154 214 170 196 L176 222 L64 222Z" fill="#16224c"/>` : '';
  const ears = f ? '' : `
    <circle cx="63" cy="132" r="12" fill="${SKIN}"/><circle cx="63" cy="132" r="6" fill="${SKIN_D}"/>
    <circle cx="177" cy="132" r="12" fill="${SKIN}"/><circle cx="177" cy="132" r="6" fill="${SKIN_D}"/>`;
  const face = f
    ? `<ellipse cx="120" cy="132" rx="52" ry="56" fill="${SKIN}"/>`
    : `<circle cx="120" cy="130" r="57" fill="${SKIN}"/>
       <path d="M66 112 C64 98 70 92 78 96 L76 120Z M174 112 C176 98 170 92 162 96 L164 120Z" fill="#3a2418"/>`;
  const lashes = f ? `
    <path d="M86 116 l-5 -5 M90 113 l-3 -6 M150 116 l5 -5 M146 113 l3 -6" stroke="#2a1a12" stroke-width="2.4" stroke-linecap="round"/>` : '';
  const brows = f
    ? `<path d="M88 106 Q98 100 108 105 M132 105 Q142 100 152 106" stroke="#3a2418" stroke-width="3.5" fill="none" stroke-linecap="round"/>`
    : `<path d="M86 104 Q98 97 110 103 M130 103 Q142 97 154 104" stroke="#3a2418" stroke-width="5" fill="none" stroke-linecap="round"/>`;
  const stache = f ? '' : `<path d="M102 152 Q111 146 120 151 Q129 146 138 152 Q130 158 120 154 Q110 158 102 152Z" fill="#3a2418"/>`;
  const lips = f ? '#c2475a' : '#7a3b22';
  return `<svg class="officer ${f ? 'f' : 'm'}" viewBox="${vb}" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
  <g class="ofc-body">
    <path d="M30 300 C30 236 66 206 120 206 C174 206 210 236 210 300Z" fill="${UNI}"/>
    <path d="M30 300 C30 262 40 240 56 228 L70 300Z M210 300 C210 262 200 240 184 228 L170 300Z" fill="${UNI_D}"/>
    <rect x="44" y="222" width="34" height="10" rx="4" fill="${NAVY}" transform="rotate(-24 61 227)"/>
    <rect x="162" y="222" width="34" height="10" rx="4" fill="${NAVY}" transform="rotate(24 179 227)"/>
    <path d="M78 262 h30 v22 h-30Z M132 262 h30 v22 h-30Z" fill="none" stroke="${UNI_D}" stroke-width="3"/>
    ${star(148, 248, 12, 5.5, GOLD)}
    <circle cx="148" cy="248" r="3" fill="#fff3c4"/>
  </g>
  <rect x="106" y="176" width="28" height="34" fill="${SKIN_D}"/>
  <g class="ofc-collar">
    ${f ? '' : `<path d="M120 212 L94 204 L106 236Z M120 212 L146 204 L134 236Z" fill="#5d93f5"/>
    <path d="M114 214 h12 l4 40 l-10 11 l-10 -11Z" fill="${NAVY}"/>`}
  </g>
  <g class="ofc-head">
    ${scarf}
    ${ears}
    ${face}
    <ellipse cx="86" cy="152" rx="10" ry="6" fill="#ff8a8a" opacity=".45"/>
    <ellipse cx="154" cy="152" rx="10" ry="6" fill="#ff8a8a" opacity=".45"/>
    ${brows}
    <g class="eye"><ellipse cx="98" cy="126" rx="11" ry="13" fill="#fff"/><circle cx="100" cy="128" r="6.5" fill="#2a1a12"/><circle cx="102" cy="125" r="2.2" fill="#fff"/></g>
    <g class="eye"><ellipse cx="142" cy="126" rx="11" ry="13" fill="#fff"/><circle cx="140" cy="128" r="6.5" fill="#2a1a12"/><circle cx="142" cy="125" r="2.2" fill="#fff"/></g>
    ${lashes}
    <ellipse cx="120" cy="143" rx="6" ry="5" fill="${SKIN_D}"/>
    ${stache}
    <path class="m-closed" d="M104 163 Q120 177 136 163" stroke="${lips}" stroke-width="4.5" fill="none" stroke-linecap="round"/>
    <g class="m-open"><path d="M104 160 Q120 192 136 160 Q120 166 104 160Z" fill="#6b2219" stroke="${lips}" stroke-width="3" stroke-linejoin="round"/><ellipse cx="120" cy="177" rx="8" ry="4" fill="#ef7b7b"/></g>
    <g class="ofc-cap">
      <path d="M48 84 C52 40 188 40 192 84 L178 102 L62 102Z" fill="${CAP}"/>
      <path d="M60 62 C84 50 156 50 180 62" stroke="#2a3a78" stroke-width="5" fill="none" stroke-linecap="round"/>
      <rect x="62" y="92" width="116" height="15" fill="#0e1636"/>
      <path d="M62 94 h116" stroke="${GOLD}" stroke-width="2.5"/>
      <path d="M62 106 Q120 132 178 106 L174 102 Q120 118 66 102Z" fill="#090d1f"/>
      <path d="M108 56 h24 v18 q0 12 -12 16 q-12 -4 -12 -16Z" fill="${GOLD}"/>
      ${star(120, 70, 8, 3.6, CAP)}
    </g>
  </g>
  <g class="ofc-arm">
    <path d="M58 236 L28 168 L74 112" stroke="${UNI}" stroke-width="28" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M30 172 L74 112" stroke="${UNI_D}" stroke-width="6" fill="none" stroke-linecap="round" opacity=".5"/>
    <g transform="rotate(-38 84 102)"><rect x="66" y="90" width="38" height="20" rx="10" fill="${SKIN}"/><path d="M76 92 v16 M84 92 v16 M92 92 v16" stroke="${SKIN_D}" stroke-width="2"/></g>
  </g>
</svg>`;
}

window.Officer = { svg };
})();
