// Code.gs as a small server for the app's tests: one request body per line in, one answer per line out.
// A line starting with "STOP " stops the script between writing Items and writing Movements.
const { load } = require('./mock.js');
const { ctx, sheets, ss } = load(require('path').join(__dirname, 'Code.gs'));
let uid = 0; ctx.Utilities.getUuid = () => 'sheet-' + (++uid);
require('readline').createInterface({ input: process.stdin }).on('line', line => {
  if (line.startsWith('CELLS ')) return console.log(JSON.stringify((sheets[line.slice(6)] || { cells: [] }).cells));
  const stop = line.startsWith('STOP ');
  ctx.SpreadsheetApp.flush = () => { if (stop) throw new Error('stopped'); };
  console.log(ctx.doPost({ postData: { contents: stop ? line.slice(5) : line } }).t);
});
