// Runs Code.gs against a mocked spreadsheet: node apps-script/test.js apps-script/Code.gs
const fs = require('fs'); const vm = require('vm'); const assert = require('assert');
// --- minimal SpreadsheetApp mock ---
function makeSheet(name){ return { name, getName(){ return name; }, cells: [], fmt:{}, getLastRow(){ return this.cells.length; }, getLastColumn(){ return Math.max(0,...this.cells.map(r=>r.length)); }, getMaxRows(){return 1000;}, insertRowsAfter(){},
  getRange(r,c,nr,nc){ const sh=this; nr=nr||1; nc=nc||1; return {
    setValues(v){ for(let i=0;i<nr;i++){ sh.cells[r-1+i]=sh.cells[r-1+i]||[]; for(let j=0;j<nc;j++) sh.cells[r-1+i][c-1+j]=v[i][j]; } return this; },
    getValues(){ const out=[]; for(let i=0;i<nr;i++){ const row=[]; for(let j=0;j<nc;j++){ const v=(sh.cells[r-1+i]||[])[c-1+j]; row.push(v===undefined?'':v);} out.push(row);} return out; },
    getValue(){ return ((sh.cells[r-1]||[])[c-1]) ?? ''; }, setValue(v){ sh.cells[r-1]=sh.cells[r-1]||[]; sh.cells[r-1][c-1]=v; return this; },
    setFontWeight(){return this;}, setNumberFormat(){return this;} }; },
  setFrozenRows(){}, clearContents(){ this.cells=[]; } }; }
const sheets={};
const ss={ getSheetByName:n=>sheets[n]||null, insertSheet:(n)=>sheets[n]=makeSheet(n), getUrl:()=>'https://docs.google.com/spreadsheets/d/x', getSpreadsheetTimeZone:()=>'Asia/Tehran', getId:()=>'x', getName:()=>'Zinax' };
const props={ZINAX_TOKEN:'tok'}, cache={};
const ctx={ SpreadsheetApp:{getActive:()=>ss, flush(){}}, CacheService:{getScriptCache:()=>({get:k=>cache[k]||null, put:(k,v)=>{cache[k]=v;}})}, ScriptApp:{WeekDay:{FRIDAY:'FRIDAY'}}, PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k], setProperty:(k,v)=>props[k]=v})},
  LockService:{getScriptLock:()=>({waitLock(){},tryLock:()=>true,releaseLock(){}})}, Utilities:{formatDate:()=> '2025-10-09 17:00', getUuid:()=> 'u'},
  ContentService:{MimeType:{JSON:'json'}, createTextOutput:t=>({t, setMimeType(){return this;}})}, Logger:{log(){}}, Date, JSON, Number, String, isNaN, Object, Math };
vm.createContext(ctx); vm.runInContext(fs.readFileSync(process.argv[2],'utf8'), ctx);
const post=b=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify(b)}}).t);
assert.equal(post({token:'bad',action:'sync'}).ok,false);
const item={id:'ZX-251009-A0001',category:'PVC',code:'101',size:'0.30*1400',unit:'m',qty:120,remaining:120,status:'IN_STOCK',shipmentId:'s1',pallet:'1',netKg:64,grossKg:null,receivedAt:1000,location:'',device:'A',updatedAt:1000};
let r=post({token:'tok',action:'sync',since:0,shipments:[{id:'s1',name:'CN-1',source:'f.xlsx',createdAt:1,updatedAt:1}],expected:[{id:'e1',shipmentId:'s1',pallet:'1',lineNo:1,category:'PVC',code:'101',size:'0.30*1400',qty:120,unit:'m',netKg:64,grossKg:67,itemId:'ZX-251009-A0001',labelId:'ZX-261017-KO0001',updatedAt:1000}],items:[item, {...item,id:'ZX-251009-A0002'}],movements:[{id:'m1',itemId:item.id,type:'IN',qty:120,reference:'Pallet 1',at:1000,device:'A',code:'101',size:'x',unit:'m'}]});
assert.ok(r.ok, JSON.stringify(r)); assert.equal(r.items.length,2); assert.equal(r.items[0].netKg,64); assert.equal(r.items[0].grossKg,null); assert.equal(r.items[0].shipmentId,'s1'); assert.equal(r.shipments[0].name,'CN-1');
assert.equal(sheets.Expected.cells[1][14],'ZX-261017-KO0001'); assert.equal(r.expected[0].labelId,'ZX-261017-KO0001');
assert.equal(sheets.Items.cells[1][8],'CN-1');
// stale update ignored, newer applied; movement dedupe
r=post({token:'tok',action:'sync',since:r.now,items:[{...item,remaining:50,updatedAt:500},{...item,id:'ZX-251009-A0002',remaining:0,status:'SHIPPED',updatedAt:2000}],movements:[{id:'mo2',itemId:'ZX-251009-A0002',type:'SPLIT',qty:120,at:2000,device:'A',code:'101',size:'x',unit:'m'},{id:'m1',itemId:item.id,type:'IN',qty:120,at:1000,device:'A',code:'101',size:'x',unit:'m'}]});
assert.equal(sheets.Items.cells[1][5],120); assert.equal(sheets.Items.cells[2][7],'SHIPPED'); assert.equal(sheets.Movements.cells.length,3);
assert.deepEqual(sheets.Stock.cells[1].slice(0,7),['PVC','101','0.30*1400','m',1,120,'No location: 1']);
assert.deepEqual(sheets['By location'].cells[1].slice(0,7),['No location','PVC','101','0.30*1400','m',1,120]);
// locations: put the remaining item in Warehouse 1 from the phone
r=post({token:'tok',action:'sync',since:0,items:[{...item,id:'ZX-251009-A0001',location:'Warehouse 1',updatedAt:3000}],movements:[{id:'mv1',itemId:'ZX-251009-A0001',type:'MOVE',qty:120,at:3000,device:'A',code:'101',size:'x',unit:'m'}]});
assert.equal(sheets.Stock.cells[1][6],'Warehouse 1: 1'); assert.equal(sheets['By location'].cells[1][0],'Warehouse 1');
// hand edit: set Remaining of A0001 (row 2) from 120 to 0
const items=sheets.Items; const before=items.cells[1][15];
items.cells[1][5]=0;
const range={getSheet:()=>items,getRow:()=>2,getLastRow:()=>2,getNumColumns:()=>1,getColumn:()=>6};
ctx.Utilities.getUuid=()=>'adj1';
while(Date.now()<=Math.max(...items.cells.slice(1).map(x=>Number(x[16])||0))){} // the edit is stamped after the last sync
ctx.onEdit({range, value:'0', oldValue:'120'});
assert.equal(items.cells[1][7],'SHIPPED'); assert.ok(items.cells[1][15]>before); assert.ok(items.cells[1][16]>0);
assert.equal(sheets.Movements.cells[4][2],'ADJUST'); assert.equal(sheets.Movements.cells[4][3],-120);
assert.equal(sheets.Stock.cells.length,1); // nothing left in stock
r=post({token:'tok',action:'sync',since:items.cells[1][16]-1});
assert.equal(r.items.length,1); assert.equal(r.items[0].status,'SHIPPED'); assert.equal(r.items[0].remaining,0);
// edits on other tabs are ignored
ctx.onEdit({range:{getSheet:()=>sheets.Stock,getRow:()=>2,getLastRow:()=>2,getNumColumns:()=>1,getColumn:()=>1}});
// ship-outs: an OUT from phone B shows in Out by day and is returned to phone A on a full pull
r=post({token:'tok',action:'sync',since:0,movements:[{id:'o1',itemId:'ZX-251009-A0002',type:'OUT',qty:30,unit:'m',code:'101',size:'0.30*1400',reference:'INV-7',at:Date.UTC(2026,9,10,9),device:'B',user:'Reza'},{id:'o2',itemId:'ZX-251009-A0002',type:'OUT',qty:90,unit:'m',code:'101',size:'0.30*1400',reference:'',at:Date.UTC(2026,9,10,11),device:'B'}]});
const out=sheets['Out by day'].cells; assert.equal(out[1][4],1); assert.equal(out[1][5],120); assert.equal(out[1][6],'INV-7'); assert.equal(out[1][7],'Reza, phone B');
r=post({token:'tok',action:'sync',since:Date.now()+1000,movementsSince:0});
assert.ok(r.movements.some(m=>m.id==='o1' && m.qty===30 && m.at===Date.UTC(2026,9,10,9) && m.device==='B' && m.user==='Reza'));
assert.equal(sheets.Movements.cells[0][11],'User');
assert.equal(post({token:'tok',action:'sync',since:Date.now()+1000}).movements.length,0);
// undo the 30 m ship-out: Out by day drops it, the log keeps both rows
post({token:'tok',action:'sync',since:0,movements:[{id:'u1',itemId:'ZX-251009-A0002',type:'UNDO',qty:30,unit:'m',code:'101',size:'0.30*1400',reference:'o1',at:Date.UTC(2026,9,10,12),device:'A',user:'Ali'}]});
assert.equal(sheets['Out by day'].cells[1][5],90); assert.equal(sheets['Out by day'].cells[1][6],'');
assert.ok(sheets.Movements.cells.some(r=>r[0]==='o1') && sheets.Movements.cells.some(r=>r[0]==='u1' && r[11]==='Ali'));
// cuts: a CUT with customer and invoice, a WASTE, then undo the WASTE
post({token:'tok',action:'sync',since:0,movements:[
  {id:'c1',itemId:'ZX-251009-A0001',type:'CUT',qty:12.5,unit:'m',code:'101',size:'0.30*1400',reference:'Bahar · F-12',at:Date.UTC(2026,9,11,9),device:'A',user:'Sara',customer:'Bahar',invoice:'F-12'},
  {id:'w1',itemId:'ZX-251009-A0001',type:'WASTE',qty:1.5,unit:'m',code:'101',size:'0.30*1400',reference:'Short end',at:Date.UTC(2026,9,11,10),device:'A',user:'Sara'}]});
