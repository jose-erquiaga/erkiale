import assert from 'node:assert/strict'; import test from 'node:test';
import * as L from './budgetSections';
import {DEFAULT_WORKS} from '../data/works';
const ln=(uds:number,...d:(number|undefined)[]):any=>({id:'x',room:'r',mode:'measures',uds,length:d[0],width:d[1],height:d[2]});
// cantidad y precio de las 42 partidas del PDF
const Q=[[21.10,35],[31.88,35],[85.25,25],[3,60],[14.5,15],[58,9],[11.25,65],[16.88,55],[98.25,35],[302.09,29],[21.5,35],[2,90],[1,180],[4,150],[21.1,45],[22.2,45],[137.36,70],[85,65],[115,9],[115,15],[10.6,70],[9.6,70],[2,650],[110,35],[54,9],[85,55],[25,35],[1,350],[85,45],[85,35],[54,12],[21.12,110],[21.12,45],[21.12,35],[21.12,45],[1,950],[1,936],[1,2262],[1,1534],[345.02,8.9],[137.36,8.9],[97.5,11.9]];
test('PDF Puerto Banús total',()=>{assert.equal(Q.length,42);assert.equal(L.round2(Q.reduce((a,[q,p])=>a+L.round2(q*p),0)),76821.89)});
test('medidas del PDF',()=>{
 const tab=[ln(1,1.95,undefined,2.5),ln(1,1.2,undefined,2.5),ln(1,2,undefined,2.5),ln(1,1.2,undefined,2.5),ln(1,2.2,undefined,2.5),ln(1,3,undefined,2.5),ln(1,1,undefined,3)] as any;
 const t=L.linesTotals(tab,'m2',35);assert.equal(t.qty,31.88);assert.equal(t.total,1115.8);
 assert.equal(L.linesTotals([ln(1,110),ln(-1,25)],'m2',55).total,4675);
 const p=[[1,115,2.5],[1,3.95,2.5],[1,1.15,2.5],[1,2.2,2.5],[1,1.4,2.5],[1,3.5,2.5],[1,4.35,2.5],[1,4.75,2.5],[1,1.7,2.5]].map(([u,l,h])=>ln(u,l,undefined,h));
 const r=L.linesTotals(p,'m2',8.9);assert.equal(r.qty,345.02);assert.equal(r.total,3070.68);
 assert.equal(L.linesTotals([ln(3)],'ud',60).total,180);assert.equal(L.linesTotals([ln(1)],'m2',60).total,0);
});
test('numeros',()=>{for(const [t,k,v] of [['7,40','measure',7.4],['7.40','measure',7.4],['1.100','money',1100],['1.100','measure',1.1],['1.100,50 €','money',1100.5],['-1','measure',-1],['','money',undefined],['abc','money',undefined],['5110','money',5110]] as any)assert.equal(L.parseNumber(t,k),v)});
test('guardar y reabrir, tres modos',()=>{
 assert.equal(DEFAULT_WORKS.filter(w=>w.section==='albanileria'&&!w.general).length,33);assert.equal(DEFAULT_WORKS.filter(w=>w.general).length,4);assert.equal(new Set(DEFAULT_WORKS.map(w=>w.id)).size,DEFAULT_WORKS.length);
 const d=L.buildDraft('albanileria',DEFAULT_WORKS,[]);const g=(id:string)=>d.works.find(w=>w.workId===id)!;
 assert.equal(L.draftToItems(d).length,0);
 const s=g('dem-suelo');s.selected=true;s.lines=[L.lineForRoom(s,{id:'1',name:'Cocina',floor:7.4,perimeter:11.5,height:2.5}),{id:'b',room:'Baño 1',mode:'total',amount:900}];
 const a=g('dem-alicatados');a.selected=true;a.lines=[L.lineForRoom(a,{id:'1',name:'Cocina',floor:7.4,perimeter:11.5,height:2.5})];
 const x=g('dem-general');x.selected=true;x.total=1500;
 assert.deepEqual(L.draftProblems(d),[]);assert.deepEqual(L.doubledGroups(d),['Demoliciones']);
 assert.equal(L.workTotal(s),1159);assert.equal(L.workTotal(a),718.75);
 d.vatRate=10;const items=L.draftToItems(d);JSON.stringify(items,(k,v)=>{assert.notEqual(v,undefined);return v});
 for(const i of items){assert(i.qty>0&&i.total>=0&&i.price>=0&&i.unit&&i.concept)}
 const back=L.buildDraft('albanileria',DEFAULT_WORKS,items.map((i,n)=>({...i,firebaseId:'f'+n})));
 assert.equal(L.draftTotal(back),L.draftTotal(d));assert.equal(back.vatRate,10);assert.equal(back.works.filter(w=>w.selected).length,3);
 d.singlePrice=true;assert.equal(L.draftProblems(d).length,1);d.singleTotal=5110;const one=L.draftToItems(d);assert.equal(one.length,1);assert.equal(one[0].includes!.length,3);
 const b2=L.buildDraft('albanileria',DEFAULT_WORKS,one);assert(b2.singlePrice);assert.equal(b2.singleTotal,5110);
 assert.equal(L.docColumns(one).measures,false);assert.equal(L.docColumns(items).width,false);
});
test('iva',()=>{const v=L.vatSummary([{total:100,vatRate:10},{total:200}] as any);assert.equal(v.vat,52);assert.equal(v.total,352);assert.equal(L.vatSummary([{total:7914.03}] as any).vat,1661.95)});
