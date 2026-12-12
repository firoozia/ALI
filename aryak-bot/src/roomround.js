// The round of rooms and styles (the owner, 03/12: ten of the last twelve designs were kitchens and bedrooms; 12/12: no room twice in a round). The program gives each design its
// room and its style, as it does with the colours; Atossa designs inside them. The owner's own words and his photo always come first.

/** The rooms. en: how the plan's room begins; words: how the room is named in English (the plan) and in Persian (the owner's note). */
export const ROOMS = {
  majlis: { fa: 'مجلس', en: 'Villa majlis', words: /\bmajlis\b|مجلس/i },
  kitchen: { fa: 'آشپزخانه', en: 'Villa kitchen', words: /\bkitchen|[آا]شپزخ[او]ن|کیچن/i },
  tv: { fa: 'دیوار تلویزیون', en: 'Living room with a full-height TV wall', words: /\b(?:living|family|sitting) room|\btv\b|\bmedia wall|تلویزیون|تی وی|نشیمن|پذیرایی|سالن(?! ?(?:سینما|زیبایی|آرایش|ورزش))/i },
  bedroom: { fa: 'اتاق خواب با دیوار کمد', en: 'Master bedroom with a full-height wardrobe wall', words: /\bbedroom|\bwardrobe|\bheadboard|اتاق خواب|کمد/i },
  bath: { fa: 'حمام و روشویی', en: 'Bathroom with a vanity wall', words: /\bbathroom|\bpowder room|\bvanity|حمام|روشویی|سرویس بهداشتی/i },
  closet: { fa: 'اتاق لباس', en: 'Walk-in closet', words: /\bwalk[- ]in\b|\bcloset|\bdressing room|اتاق لباس(?! ?شو)|کلوزت|واک ?این/i },
  entry: { fa: 'ورودی', en: 'Entrance hall', words: /\bentrance|\bentry|\bfoyer|ورودی/i },
  library: { fa: 'کتابخانه', en: 'Home library', words: /\blibrary|کتابخانه/i },
  office: { fa: 'دفتر خانگی', en: 'Home office', words: /\boffice|\bstudy\b|دفتر|اتاق کار/i },
  dining: { fa: 'ناهارخوری', en: 'Dining room with a wall sideboard', words: /\bdining|\bsideboard|ن[ا]?هار ?خوری|غذاخوری/i },
  kids: { fa: 'اتاق کودک', en: 'Kids room', words: /\bkid'?s?\b|\bchild(?:ren)?'?s?\b|\bnursery|کودک|بچه/i },
  hotel: { fa: 'سوئیت هتل', en: 'Hotel suite', words: /\bhotel|هتل/i },
  reception: { fa: 'میز پذیرش', en: 'Reception lobby with a desk', words: /\breception|\blobby|پذیرش|لابی/i },
  spa: { fa: 'اسپای خانگی', en: 'Home spa and changing lounge', words: /\bspa\b|\bsauna|اسپا|سونا/i },
  cinema: { fa: 'سینمای خانگی', en: 'Private home cinema', words: /\bcinema|\bhome theat|سینما/i },
  coffee: { fa: 'کافه', en: 'Coffee lounge with a long bar front', words: /\bcoffee (?:lounge|bar|shop|corner)|\bcaf[eé]\b|کافه|کافی ?(?:شاپ|بار)/i },
  salon: { fa: 'سالن زیبایی', en: 'Beauty studio with mirror stations', words: /\bbeauty|\bhair ?salon|سالن (?:زیبایی|آرایش)|آرایشگاه/i },
  prayer: { fa: 'نمازخانه', en: 'Quiet prayer room', words: /\bprayer|نمازخانه|اتاق نماز/i },
  laundry: { fa: 'اتاق لباس‌شویی', en: 'Laundry and utility room', words: /\blaundry|\butility room|لباس ?شویی|رخت ?شوی|لاندری/i },
  gym: { fa: 'باشگاه خانگی', en: 'Home gym with a locker wall', words: /\bgym\b|\bfitness|باشگاه|سالن ورزش/i },
  boutique: { fa: 'بوتیک', en: 'Fashion boutique with a cash desk', words: /\bboutique|بوتیک|مزون/i },
  clinic: { fa: 'کلینیک', en: 'Private clinic waiting lounge', words: /\bclinic|کلینیک|مطب/i },
};
/** The order of a round (the owner, 12/12: «the room must not repeat either»): every room once before any comes back. 22 rooms and 9 styles have
 * no common factor, so a room never meets the same style again for 198 designs. */