let cuts=sheets.Cuts.cells; assert.equal(cuts[0][2],'Customer / reason'); assert.equal(cuts.length,3);
assert.equal(cuts[1][1],'Waste'); assert.equal(cuts[2][1],'Cut'); assert.equal(cuts[2][2],'Bahar'); assert.equal(cuts[2][3],'F-12'); assert.equal(cuts[2][6],12.5); assert.equal(cuts[2][9],'Sara');
// the mock dates every row the same day, so the cut joins the 90 m ship-out of 101
assert.ok(sheets['Out by day'].cells.some(r=>r[5]===102.5 && String(r[6]).includes('Bahar · F-12')));
assert.equal(sheets.Movements.cells[0][12],'Customer'); assert.ok(sheets.Movements.cells.some(r=>r[0]==='c1' && r[12]==='Bahar' && r[13]==='F-12'));
r=post({token:'tok',action:'sync',since:Date.now()+1000,movementsSince:0});
assert.ok(r.movements.some(m=>m.id==='c1' && m.customer==='Bahar' && m.invoice==='F-12'));
post({token:'tok',action:'sync',since:0,movements:[{id:'u2',itemId:'ZX-251009-A0001',type:'UNDO',qty:1.5,unit:'m',code:'101',size:'0.30*1400',reference:'w1',at:Date.UTC(2026,9,11,11),device:'A',user:'Sara'}]});
assert.equal(sheets.Cuts.cells.length,2); assert.equal(sheets.Cuts.cells[1][1],'Cut');
// damage: a DAMAGE row shows in Cuts with its reason, and an UNDO removes it again
post({token:'tok',action:'sync',since:0,movements:[{id:'d1',itemId:'ZX-251009-A0001',type:'DAMAGE',qty:3.5,unit:'m',code:'101',size:'0.30*1400',reference:'Torn · edge',at:Date.UTC(2026,9,11,12),device:'A',user:'Sara'}]});
assert.equal(sheets.Cuts.cells.length,3); assert.equal(sheets.Cuts.cells[1][1],'Damage'); assert.equal(sheets.Cuts.cells[1][2],'Torn · edge'); assert.equal(sheets.Cuts.cells[1][6],3.5);
post({token:'tok',action:'sync',since:0,movements:[{id:'u3',itemId:'ZX-251009-A0001',type:'UNDO',qty:3.5,unit:'m',code:'101',size:'0.30*1400',reference:'d1',at:Date.UTC(2026,9,11,13),device:'A',user:'Sara'}]});
assert.equal(sheets.Cuts.cells.length,2);
// customers: phone pushes two, a stale rename is ignored, a newer one applies
r=post({token:'tok',action:'sync',since:0,customers:[{id:'k1',name:'Bahar',createdAt:1000,createdBy:'Sara',updatedAt:1000,hidden:false},{id:'k2',name:'Ali Rezaei',createdAt:1000,createdBy:'Sara',updatedAt:1000,hidden:false}]});
assert.equal(r.customers.length,2); assert.equal(sheets.Customers.cells[0][1],'Name');
post({token:'tok',action:'sync',since:0,customers:[{id:'k1',name:'Old',createdAt:1000,createdBy:'Sara',updatedAt:500,hidden:false}]});
assert.equal(sheets.Customers.cells[1][1],'Bahar');
post({token:'tok',action:'sync',since:0,customers:[{id:'k2',name:'Ali Rezaei',createdAt:1000,createdBy:'Sara',updatedAt:2000,hidden:true}]});
assert.equal(sheets.Customers.cells[2][4],true);
// hand edit: a new name typed on row 4 gets an ID; renaming row 2 is stamped newer
const cs=sheets.Customers; cs.cells[3]=['','Mehdi Trading','','','','',''];
ctx.Utilities.getUuid=()=>'k3';
ctx.onEdit({range:{getSheet:()=>cs,getRow:()=>4,getLastRow:()=>4,getNumColumns:()=>1,getColumn:()=>2}});
assert.equal(cs.cells[3][0],'k3'); assert.equal(cs.cells[3][3],'SHEET'); assert.equal(cs.cells[3][4],false); assert.ok(cs.cells[3][5]>0);
cs.cells[1][1]='Bahar Design'; cs.cells[1][4]='yes';
ctx.onEdit({range:{getSheet:()=>cs,getRow:()=>2,getLastRow:()=>2,getNumColumns:()=>1,getColumn:()=>2}});
assert.ok(cs.cells[1][5]>1000); assert.equal(cs.cells[1][4],true);
r=post({token:'tok',action:'sync',since:Math.min(cs.cells[1][6],cs.cells[3][6])-1});
assert.ok(r.customers.some(c=>c.id==='k1' && c.name==='Bahar Design' && c.hidden===true));
assert.ok(r.customers.some(c=>c.id==='k3' && c.name==='Mehdi Trading' && c.hidden===false && c.createdBy==='SHEET'));
// bulk paste: 194 names pasted in one go all get their own ID, and a phone pulls every one of them
const custBefore=cs.cells.length; let custSeq=0; ctx.Utilities.getUuid=()=>'bulk-'+(++custSeq);
for(let i=0;i<194;i++) cs.cells[custBefore+i]=['','CUSTOMER '+i,'','','','',''];
ctx.onEdit({range:{getSheet:()=>cs,getRow:()=>custBefore+1,getLastRow:()=>custBefore+194,getNumColumns:()=>1,getColumn:()=>2}});
assert.equal(new Set(cs.cells.slice(custBefore).map(r=>r[0])).size,194); assert.ok(cs.cells.slice(custBefore).every(r=>r[3]==='SHEET' && r[4]===false && r[5]>0));
r=post({token:'tok',action:'sync',since:0}); assert.ok(r.customers.filter(c=>c.name.startsWith('CUSTOMER ')).length===194);
// deleting a row in the sheet is not sent to phones: they simply stop hearing about it
cs.cells.splice(custBefore+190,4); r=post({token:'tok',action:'sync',since:0});
assert.equal(r.customers.filter(c=>c.name.startsWith('CUSTOMER ')).length,190);
// fallback: names pasted without the trigger running are stamped by hand
cs.cells.push(['','LATE NAME','','','','','']); ctx.Utilities.getUuid=()=>'late-1'; ctx.stampCustomers();
assert.equal(cs.cells[cs.cells.length-1][0],'late-1');
// admin code and quick poll
assert.equal(post({token:'tok',action:'verifyAdmin',code:'x'}).ok,false);
ctx.Utilities.getUuid=()=>'abcd1234-ffff';
const code = ctx.adminCode_(); assert.equal(code,'ABCD1234');
assert.equal(post({token:'tok',action:'verifyAdmin',code:' abcd1234 '}).ok,true);
assert.equal(post({token:'tok',action:'verifyAdmin',code:'nope'}).error,'Wrong admin code');
const rev0 = post({token:'tok',action:'poll'}).rev; assert.ok(rev0);
assert.equal(post({token:'bad',action:'poll'}).ok,false);
// users: pushed from a phone, returned to others; hand edit of Role in the sheet
r=post({token:'tok',action:'sync',since:0,users:[{id:'u1',name:'Ali',role:'ADMIN',canReceive:true,active:true,pinHash:'h1',salt:'s1',updatedAt:1000},
  {id:'u2',name:'Reza',role:'USER',canReceive:false,active:true,pinHash:'h2',salt:'s2',updatedAt:1000}]});
