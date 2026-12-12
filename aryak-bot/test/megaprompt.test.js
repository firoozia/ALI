// The mega prompt (the owner, 12/12: «the colours are wrong … exactly the catalogue's»).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closeInLight, colourWords, isPale, labOf, neutralRoom } from '../src/megaprompt.js';
import { geminiTemplate } from '../src/social.js';
import { STYLES } from '../src/roomround.js';

test('a sample\'s colour is measured as CIE Lab and said beside the white ceiling and a black line', () => {
  assert.deepEqual(labOf('#6D5843').map((v) => Math.round(v * 10) / 10), [39, 5.3, 15.4]);
  assert.equal(labOf(''), null); assert.equal(colourWords(''), '');
  assert.match(colourWords('#EBEDEE'), /^pure clean white, as bright as the white ceiling beside it; perfectly neutral$/);
  assert.match(colourWords('#E0E1E0'), /^almost white/);
  assert.match(colourWords('#727777'), /^medium, halfway[^;]*; perfectly neutral, like a photographer's grey card$/);
  assert.match(colourWords('#323232'), /^very dark, almost black/);
  assert.match(colourWords('#B49A76', { grain: true }), /^light-medium, [^;]*; its colour as rich and saturated as in the image$/);
  assert.match(colourWords('#E8E7E3', { grain: true }), /^almost white[^;]*; perfectly neutral, its fine grain clearly seen$/, 'a white ash (502) is never asked for a rich colour');
  assert.deepEqual(['#EBEDEE', '#B49A76', ''].map(isPale), [true, false, false]);
});

test('films of almost one lightness go back to the designer (12/12: the grey 202 beside the walnut 1806)', () => {
  const f = (code, hex) => ({ code, tone: { hex } });
  assert.deepEqual(closeInLight([f('A', '#6D5843'), f('B', '#5F5F60'), f('C', '#E0E1E0')]), [['A', 'B']]);
  assert.deepEqual(closeInLight([f('A', '#323232'), f('B', '#B49A76'), f('C', '#EBEDEE')]), []);
  assert.deepEqual(closeInLight([f('A', ''), f('B', '#B49A76')]), []);
});

test('nothing in the room tints the films; a film keeps its own colour words', () => {
  assert.equal(neutralRoom('Slim brass handles, a beige rug, a travertine table and a rattan chair.'), 'Slim brushed steel handles, a pale grey rug, a white stone with grey veins table and a white woven rope chair.');
  const films = [{ name: 'Ivory cream', words: 'Pale ivory-cream solid', where: 'tall doors' }];
  assert.equal(neutralRoom('Ivory cream doors beside a gold lamp and an ivory sofa.', films), 'Ivory cream doors beside a brushed steel lamp and a pale grey sofa.');
  for (const s of Object.values(STYLES)) assert.equal(neutralRoom(s.line), s.line, s.en);
});

test('the filled prompt: the colours first, a charcoal line on a pale film only, the dressing without brass', () => {
  const films = [{ code: '1816', name: 'Graphite leather matte', words: 'Plain graphite leather', where: 'the central towel island', tone: { hex: '#323232' } },
    { code: '1807', name: 'Sand beige oak', words: 'Sand-coloured oak', where: 'tall locker doors', tone: { hex: '#B49A76' } },
    { code: '503', name: 'Cool white solid', words: 'Plain solid white', where: 'tall cabinet doors', tone: { hex: '#EBEDEE' } }];
  const p = geminiTemplate({ room: 'Home spa and changing lounge', films, dressing: 'A long serene room. Brass taps, a beige bench and white orchids.' });
  assert.ok(p.indexOf('COLOUR MASTER') < p.indexOf('ROOM DESIGN'));
  assert.match(p, /Brushed steel taps/); assert.match(p, /a pale grey bench and white orchids\./);
  assert.doesNotMatch(p, /\bbrass\b/i);
  assert.equal(p.split('thin line and dot charcoal').length, 2); assert.match(p, /Label 3: "503"[^\n]*charcoal/);
  assert.ok(p.split(/\s+/).length < 1000, 'as long as the prompts that were made');
});