export const ROOM_SEQ = ['majlis', 'kitchen', 'tv', 'reception', 'bedroom', 'spa', 'closet', 'cinema', 'bath', 'coffee', 'dining', 'kids', 'library', 'hotel', 'entry', 'salon', 'office', 'prayer', 'laundry', 'gym', 'boutique', 'clinic'];
const REFACED = ['kitchen', 'bedroom', 'tv', 'closet', 'bath']; // a before and after is a room people really renovate

/** The styles: shapes, furniture and the materials that are not films only, never a colour or a wood of a front (those are the films). */
export const STYLES = {
  arabic: { fa: 'عربی معاصر', en: 'Contemporary Arabic', line: 'slim arched openings, fine geometric fretwork in metal, low generous seating, hammered steel lanterns, carved stone and finely woven textiles', words: /\barab|عربی/i },
  italian: { fa: 'ایتالیایی مدرن', en: 'Modern Italian', line: 'long handleless horizontals, thin dark metal frames, fluted glass, veined marble, sculptural designer furniture', words: /\bitalian|ایتالیا/i },
  japandi: { fa: 'ژاپنی و اسکاندیناوی', en: 'Japandi', line: 'low calm furniture, slatted screens, paper lamps, handmade ceramics, plain linen and uncluttered lines', words: /\bjapan|\bscandi|ژاپن|جاپاندی|اسکاندیناو/i },
  classic: { fa: 'کلاسیک قاب‌دار', en: 'Refined classic with framed fronts', line: 'framed shaker fronts, slim mouldings, brushed steel knobs and picture lights, symmetrical composition, panelled ceiling', words: /\bclassic|\bshaker|\bneo-?classic|کلاسیک|شیکر/i },
  organic: { fa: 'مدرن طبیعی', en: 'Organic modern', line: 'soft curved corners, rounded furniture, boucle, smooth stone, plaster walls and an indoor olive tree', words: /\borganic|ارگانیک|مدرن طبیعی/i },
  midcentury: { fa: 'نیمهٔ قرن بیستم', en: 'Mid-century modern', line: 'floating joinery on slim tapered legs, globe lamps, sculptural lounge chairs, terrazzo and graphic art', words: /\bmid[- ]?century|نیمه قرن|نیمهٔ قرن|میدسنچری/i },
  coastal: { fa: 'ویلای ساحلی خلیج', en: 'Coastal Gulf villa', line: 'airy open plan, woven rope details, sheer curtains, pale grey stone, large sea-view window', words: /\bcoastal|\bbeach|ساحل/i },
  monolith: { fa: 'ساده و یکپارچه', en: 'Minimal monolith', line: 'flush seamless volumes, hidden doors, shadow gaps, one monumental stone block and one sculptural object', words: /\bmonolith|\bminimal|مینیمال|یکپارچه/i },
  industrial: { fa: 'صنعتی', en: 'Refined industrial', line: 'black steel frames, ribbed glass partitions, exposed metal shelving, smooth grey concrete and black leather', words: /\bindustrial|صنعتی/i },
};
const STYLE_SEQ = Object.keys(STYLES);