assert.equal(r.users.length,2); assert.equal(sheets.Users.cells[0][5],'PinHash');
assert.ok(r.users.some(u=>u.id==='u2' && u.role==='USER' && u.pinHash==='h2' && u.active===true && u.canReceive===false));
const us=sheets.Users; us.cells[2][2]='admin'; us.cells[2][3]='yes';
ctx.onEdit({range:{getSheet:()=>us,getRow:()=>3,getLastRow:()=>3,getNumColumns:()=>1,getColumn:()=>3}});
assert.equal(us.cells[2][2],'ADMIN'); assert.equal(us.cells[2][3],true); assert.ok(us.cells[2][7]>1000);
r=post({token:'tok',action:'sync',since:us.cells[2][8]-1});
assert.ok(r.users.some(u=>u.id==='u2' && u.role==='ADMIN' && u.canReceive===true));
// requests: user asks, first decision wins, a late different decision is ignored
const rq={id:'q1',kind:'UNDO',target:'c1',summary:'Undo cut 12.5 m of 101',reason:'wrong length',requestedBy:'Reza',device:'B',requestedAt:5000,status:'PENDING',decidedBy:'',decidedAt:0,note:'',updatedAt:5000};
while(String(Date.now())<=String(rev0)){} // the rev below must be a later millisecond than rev0
r=post({token:'tok',action:'sync',since:0,requests:[rq]});
assert.ok(r.requests.some(q=>q.id==='q1' && q.status==='PENDING' && q.target==='c1' && q.reason==='wrong length'));
assert.notEqual(r.rev, rev0);
post({token:'tok',action:'sync',since:0,requests:[{...rq,status:'APPROVED',decidedBy:'Ali',decidedAt:6000,updatedAt:6000}]});
post({token:'tok',action:'sync',since:0,requests:[{...rq,status:'REJECTED',decidedBy:'Sara',decidedAt:7000,updatedAt:7000}]});
post({token:'tok',action:'sync',since:0,requests:[{...rq,updatedAt:8000}]});
const q=sheets.Requests.cells[1]; assert.equal(q[8],'APPROVED'); assert.equal(q[9],'Ali');
r=post({token:'tok',action:'sync',since:0}); assert.ok(r.requests.some(x=>x.id==='q1' && x.status==='APPROVED' && x.decidedAt===6000));
// an edit request keeps its new values
r=post({token:'tok',action:'sync',since:0,requests:[{...rq,id:'q2',kind:'EDIT',target:'ZX-251009-A0002',payload:'{"category":"EDGE_BANDING"}',updatedAt:9000}]});
assert.equal(sheets.Requests.cells[0][14],'Payload');
assert.ok(r.requests.some(x=>x.id==='q2' && x.kind==='EDIT' && x.payload==='{"category":"EDGE_BANDING"}'));
// an EDIT movement is logged but does not count as out
post({token:'tok',action:'sync',since:0,movements:[{id:'e1',itemId:'ZX-251009-A0002',type:'EDIT',qty:90,unit:'m',code:'101',size:'0.30*1400',reference:'Category PVC film → Edge banding',at:Date.UTC(2026,9,12,9),device:'A',user:'Ali'}]});
assert.ok(sheets.Movements.cells.some(r=>r[0]==='e1' && r[2]==='EDIT'));
assert.ok(!sheets['Out by day'].cells.some(r=>r[5]===90 && r[0]!=='Date' && String(r[7]).includes('Ali') && r[6]==='Category PVC film → Edge banding'));
// groups and products: pushed from a phone, Stock shows group names, rows typed in the sheet get IDs
r=post({token:'tok',action:'sync',since:0,groups:[{id:'PVC',name:'PVC film',unit:'m',pack:'roll',order:0,hidden:false,updatedAt:1},{id:'G_MDF',name:'MDF board',unit:'pcs',pack:'sheet',order:7,hidden:false,updatedAt:5000}],
  products:[{id:'P1',groupId:'PVC',code:'101',size:'0.30*1400',unit:'m',packQty:120,note:'White gloss',hidden:false,updatedAt:5000}],
  items:[{...item,id:'ZX-251009-A0009',category:'G_MDF',code:'M-18',size:'18mm',unit:'pcs',qty:10,remaining:10,location:'',updatedAt:9000}]});
