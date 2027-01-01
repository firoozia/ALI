// A small stand-in for Google Sheets and Apps Script, for the tests here and in the app.
const fs = require('fs'); const vm = require('vm');
function makeSheet(name){ return { name, getName(){ return name; }, cells: [], fmt:{}, getLastRow(){ return this.cells.length; }, getLastColumn(){ return Math.max(0,...this.cells.map(r=>r.length)); }, getMaxRows(){return 1000;}, insertRowsAfter(){},
  getRange(r,c,nr,nc){ const sh=this; nr=nr||1; nc=nc||1; return {
    setValues(v){ for(let i=0;i<nr;i++){ sh.cells[r-1+i]=sh.cells[r-1+i]||[]; for(let j=0;j<nc;j++) sh.cells[r-1+i][c-1+j]=v[i][j]; } return this; },
    getValues(){ const out=[]; for(let i=0;i<nr;i++){ const row=[]; for(let j=0;j<nc;j++){ const v=(sh.cells[r-1+i]||[])[c-1+j]; row.push(v===undefined?'':v);} out.push(row);} return out; },
    getValue(){ return ((sh.cells[r-1]||[])[c-1]) ?? ''; }, setValue(v){ sh.cells[r-1]=sh.cells[r-1]||[]; sh.cells[r-1][c-1]=v; return this; },
    getSheet(){return sh;}, getRow(){return r;}, getLastRow(){return r+nr-1;}, getColumn(){return c;}, getNumColumns(){return nc;},
    setFontWeight(){return this;}, setNumberFormat(){return this;} }; },
  setFrozenRows(){}, clearContents(){ this.cells=[]; } }; }
/** Runs [files] together, as one Apps Script project, on a spreadsheet of their own. */
function load(...files){
const sheets={};
const ss={ getSheetByName:n=>sheets[n]||null, insertSheet:(n)=>sheets[n]=makeSheet(n), getUrl:()=>'https://docs.google.com/spreadsheets/d/x', getSpreadsheetTimeZone:()=>'Asia/Tehran', getId:()=>'x', getName:()=>'Zinax' };
const props={ZINAX_TOKEN:'tok'}, cache={};
const ctx={ SpreadsheetApp:{getActive:()=>ss, flush(){}}, CacheService:{getScriptCache:()=>({get:k=>cache[k]||null, put:(k,v)=>{cache[k]=v;}, remove:k=>{delete cache[k];}})}, ScriptApp:{WeekDay:{FRIDAY:'FRIDAY'}}, PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k], setProperty:(k,v)=>props[k]=v})},
  LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}})}, Utilities:{formatDate:()=> '2025-10-09 17:00', getUuid:()=> 'u'},
  ContentService:{MimeType:{JSON:'json'}, createTextOutput:t=>({t, getContent:()=>t, setMimeType(){return this;}})}, Logger:{log(){}}, Date, JSON, Number, String, isNaN, Object, Math };
vm.createContext(ctx); vm.runInContext(files.map(f=>fs.readFileSync(f,'utf8')).join('\n'), ctx);
return { ctx, sheets, ss, props, cache };
}
module.exports = { load };