const plain = (t) => String(t || '').replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/[‌‏‎]+/g, ' ').replace(/\s+/g, ' ');
const first = (list, text) => {
  const t = plain(text);
  return Object.keys(list).map((k) => ({ k, at: t.search(list[k].words) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.k || '';
};
/** The room a text is about: the one named first («اتاق خواب کودک» is the kids room). '' when it names none. */
export function roomKey(text) { const k = first(ROOMS, text); return k === 'bedroom' && ROOMS.kids.words.test(plain(text)) && !/\bwardrobe|کمد/i.test(text) ? 'kids' : k; }
export function styleKey(text) { return first(STYLES, text); }

const OWN_STYLE = /سبک|مدرن|\bmodern|سنتی|روستیک|\brustic|دکو|\bdeco|بوهو|\bboho/i; // a style of his that is not in the list: none is put over it
/** The round as it is kept. A round of before 12/12 (ten places, kitchens three times) goes on with the rooms its designs really showed. */
const fresh = (d) => {
  const r = (d.roomRound ||= { n: 1, used: [], last: '', styleN: 1, styles: [], lastStyle: '' });
  if (!r.seeded) {
    const shown = (d.designs || []).map((x) => roomKey(x.room));
    r.used = [...new Set([...r.used, ...shown])].filter((k) => ROOM_SEQ.includes(k));
    delete r.other; r.seeded = true;
    if (r.used.length === ROOM_SEQ.length) { r.n += 1; r.used = []; }
  }
  return r;
};
const due = (r) => ROOM_SEQ.filter((k) => !r.used.includes(k));
/** The rooms not shown yet in this round, in English, for a list of several designs. */
export const roomsLeft = (d) => due(fresh(d)).map((k) => ROOMS[k].en);

/**
 * The room and style of the next design: { room, style, sure }. [note] the owner's own words come first; [photo] both come from his picture.
 * sure: the plan is checked against the room; words of his that name no known room («رستوران») leave it a suggestion. Nothing is written here.
 */
export function nextTurn(d, { note = '', photo = false, pillar = '' } = {}) {
  if (photo) return { room: '', style: '', sure: false };
  const r = fresh(d);
  const last = r.last || roomKey((d.designs || []).at(-1)?.room);
  const own = roomKey(note);
  const rest = plain(note).replace(/(?<![A-Za-z])[A-Za-z]{0,3}\s?\d{3,4}(?!\d)/g, '').replace(/سبک|(?<!\S)و(?!\S)|[\s،,.]/g, '').trim(); // his words beside the film codes
  const ok = (k) => k !== last && (pillar !== 'transform' || REFACED.includes(k));
  const room = own || due(r).find(ok) || ROOM_SEQ.find(ok);
  let style = styleKey(note);
  if (!style && !OWN_STYLE.test(plain(note))) style = STYLE_SEQ.find((k) => !r.styles.includes(k) && k !== r.lastStyle) || STYLE_SEQ.find((k) => k !== r.lastStyle);
  return { room, style, sure: !!own || !rest };
}

/** A design that was really sent joins the round; its room is what the plan drew. Returns the line for the owner. */
export function countTurn(d, { room = '', style = '' } = {}) {
  const r = fresh(d);
  const k = roomKey(room);
  let line = '';
  if (k) {
    if (!r.used.includes(k)) r.used.push(k);
    r.last = k;
    line = `اتاق: ${ROOMS[k].fa} (${r.used.length} از ${ROOM_SEQ.length} در دور ${r.n})`;
    if (r.used.length === ROOM_SEQ.length) { r.n += 1; r.used = []; }
  }
  if (STYLES[style]) {
    if (!r.styles.includes(style)) r.styles.push(style);
    r.lastStyle = style;
    line = [line, `سبک: ${STYLES[style].fa} (${r.styles.length} از ${STYLE_SEQ.length})`].filter(Boolean).join('، ');
    if (r.styles.length === STYLE_SEQ.length) { r.styleN += 1; r.styles = []; }
  }
  return line;
}

/** What the designer is told. */
export function turnBrief({ room, style }) {
  const out = [];
  if (ROOMS[room]) out.push(`The room of this design is decided: ${ROOMS[room].en}. "room" begins with the words "${ROOMS[room].en}".`);
  if (STYLES[style]) out.push(`The style of this design is decided: ${STYLES[style].en} (${STYLES[style].line}). "dressing" and "detail" show it clearly; the fronts keep the colours of the films.`);
  return out.length ? `\n${out.join('\n')}\nOnly the owner's own words may change these.` : '';
}
/** The style in Gemini's prompt. */
export function styleLine(style) { const s = STYLES[style]; return s ? `Style: ${s.en}: ${s.line}. The style shapes the joinery and furniture only, never a film colour.` : ''; }
