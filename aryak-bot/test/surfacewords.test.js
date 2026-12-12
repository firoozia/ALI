// The surface of a film in the video prompt (the owner, 03/12): a whole phrase, and the number on a dark front, never on the rug.
import test from 'node:test';
import assert from 'node:assert/strict';
import { wholeWords, geminiTemplate, geminiPhotoTemplate } from '../src/social.js';

const WALL = 'central feature wall with arched niche surrounds and the door into the dining room';
const films = [
  { code: '222', name: 'Greige solid', words: 'Light stone-greige solid', where: 'tall storage doors', tone: { hex: '#C4C0BD' } },
  { code: '308', name: 'Dark walnut', words: 'Dark brown walnut', where: WALL, tone: { hex: '#523E2E' } },
];

test('a surface is never cut in the middle of a phrase (video V1: «... and the door into the»)', () => {
  assert.equal(wholeWords(WALL, 20), WALL, 'a phrase of fourteen words stays whole');
  assert.equal(wholeWords(WALL, 12), 'central feature wall with arched niche surrounds', 'too long: it ends at its last whole part');
  assert.equal(wholeWords('tall doors beside the', 20), 'tall doors', 'no joining word at the end');
  assert.equal(wholeWords('fluted panels, the island sides and the', 20), 'fluted panels, the island sides');
  assert.equal(wholeWords('one two three four five six', 4), 'one two three four', 'nothing to cut at');
  for (const p of [geminiTemplate({ room: 'majlis', films }), geminiPhotoTemplate({ room: 'majlis', films })]) {
    assert.match(p, /\(Dark brown walnut\) ONLY on the central feature wall with arched niche surrounds and the door into the dining room[.:]/);
  }
});

test('the number stands in front of the darkest film, named in short, never on a light floor or rug', () => {
  assert.match(geminiPhotoTemplate({ room: 'majlis', films }), /"\+971 55 769 9100" below it[^\n]*in front of the central feature wall, never over a light floor/);
  assert.match(geminiTemplate({ room: 'majlis', films }), /in front of a plain, uninterrupted part of the central feature wall: "ARYAK"/);
  const short = geminiTemplate({ room: 'kitchen', films: [{ ...films[1], where: 'black and brass doors' }] });
  assert.match(short, /uninterrupted part of the black and brass doors: /, 'a short name is kept whole');
});

test('a light film asks for its light (video V1: the light greige came out a dark yellow beige); a dark one does not', () => {
  for (const p of [geminiPhotoTemplate({ room: 'majlis', films })]) {
    assert.match(p, /ONLY on the tall storage doors; brightly lit, as light as Image 1, never darker or yellower; a grey undertone exactly as Image 1, never brown, tan or yellow\./); // a greige (05/12)
    assert.equal(p.split('brightly lit').length, 2, 'only the light film');
  }
  const p = geminiTemplate({ room: 'majlis', films });
  assert.match(p, /tall storage doors: light, much nearer to the white ceiling than to a black line; perfectly neutral, like a photographer's grey card\./);
  assert.match(p, /the dining room: dark, yet clearly lighter than a black line; its colour as rich and saturated as in the image\./);
  assert.match(geminiTemplate({ room: 'majlis', films: [{ ...films[0], tone: null }] }), /ONLY on the tall storage doors\.\n/, 'an unknown colour says nothing');
});
