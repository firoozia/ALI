// The mega prompt (the owner, 12/12: «the colours are wrong … exactly the catalogue's … no colour and no room again before a full round»).
// Measured against the catalogue, Gemini's videos drew light films 10 to 46 points of lightness too dark, greys and whites yellow (lamps and
// brass) and woods pale. So each colour is said by its measured lightness, beside things the picture has (a white ceiling, a black line), and
// the room keeps nothing that tints. The whole prompt with its fifty techniques: C:/ARYAK_Studio/auto/mega on the owner's laptop.

const rgbOf = (hex) => (/^#?([0-9A-F]{2})([0-9A-F]{2})([0-9A-F]{2})$/i.exec(hex || '') || []).slice(1).map((v) => parseInt(v, 16));
/** A sample's measured colour as CIE Lab [L, a, b], or null when it was not measured. */
export function labOf(hex) {
  const c = rgbOf(hex);
  if (c.length !== 3) return null;
  const [r, g, b] = c.map((v) => v / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  const f = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);
  const x = f((0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047); const y = f(0.2126 * r + 0.7152 * g + 0.0722 * b); const z = f((0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883);
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const LIGHT = [[92, 'pure clean white, as bright as the white ceiling beside it'], [84, 'almost white, only a breath deeper than the white ceiling beside it'],
  [72, 'light, much nearer to the white ceiling than to a black line'], [58, 'light-medium, a little nearer to white than to black'],
  [46, 'medium, halfway between a black line and the white ceiling'], [36, 'medium-dark, a little nearer to black than to white'],
  [26, 'dark, yet clearly lighter than a black line'], [-1, 'very dark, almost black, rich and even']];
/** A film's colour for Gemini: how light it is and its undertone; '' when the sample was not measured. [grain]: a wood or a stone; [grey]: a grey-based solid. */
export function colourWords(hex, { grain = false, grey = false } = {}) {
  const lab = labOf(hex);
  if (!lab) return '';
  const neutral = Math.hypot(lab[1], lab[2]) < 4;
  const tone = neutral ? `${lab[0] < 84 ? "perfectly neutral, like a photographer's grey card" : 'perfectly neutral'}${grain ? ', its fine grain clearly seen' : ''}`
    : grain ? 'its colour as rich and saturated as in the image' : grey ? 'a pure grey undertone exactly as in the image' : 'its colour as clear and saturated as in the image';
  return `${LIGHT.find(([l]) => lab[0] >= l)[1]}; ${tone}`;
}
/** A film so light that a white line and dot cannot be seen on it. */
export const isPale = (hex) => (labOf(hex)?.[0] || 0) > 80;
/** Two films a viewer can hardly tell apart in lightness on video (12/12: the grey 202 beside the walnut 1806): [[code, code]]. */
export function closeInLight(films) {
  const out = [];
  for (let i = 0; i < films.length; i++) for (let j = i + 1; j < films.length; j++) {
    const a = labOf(films[i].tone?.hex); const b = labOf(films[j].tone?.hex);
    if (a && b && Math.abs(a[0] - b[0]) < 8) out.push([films[i].code, films[j].code]);
  }
  return out;
}

const NEUTRAL = [
  [/\b(?:(?:brushed|polished|antique|aged|satin|burnished|matte) )?(?:brass|bronze|copper|gold|golden|gilded)\b/gi, 'brushed steel'],
  [/\b(?:travertine|limestone|sandstone)\b/gi, 'white stone with grey veins'],
  [/\b(?:pale |light |soft |deep |dark )?(?:beige|tan|camel|caramel|cognac|honey|cream|ivory|sand|sandy|ochre|mustard|terracotta|rust|yellow)\b/gi, 'pale grey'],
  [/\b(?:rattan|cane|jute|sisal|wicker)\b/gi, 'white woven rope'],
];
/** The furnishings without what tints the films (brass, beige, yellow lamps). The words of a film itself stay («sand beige oak doors»): a
 * word of one of the [films] whose next word or two is theirs too. */
export function neutralRoom(text, films = []) {
  const own = new Set(films.map((f) => `${f.name || ''} ${f.words || ''} ${f.where || ''}`.toLowerCase()).join(' ').split(/[^a-z]+/).filter((w) => w && !/^(?:the|and|of|in|on|a|an|with)$/.test(w)));
  let t = String(text || '');
  for (const [re, to] of NEUTRAL) {
    t = t.replace(re, (m, at, all) => {
      const next = all.slice(at + m.length).toLowerCase().split(/[^a-z]+/).filter(Boolean).slice(0, 2);
      if (m.toLowerCase().split(' ').some((w) => own.has(w)) && next.some((w) => own.has(w))) return m;
      return /[A-Z]/.test(m[0]) ? to[0].toUpperCase() + to.slice(1) : to;
    });
  }
  return t.replace(/\b(\w[\w ]*?) and \1\b/gi, '$1').replace(/\ban (?=brushed|pale|white)/gi, 'a ');
}

/** What the designer is told for a video, after her general rules: where the two differ, this wins. */
export const MEGA_BRIEF = `
THE VIDEO (the owner, 12/12; this wins over your general rules). Three of you must agree before you write: Atossa the designer, a colour scientist who trusts only the measured catalogue, and a film director of 15-second Reels.
When rules collide: 1 true colours, 2 no repetition, 3 right text, 4 a rich design, 5 camera effect.
- Colours: think of three different sets of films, score each from 1 to 10 for harmony, contrast and selling power, and keep the best. Undertones agree, or differ on purpose; the viewer must tell the films apart at a glance.
- The room differs from your recent compositions in at least four of: layout, joinery shape, stone, ceiling, light source, hero object, camera side.
- "dressing" and "detail": at least three rich joinery elements (fluting, curves, arches, framed fronts, lit niches, shadow gaps, a layered ceiling); a plain wall of flat doors is refused. Name at least eight styled objects.
- "dressing" and "detail": everything that is not a film is white, clear glass, brushed steel, black, green or pure grey, so that the room cannot tint the films: white plaster, white stone with grey veins, grey or white textiles, plants. No brass, gold, beige, cream, tan, travertine, rattan or yellow lamp.
- "where" of each film: one large vertical front of its own, seen straight on from the opening view, each in a different place of the room (the back wall, the left wall, the island); never shared, never small.
- Check yourself before you answer, and rewrite what fails: films new in this round? one dark, one mid, one light? each film on its own big front? nothing that tints? three rich elements?`;