assert.equal(r.groups.length,2); assert.ok(r.products.some(p=>p.id==='P1' && p.note==='White gloss' && p.packQty===120));
assert.ok(sheets.Stock.cells.some(r=>r[0]==='MDF board' && r[1]==='M-18'));
const gs=sheets.Groups; gs.cells.push(['','Handle','','','','','','']);
ctx.onEdit({range:{getSheet:()=>gs,getRow:()=>gs.cells.length,getLastRow:()=>gs.cells.length,getNumColumns:()=>1,getColumn:()=>2}});
const g=gs.cells[gs.cells.length-1]; assert.equal(g[0],'G_HANDLE'); assert.equal(g[2],'pcs'); assert.equal(g[3],'pack'); assert.equal(g[5],false);
const ps=sheets.Products; ctx.Utilities.getUuid=()=>'abcdef12-3456-7890-abcd-ef1234567890'; ps.cells.push(['','G_HANDLE','H-1','128mm','pcs',50,'Black','','','']);
ctx.onEdit({range:{getSheet:()=>ps,getRow:()=>ps.cells.length,getLastRow:()=>ps.cells.length,getNumColumns:()=>1,getColumn:()=>3}});
const pr=ps.cells[ps.cells.length-1]; assert.ok(String(pr[0]).startsWith('P_')); assert.ok(pr[8]>0);
r=post({token:'tok',action:'sync',since:Math.min(pr[9],g[7])-1});
assert.ok(r.products.some(p=>p.code==='H-1' && p.groupId==='G_HANDLE' && p.note==='Black'));
assert.ok(r.groups.some(x=>x.id==='G_HANDLE' && x.name==='Handle'));
// devices, counts, reservations and returns
r=post({token:'tok',action:'sync',since:0,device:'B',user:'Sara',appVersion:'2.15.0',
  counts:[{id:'c1',place:'Warehouse 1',at:5000,user:'Sara',device:'B',expected:3,found:2,missing:1,extra:1,missingIds:['ZX-1'],extraIds:['ZX-9']}],
  items:[{...item,id:'ZX-251009-A0077',reservedFor:'Bahar Design',updatedAt:99999}],
  movements:[{id:'ret1',itemId:'ZX-251009-A0077',type:'RETURN',qty:12,reference:'Bahar Design',at:6000,device:'B',code:'101',size:'x',unit:'m',user:'Sara',customer:'Bahar Design',invoice:'INV-9'}]});
assert.ok(r.devices.some(d=>d.device==='B' && d.user==='Sara' && d.appVersion==='2.15.0' && d.at>0));
assert.deepEqual(sheets.Counts.cells[1].slice(5,11),[3,2,1,1,'ZX-1','ZX-9']);
assert.ok(r.items.some(i=>i.id==='ZX-251009-A0077' && i.reservedFor==='Bahar Design'));
assert.ok(sheets.Cuts.cells.some(x=>x[1]==='Return' && x[2]==='Bahar Design' && x[6]===12));
post({token:'tok',action:'sync',since:0,device:'B',user:'Ali',appVersion:'2.15.0',counts:[{id:'c1',place:'Warehouse 1'}]});
assert.equal(sheets.Devices.cells.filter(x=>x[0]==='B').length,1); assert.equal(sheets.Counts.cells.length,2);
// minimum stock: pushed from a phone, read back, and listed in the Low stock tab
r=post({token:'tok',action:'sync',since:0,products:[{id:'P_MDF',groupId:'G_MDF',code:'M-18',size:'18mm',unit:'pcs',packQty:0,note:'',hidden:false,updatedAt:9500,minQty:20},
  {id:'P_OK',groupId:'PVC',code:'101',size:'0.30*1400',unit:'m',packQty:120,note:'',hidden:false,updatedAt:9500,minQty:1}]});
