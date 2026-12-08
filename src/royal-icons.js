// One quiet, geometric crown is shared across the four platforms and wayfinding.
export function royalIcon(name='crown',className=''){
 const shapes={crown:'<path d="m7 16 11 10L32 5l14 21 11-10-7 23H14L7 16Z"/><path d="M17 44h30"/>',spark:'<path d="M32 5c0 15-7 19-20 19 13 0 20 7 20 19 0-12 7-19 20-19-13 0-20-4-20-19Z"/>',arrow:'<path d="M51 24H13m0 0 11-11M13 24l11 11"/>',close:'<path d="m20 12 24 24M44 12 20 36"/>'};
 return `<svg class="royal-icon ${className}" viewBox="0 0 64 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${shapes[name]||shapes.crown}</svg>`;
}