assert.ok(r.products.some(p=>p.id==='P_MDF' && p.minQty===20));
const lowRows=sheets['Low stock'].cells.slice(1).filter(x=>x[1]);
assert.deepEqual(lowRows.find(x=>x[1]==='M-18').slice(0,9),['MDF board','M-18','18mm','pcs',1,10,20,10,'LOW']);
assert.ok(lowRows.every(x=>x[5]<=x[6]));
// hand edit in the Items tab that onEdit never saw: found on the next sync, sent to phones and logged
{
  r=post({token:'tok',action:'sync',since:0,items:[{...item,id:'ZX-251009-H0001',code:'777',size:'0.30*1400',qty:100,remaining:100,location:'',updatedAt:50000}]});
  const it=sheets.Items, row=it.cells.findIndex(x=>x[0]==='ZX-251009-H0001');
  const itemCols=vm.runInContext('SHEETS.Items',ctx); const C=n=>itemCols.indexOf(n);
  assert.ok(String(it.cells[row][C('Check')]).includes('0.30*1400'));
  const nMoves=sheets.Movements.cells.length;
  it.cells[row][C('Size')]='0.30*1220'; it.cells[row][C('Category')]='MDF board'; it.cells[row][C('Remaining')]=60;
  const before=it.cells[row][C('ServerAt')];
  while(Date.now()<=before){} // the next stamp must fall in a later millisecond than [before]
  r=post({token:'tok',action:'sync',since:before});
  const got=r.items.find(x=>x.id==='ZX-251009-H0001');
  assert.ok(got, 'hand-edited row sent to phones');
  assert.equal(got.size,'0.30*1220'); assert.equal(got.category,'G_MDF'); assert.equal(got.remaining,60); assert.ok(got.updatedAt>50000);
  const added=sheets.Movements.cells.slice(nMoves);
  assert.ok(added.some(m=>m[2]==='ADJUST' && m[3]===-40 && m[11]==='Sheet'));
  assert.ok(added.some(m=>m[2]==='EDIT' && String(m[7]).includes('Size 0.30*1400 → 0.30*1220') && String(m[7]).includes('Category')));
  assert.ok(sheets.Stock.cells.some(x=>x[1]==='777' && x[2]==='0.30*1220' && x[5]===60 && x[8]===1));
  // nothing changed since: the next sync sends nothing new and logs nothing
  const n2=sheets.Movements.cells.length;
  r=post({token:'tok',action:'sync',since:Date.now()+1000});
  assert.equal(sheets.Movements.cells.length,n2); assert.ok(!r.items.some(x=>x.id==='ZX-251009-H0001'));
}
// Stock tab adds up all sizes of a code: a second size of 777 joins the same row
r=post({token:'tok',action:'sync',since:0,items:[{...item,id:'ZX-251009-H0002',category:'G_MDF',code:'777',size:'0.30*1400',qty:100,remaining:100,location:'',updatedAt:60000}]});
{
  const rows=sheets.Stock.cells.filter(x=>x[1]==='777');
  assert.equal(rows.length,1); assert.equal(rows[0][2],'0.30*1220, 0.30*1400'); assert.equal(rows[0][4],2); assert.equal(rows[0][5],160);
  assert.equal(sheets['By location'].cells.filter(x=>x[2]==='777').length,1);
}
// Stock tab: full / open / min / status columns
assert.deepEqual(sheets.Stock.cells[0].slice(0,11),['Category','Code','Size','Unit','Packages','Total','Locations','Full','Open','Min','Status']);
assert.ok(sheets.Stock.cells.some(x=>x[1]==='M-18' && x[9]===20 && x[10]==='LOW'));
// AI assistant: read-only stock check with its own token
{
  props.ZINAX_BOT_TOKEN='bottok';
  const bot=b=>post({token:'bottok',action:'botStock',...b});
  assert.equal(post({token:'tok',action:'botStock',code:'101'}).ok,false);
  assert.equal(bot({code:'NOPE-1'}).found,false);
  // code B305 in PVC: two sizes, BotLimit 50 each; code B305 also in edge banding to test ambiguity
  post({token:'tok',action:'sync',since:0,
    groups:[{id:'EDGE_BANDING',name:'Edge banding',unit:'m',pack:'roll',order:1,hidden:false,updatedAt:1}],
    products:[{id:'PB1',groupId:'PVC',code:'B305',size:'0.30*1400',unit:'m',packQty:100,note:'White gloss',hidden:false,updatedAt:1},
              {id:'PB2',groupId:'PVC',code:'B305',size:'0.30*1220',unit:'m',packQty:100,note:'White gloss',hidden:false,updatedAt:1},
              {id:'PB3',groupId:'EDGE_BANDING',code:'B305',size:'0.8*22',unit:'m',packQty:200,note:'',hidden:false,updatedAt:1}],
    items:[{...item,id:'ZX-B-1',category:'PVC',code:'B305',size:'0.30*1400',qty:100,remaining:100,location:'A',updatedAt:1},
           {...item,id:'ZX-B-2',category:'PVC',code:'B305',size:'0.30*1400',qty:100,remaining:100,location:'A',updatedAt:1},
           {...item,id:'ZX-B-3',category:'PVC',code:'B305',size:'0.30*1400',qty:100,remaining:40,location:'B',updatedAt:1,reservedFor:'Bahar Design'},
           {...item,id:'ZX-B-4',category:'PVC',code:'B305',size:'0.30*1220',qty:100,remaining:30,location:'B',updatedAt:1}]});
  const ps=sheets.Products, row=id=>ps.cells.findIndex(x=>x[0]===id);
  ps.cells[row('PB1')][11]=50; ps.cells[row('PB2')][11]=50;
  // a phone saving the product again keeps the BotLimit typed in the sheet
  post({token:'tok',action:'sync',since:0,products:[{id:'PB1',groupId:'PVC',code:'B305',size:'0.30*1400',unit:'m',packQty:100,note:'White gloss',hidden:false,updatedAt:99}]});
  assert.equal(ps.cells[row('PB1')][11],50);
  let a=bot({code:'b305'}); assert.ok(a.ambiguous); assert.equal(a.categories.length,2);
  a=bot({code:'B305',category:'PVC film'});
  assert.equal(a.free,230); assert.equal(a.reserved,40); assert.equal(a.limit,100); assert.equal(a.available,true);
  a=bot({code:'B305',category:'PVC',qty:150}); assert.equal(a.available,false);       // 230 > 150+100 is false
  a=bot({code:'B305',category:'PVC',size:'0.30 x 1400',qty:100}); assert.equal(a.free,200); assert.equal(a.available,true); // 200 > 150
  a=bot({code:'B305',category:'PVC',size:'0.30x1400',qty:2,qtyUnit:'roll'}); assert.equal(a.askedInUnit,200); assert.equal(a.available,false);
  a=bot({code:'B305',category:'PVC',size:'0.30*1220'}); assert.equal(a.free,30); assert.equal(a.available,false); // under its limit
  a=bot({code:'B305',category:'PVC',size:'0.40*1400'}); assert.equal(a.sizeFound,false);
  assert.equal(bot({code:'B305',category:'PVC'}).sizes.length,2);
  // group default limit when the product has none: edge banding B305 has 0 stock
  sheets.Groups.cells[sheets.Groups.cells.findIndex(x=>x[0]==='EDGE_BANDING')][8]=3;
  a=bot({code:'B305',category:'Edge banding'}); assert.equal(a.limit,3); assert.equal(a.free,0); assert.equal(a.available,false);
  // PVC film with no BotLimit anywhere: the 200 m default, once for the whole code
  post({token:'tok',action:'sync',since:0,items:[
    {...item,id:'ZX-D-1',category:'PVC',code:'D-1',size:'0.30*1400',qty:150,remaining:150,location:'A',updatedAt:1},
    {...item,id:'ZX-D-2',category:'PVC',code:'D-1',size:'0.30*1220',qty:100,remaining:100,location:'A',updatedAt:1}]});
  a=bot({code:'D-1'}); assert.equal(a.limit,200); assert.equal(a.free,250); assert.equal(a.available,true);
  a=bot({code:'D-1',qty:60}); assert.equal(a.available,false);              // 250 > 60+200 is false
  a=bot({code:'D-1',size:'0.30*1400'}); assert.equal(a.limit,200); assert.equal(a.available,false); // 150 <= 200
}
// nightly backup retention: last 30 days all, then the first of each month for 12 months
{
  const fmt=ctx.Utilities.formatDate; ctx.Utilities.formatDate=(d,tz,f)=>f==='yyyy-MM'?d.toISOString().slice(0,7):fmt(d,tz,f);
  const day=86400000, now=Date.UTC(2026,9,18);
  const backups=[]; for(let i=0;i<500;i++) backups.push({id:i, at:now-i*day});
  const del=new Set(ctx.backupsToDelete_(backups,now,'UTC').map(b=>b.id));
  for(let i=0;i<=30;i++) assert.ok(!del.has(i),'recent '+i);
  const kept=backups.filter(b=>!del.has(b.id)&&b.id>30);
  assert.ok(kept.length>=11 && kept.length<=13, 'monthly kept '+kept.length);
  assert.equal(new Set(kept.map(b=>new Date(b.at).toISOString().slice(0,7))).size, kept.length, 'one per month');
  assert.ok(kept.filter(b=>b.id<400).every(b=>new Date(b.at).getUTCDate()===1), 'first of month');
  assert.ok(del.has(499));
  ctx.Utilities.formatDate=fmt;
}
// Report of goods sent out (read-only, bot token): days, filters, undone ones left out
{
  const fmt=ctx.Utilities.formatDate; ctx.Utilities.formatDate=(d,tz,f)=>f==='yyyy-MM-dd'?d.toISOString().slice(0,10):fmt(d,tz,f);
  const rep=b=>post({token:'bottok',action:'botReport',...b});
  assert.equal(post({token:'tok',action:'botReport',from:'2026-10-10',to:'2026-10-11'}).ok,false); // the sync token is not the bot's
  assert.equal(rep({from:'10/10/2026',to:'2026-10-11'}).ok,false);
  assert.equal(rep({from:'2026-10-12',to:'2026-10-11'}).ok,false);
  let a=rep({from:'2026-10-10',to:'2026-10-11'});
  // o2 (90 m, 10 Oct) and the cut c1 (12.5 m, 11 Oct) of code 101; o1 (30 m) was undone
  assert.equal(a.operations,2); assert.deepEqual(a.totals,[{unit:'m',qty:102.5}]);
  assert.equal(a.byCode.length,1); assert.equal(a.byCode[0].code,'101'); assert.equal(a.byCode[0].total,102.5); assert.equal(a.byCode[0].operations,2);
  assert.deepEqual(a.byCode[0].customers.map(x=>x.customer+':'+x.qty),['-:90','Bahar:12.5']);
  assert.equal(rep({from:'2026-10-10',to:'2026-10-10'}).operations,1);
  assert.equal(rep({from:'2026-10-01',to:'2026-10-09'}).operations,0);
  assert.equal(rep({from:'2026-10-10',to:'2026-10-11',customer:'bah'}).byCode[0].total,12.5);
  assert.equal(rep({from:'2026-10-10',to:'2026-10-11',code:'999'}).operations,0);
  assert.equal(rep({from:'2026-10-10',to:'2026-10-11',code:'101'}).operations,2);
  assert.equal(rep({from:'2026-10-10',to:'2026-10-11',category:'PVC'}).operations,2);
  assert.equal(rep({from:'2026-10-10',to:'2026-10-11',category:'G_MDF'}).operations,0);
  assert.equal(a.rows,undefined);
  a=rep({from:'2026-10-10',to:'2026-10-11',detail:true});
  assert.equal(a.rowsTotal,2); assert.equal(a.rows[0].day,'2026-10-11'); assert.equal(a.rows[0].invoice,'F-12'); assert.equal(a.rows[0].type,'CUT');
  ctx.Utilities.formatDate=fmt;
}
props.ZINAX_LAST_BACKUP='1234';
assert.equal(post({token:'tok',action:'sync',since:0}).lastBackup,1234);
// Stock by size: tools and slides get a line per size (the size is the model); other groups add sizes up
{
  const tool={...item,category:'G_TOOLS',unit:'pcs',qty:1,remaining:1,location:'Shelf T',updatedAt:90000};
  post({token:'tok',action:'sync',since:0,
    groups:[{id:'G_TOOLS',name:'Tools',unit:'pcs',pack:'piece',order:9,hidden:false,updatedAt:90000},
            {id:'G_SLIDE_DRAWER',name:'Accessory',unit:'box',pack:'box',order:10,hidden:false,updatedAt:90000}],
    items:[{...tool,id:'ZX-T1',code:'SAW BLADE',size:'300×3.2 96 BT MDF'},{...tool,id:'ZX-T2',code:'SAW BLADE',size:'300×3.2 96 BT MDF'},
           {...tool,id:'ZX-T3',code:'SAW BLADE',size:'250×3.2 60BC WOOD'},
           {...tool,id:'ZX-S1',category:'G_SLIDE_DRAWER',unit:'box',code:'SLIDE DRAWERS',size:'45 cm SOFT CLOSE'},
           {...tool,id:'ZX-S2',category:'G_SLIDE_DRAWER',unit:'box',code:'SLIDE DRAWERS',size:'30 cm Normal'},
           {...item,id:'ZX-P1',code:'888',size:'0.30*1400',remaining:50,qty:50,location:'Shelf T',updatedAt:90000},
           {...item,id:'ZX-P2',code:'888',size:'0.35*1400',remaining:70,qty:70,location:'Shelf T',updatedAt:90000}]});
  const gcols=vm.runInContext('SHEETS.Groups',ctx);
  assert.equal(sheets.Groups.cells[0][gcols.length],'StockBySize');
  const st=()=>sheets.Stock.cells.slice(1), loc=()=>sheets['By location'].cells.slice(1);
  const saws=st().filter(x=>x[1]==='SAW BLADE');
  assert.equal(saws.length,2);
  assert.deepEqual(saws.map(x=>[x[2],x[5]]).sort(),[['250×3.2 60BC WOOD',1],['300×3.2 96 BT MDF',2]]);
  assert.equal(st().filter(x=>x[1]==='SLIDE DRAWERS').length,2);
  const pvc=st().filter(x=>x[1]==='888'); assert.equal(pvc.length,1); assert.equal(pvc[0][5],120); assert.equal(pvc[0][2],'0.30*1400, 0.35*1400');
  assert.equal(loc().filter(x=>x[0]==='Shelf T' && x[2]==='SAW BLADE').length,2);
  assert.equal(loc().filter(x=>x[0]==='Shelf T' && x[2]==='888').length,1);
  // a minimum set for one saw model is checked against that model only
  post({token:'tok',action:'sync',since:0,products:[{id:'P_SAW96',groupId:'G_TOOLS',code:'SAW BLADE',size:'300×3.2 96 BT MDF',unit:'pcs',packQty:1,note:'',hidden:false,updatedAt:90001,minQty:3}]});
  const s96=st().find(x=>x[1]==='SAW BLADE' && x[2]==='300×3.2 96 BT MDF'), s60=st().find(x=>x[1]==='SAW BLADE' && x[2]==='250×3.2 60BC WOOD');
  assert.equal(s96[9],3); assert.equal(s96[10],'LOW'); assert.equal(s60[9],''); assert.equal(s60[10],'');
  // FALSE in the sheet adds the sizes up again; TRUE splits a group that is not split by default
  const G=sheets.Groups, at=n=>G.cells.findIndex(x=>x[0]===n);
  G.cells[at('G_TOOLS')][gcols.length]=false; G.cells[at('PVC')][gcols.length]='TRUE';
  vm.runInContext('stockSheet_()',ctx);
  assert.equal(st().filter(x=>x[1]==='SAW BLADE').length,1); assert.equal(st().find(x=>x[1]==='SAW BLADE')[5],3);
  assert.equal(st().filter(x=>x[1]==='888').length,2);
  // a phone saving a group does not touch the column
  post({token:'tok',action:'sync',since:0,groups:[{id:'G_TOOLS',name:'Tools',unit:'pcs',pack:'piece',order:9,hidden:false,updatedAt:90002}]});
  assert.equal(G.cells[at('G_TOOLS')][gcols.length],false);
  assert.equal(st().filter(x=>x[1]==='SAW BLADE').length,1);
  // empty cell: back to the default
  G.cells[at('G_TOOLS')][gcols.length]=''; G.cells[at('PVC')][gcols.length]='';
  ctx.refreshStock();
  assert.equal(st().filter(x=>x[1]==='SAW BLADE').length,2); assert.equal(st().filter(x=>x[1]==='888').length,1);
}
// ---------- amounts come from the log, not from a phone's copy ----------
{
  const I=sheets.Items, M=sheets.Movements, D=24*3600*1000, t0=Date.now()-30*D;
  let uid=0; ctx.Utilities.getUuid=()=>'sheet-'+(++uid);
  const roll=id=>I.cells.find(r=>r[0]===id), left=id=>roll(id)[5], sync=(b)=>{ const r=post({token:'tok',action:'sync',since:0,...b}); assert.ok(r.ok,JSON.stringify(r)); return r; };
  const base={...item,code:'L1',qty:120,remaining:120,location:'A',reservedFor:'',updatedAt:t0,receivedAt:t0};
  const mk=(id,x={})=>sync({device:'A',items:[{...base,id,...x}],movements:[{id:'in-'+id,itemId:id,type:'IN',qty:(x.remaining??120),at:t0,device:'A',unit:'m',code:'L1',size:'x'}]});
  const mv=(id,itemId,type,qty,at,x={})=>({id,itemId,type,qty,at,device:'B',unit:'m',code:'L1',size:'x',...x});
  const got=(r,id)=>r.items.find(x=>x.id===id);

  // a phone offline for a week moves a roll the others have cut: the cuts stay, the place changes
  mk('L-1');
  sync({device:'B',items:[{...base,id:'L-1',remaining:80,updatedAt:t0+D}],movements:[mv('b-cut-1','L-1','CUT',40,t0+D,{customer:'Bahar'})]});
  let r=sync({device:'C',items:[{...base,id:'L-1',remaining:120,location:'Shelf 9',updatedAt:t0+8*D}],movements:[mv('c-mov-1','L-1','MOVE',120,t0+8*D)]});
  assert.equal(left('L-1'),80); assert.equal(roll('L-1')[13],'Shelf 9'); assert.equal(got(r,'L-1').remaining,80); assert.ok(got(r,'L-1').updatedAt>=t0+8*D);

  // a finished roll does not come back in stock because of an old copy
  sync({device:'B',items:[{...base,id:'L-1',remaining:0,status:'SHIPPED',updatedAt:t0+9*D}],movements:[mv('b-out-1','L-1','OUT',80,t0+9*D,{customer:'Bahar'})]});
  sync({device:'C',items:[{...base,id:'L-1',remaining:120,reservedFor:'Ali',updatedAt:t0+10*D}],movements:[mv('c-res-1','L-1','RESERVE',120,t0+10*D)]});
  assert.equal(left('L-1'),0); assert.equal(roll('L-1')[7],'SHIPPED'); assert.equal(roll('L-1')[18],'');

  // two phones cut the same roll before syncing: both cuts count, whichever comes first, and sending again changes nothing
  mk('L-2');
  const fromB={device:'B',items:[{...base,id:'L-2',remaining:100,updatedAt:t0+5*D}],movements:[mv('b-cut-2','L-2','CUT',20,t0+5*D)]};
  const fromC={device:'C',items:[{...base,id:'L-2',remaining:90,updatedAt:t0+4*D}],movements:[mv('c-cut-2','L-2','CUT',30,t0+4*D)]};
  sync(fromB); r=sync(fromC); assert.equal(left('L-2'),70); assert.equal(got(r,'L-2').remaining,70); assert.equal(got(r,'L-2').updatedAt,t0+5*D);
  sync(fromB); sync(fromC); assert.equal(left('L-2'),70);

  // the script stops after writing Items and before Movements: the phone sends again, nothing is taken twice
  mk('L-3');
  const two={device:'B',items:[{...base,id:'L-3',remaining:110,updatedAt:t0+D},{...base,id:'L-3new',remaining:50,updatedAt:t0+D}],
    movements:[mv('b-cut-3','L-3','CUT',10,t0+D),mv('b-in-3','L-3new','IN',120,t0+D),mv('b-cut-4','L-3new','CUT',70,t0+D+1)]};
  ctx.SpreadsheetApp.flush=()=>{ throw new Error('stopped'); };
  assert.equal(post({token:'tok',action:'sync',since:0,...two}).ok,false); assert.ok(!M.cells.some(x=>x[0]==='b-cut-3'));
  ctx.SpreadsheetApp.flush=()=>{};
  sync(two); assert.equal(left('L-3'),110); assert.equal(left('L-3new'),50); assert.equal(M.cells.filter(x=>x[0]==='b-cut-3').length,1);

  // more taken than there was: nothing goes below zero and the log says so
  mk('L-4',{remaining:50});
  sync({device:'B',movements:[mv('b-cut-5','L-4','CUT',40,t0+D)],items:[{...base,id:'L-4',remaining:10,updatedAt:t0+D}]});
  sync({device:'C',movements:[mv('c-cut-5','L-4','CUT',30,t0+D)],items:[{...base,id:'L-4',remaining:20,updatedAt:t0+D}]});
  assert.equal(left('L-4'),0); assert.equal(roll('L-4')[7],'SHIPPED');
  assert.ok(M.cells.some(x=>x[1]==='L-4'&&x[2]==='ADJUST'&&x[3]===20&&x[7]==='More was taken than was left'));

  // undo: of a cut makes a new roll and leaves the old one; of waste goes back on the roll, once
  mk('L-5');
  sync({device:'B',items:[{...base,id:'L-5',remaining:0,status:'SHIPPED',updatedAt:t0+D}],movements:[mv('cut-5','L-5','CUT',100,t0+D),mv('waste-5','L-5','WASTE',20,t0+D+1)]});
  sync({device:'C',items:[{...base,id:'L-5b',remaining:100,updatedAt:t0+2*D}],movements:[mv('undo-5a','L-5','UNDO',100,t0+2*D,{reference:'cut-5'})]});
  assert.equal(left('L-5'),0); assert.equal(left('L-5b'),100);
  sync({device:'C',items:[{...base,id:'L-5',remaining:20,updatedAt:t0+3*D}],movements:[mv('undo-5b','L-5','UNDO',20,t0+3*D,{reference:'waste-5'})]});
  sync({device:'D',items:[{...base,id:'L-5',remaining:20,updatedAt:t0+3*D}],movements:[mv('undo-5c','L-5','UNDO',20,t0+3*D,{reference:'waste-5'})]});
  assert.equal(left('L-5'),20); assert.equal(roll('L-5')[7],'IN_STOCK');

  // a whole roll out, back from the customer on the same label to another place, then split at a joint
  mk('L-6');
  sync({device:'B',items:[{...base,id:'L-6',remaining:0,status:'SHIPPED',updatedAt:t0+D}],movements:[mv('out-6','L-6','OUT',120,t0+D,{customer:'Bahar'})]});
  sync({device:'C',items:[{...base,id:'L-6',location:'Returns',updatedAt:t0+2*D}],movements:[mv('ret-6','L-6','RETURN',120,t0+2*D,{customer:'Bahar'})]});
  assert.equal(left('L-6'),120); assert.equal(roll('L-6')[13],'Returns');
  sync({device:'B',items:[{...base,id:'L-6',remaining:90,updatedAt:t0+3*D},{...base,id:'L-6p',remaining:30,updatedAt:t0+3*D}],movements:[mv('sp-6','L-6','SPLIT',30,t0+3*D),mv('spi-6','L-6p','SPLIT_IN',30,t0+3*D)]});
  assert.equal(left('L-6'),90); assert.equal(left('L-6p'),30); assert.equal(roll('L-6')[13],'Returns');

  // Remaining typed in the sheet: stands over what happened before it, and later cuts come off it
  mk('L-7');
  const n=I.cells.findIndex(x=>x[0]==='L-7'); I.cells[n][5]=60;
  ctx.onEdit({range:{getSheet:()=>I,getRow:()=>n+1,getLastRow:()=>n+1,getNumColumns:()=>1,getColumn:()=>6},value:'60',oldValue:'120'});
  sync({device:'B',items:[{...base,id:'L-7',remaining:110,updatedAt:t0+D}],movements:[mv('old-7','L-7','CUT',10,t0+D)]});
  assert.equal(left('L-7'),60);
  sync({device:'B',items:[{...base,id:'L-7',remaining:55,updatedAt:Date.now()+50}],movements:[mv('new-7','L-7','CUT',5,Date.now()+50)]});
  assert.equal(left('L-7'),55);

  // the later move wins even when its phone syncs first; a code corrected by an admin survives an old copy
  mk('L-8');
  sync({device:'B',items:[{...base,id:'L-8',location:'New',code:'L1-X',updatedAt:t0+6*D}],movements:[mv('m8b','L-8','MOVE',120,t0+6*D),mv('e8','L-8','EDIT',120,t0+6*D)]});
  sync({device:'C',items:[{...base,id:'L-8',location:'Old',remaining:115,updatedAt:t0+7*D}],movements:[mv('m8c','L-8','MOVE',120,t0+2*D),mv('c8','L-8','CUT',5,t0+7*D)]});
  assert.equal(roll('L-8')[13],'New'); assert.equal(roll('L-8')[2],'L1-X'); assert.equal(left('L-8'),115);

  // a deleted carton received again; a roll already shipped is not turned into a deleted one
  mk('L-9');
  sync({device:'B',items:[{...base,id:'L-9',remaining:0,status:'VOID',updatedAt:t0+D}],movements:[mv('v9','L-9','VOID',120,t0+D)]});
  assert.equal(roll('L-9')[7],'VOID');
  sync({device:'C',items:[{...base,id:'L-9',location:'Z',updatedAt:t0+2*D}],movements:[mv('i9','L-9','IN',120,t0+2*D)]});
  assert.equal(roll('L-9')[7],'IN_STOCK'); assert.equal(left('L-9'),120); assert.equal(roll('L-9')[13],'Z');
  sync({device:'B',items:[{...base,id:'L-9',remaining:0,status:'SHIPPED',updatedAt:t0+3*D}],movements:[mv('o9','L-9','OUT',120,t0+3*D)]});
  sync({device:'C',items:[{...base,id:'L-9',remaining:0,status:'VOID',updatedAt:t0+4*D}],movements:[mv('v9b','L-9','VOID',120,t0+4*D)]});
  assert.equal(roll('L-9')[7],'SHIPPED');

  // rows a phone did not change are not written, so something typed there at the same moment stays
  const quiet=I.cells.findIndex(x=>x[0]==='L-3new'), realRange=I.getRange; const written=new Set();
  I.getRange=function(a,b,c,d){ const g=realRange.call(this,a,b,c,d), set=g.setValues; g.setValues=function(v){ for(let k=0;k<(c||1);k++) written.add(a-1+k); return set.call(this,v); }; return g; };
  sync({device:'B',movements:[mv('x1','L-8','CUT',1,Date.now())],items:[{...base,id:'L-8',remaining:114,updatedAt:Date.now()}]});
  I.getRange=realRange; assert.ok(!written.has(quiet)); assert.equal(written.size,1); assert.equal(left('L-8'),114);

  // one phone at a time answers a request
  sync({device:'A',requests:[{id:'rq1',kind:'UNDO',target:'x',requestedBy:'U',device:'A',requestedAt:1,status:'PENDING',updatedAt:1}]});
  const claim=phone=>post({token:'tok',action:'claim',id:'rq1',phone});
  assert.equal(claim('p1').granted,true); assert.equal(claim('p2').granted,false); assert.equal(claim('p1').granted,true);
  sync({device:'A',requests:[{id:'rq1',kind:'UNDO',target:'x',requestedBy:'U',device:'A',requestedAt:1,status:'APPROVED',decidedBy:'Ali',decidedAt:2,updatedAt:2}]});
  assert.deepEqual([claim('p1').granted,claim('p1').decidedBy],[false,'Ali']);

  // one letter on two phones is reported; a new phone taking over a letter is not, and a new letter ends the report
  const shared=(device,phone)=>sync({device,phone}).devices.filter(d=>d.shared).map(d=>d.device);
  assert.deepEqual(shared('Q','p1'),[]); assert.deepEqual(shared('Q','p2'),[]); assert.deepEqual(shared('Q','p2'),[]);
  assert.deepEqual(shared('Q','p1'),['Q']); assert.deepEqual(shared('R','p1'),[]); assert.deepEqual(shared('Q','p2'),[]);

  // many phones, random work, random syncs, answers lost on the way and stops in the middle of a write
  let seed=7; const rnd=k=>{ seed=(seed*1103515245+12345)%2147483648; return seed%k; };
  for(let round=0;round<25;round++){
    const ids=[0,1,2,3].map(k=>'R'+round+'-'+k), truth={}, place={}, when={};
    sync({device:'A',items:ids.map(id=>({...base,id,qty:1000,remaining:1000})),movements:ids.map(id=>mv('in-'+id,id,'IN',1000,t0))});
    ids.forEach(id=>{ truth[id]=1000; place[id]='A'; when[id]=0; });
    const phones=[0,1,2].map(p=>({p,items:Object.fromEntries(ids.map(id=>[id,{...base,id,qty:1000,remaining:1000}])),dirty:new Set(),moves:[],waste:[]}));
    let clock=t0+D, c=0;
    const send=(ph,ok)=>{
      const body={device:'S'+ph.p,items:[...ph.dirty].map(id=>({...ph.items[id]})),movements:ph.moves.map(x=>({...x}))};
      if(ok==='stop') ctx.SpreadsheetApp.flush=()=>{ throw new Error('stopped'); };
      const r=post({token:'tok',action:'sync',since:0,...body}); ctx.SpreadsheetApp.flush=()=>{};
      if(ok!=='yes'||!r.ok) return;
      ph.dirty.clear(); ph.moves=[]; r.items.forEach(x=>{ if(ph.items[x.id]&&ph.items[x.id].updatedAt<=x.updatedAt) ph.items[x.id]={...x}; });
    };
    for(let k=0;k<60;k++){
      const ph=phones[rnd(3)], id=ids[rnd(4)], it=ph.items[id]; clock+=1000; const q=1+rnd(6), mid=('r'+round+'n'+(++c)+'-'+ph.p+'xxxxxxxx');
      const log=(type,qty,x)=>{ it.updatedAt=clock; ph.dirty.add(id); ph.moves.push(mv(mid,id,type,qty,clock,x)); };
      switch(rnd(7)){
        case 0: case 1: it.remaining-=q; truth[id]-=q; log('CUT',q,{customer:'K'}); break;
        case 2: it.remaining-=q; truth[id]-=q; log('WASTE',q); ph.waste.push([mid,id,q]); break;
        case 3: it.location='P'+c; if(clock>when[id]){ place[id]=it.location; when[id]=clock; } log('MOVE',it.remaining); break;
        case 4: { const w=ph.waste.pop(); if(!w) break; const x=ph.items[w[1]]; x.remaining+=w[2]; truth[w[1]]+=w[2]; x.updatedAt=clock; ph.dirty.add(w[1]); ph.moves.push(mv(mid,w[1],'UNDO',w[2],clock,{reference:w[0]})); break; }
        default: send(ph,['yes','yes','lost','stop'][rnd(4)]);
      }
    }
    phones.forEach(ph=>send(ph,'yes')); phones.forEach(ph=>send(ph,'yes'));
    ids.forEach(id=>{ assert.equal(left(id),truth[id],id); assert.equal(roll(id)[13],place[id]); phones.forEach(ph=>{ assert.equal(ph.items[id].remaining,truth[id]); assert.equal(ph.items[id].location,place[id]); }); });
  }
}
console.log('APPS_SCRIPT_TESTS_OK');
