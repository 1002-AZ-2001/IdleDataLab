import {test} from 'node:test';
import {strict as a} from 'node:assert';
import {readFileSync} from 'node:fs';
import {concert,offre,saison} from './modele.mjs';
const c = JSON.parse(readFileSync(new URL('../donnees/reglages.json',import.meta.url), 'utf8'));
const choix={devis:'continuite',plan:'AB',capacite:1,essai:'reprise'};
const simple=v=>saison(c,'standard',v);
const double=v=>saison(c,'continuite',v);
test('01 · Le direct est servi avec un hôte mais la coupure éteint A',()=>{
  const s=concert(c);
  a.deepEqual([s.besoin,s.servies,s.apres,s.note,s.acompte,s.solde,s.caisse],[4,4,0,7,120000,180000,875000]);
});
test('02 · Le devis avec continuité tient ses deux promesses',()=>{
  const s=concert(c,choix);
  a.deepEqual([s.servies,s.apres,s.note,s.acompte,s.solde,s.caisse],[4,4,10,172000,258000,795000]);
});
test('03 · Un essai invalidé laisse le solde de base',()=>{
  const s=concert(c,{...choix,preuveValide:false});
  a.deepEqual([s.apres,s.reference,s.solde,s.caisse],[0,false,128000,665000]);
});
test('04 · Deux hôtes sur A ne donnent aucune capacité de secours',()=>a.equal(concert(c,{...choix,plan:'AA'}).apres,0));
test('05 · Préparation insuffisante, solde en attente',()=>{
  const s=concert(c,{...choix,capacite:0});
  a.deepEqual([s.servies,s.solde,s.promesseOK],[3,0,false]);
});
test('06 · Pas de quatrième jeton',()=>a.throws(()=>concert(c,{capacite:4})));
test('07 · Les deux plafonds sont inclusifs',()=>{
  a.equal(offre(c,'standard',9000,false,6).clients,3);
  a.equal(offre(c,'continuite',15000,true,6).clients,2);
  a.equal(offre(c,'standard',9001,false,6).cause,'prix');
  a.equal(offre(c,'continuite',15001,true,6).cause,'prix');
});
test('08 · Une place disponible pour deux demandes, refus motivé',()=>{
  a.deepEqual(offre(c,'continuite',15000,true,1),{clients:1,cause:'capacité'});
});
test('09 · La référence est obligatoire pour les organisateurs',()=>{
  a.equal(offre(c,'continuite',15000,false,6).cause,'référence');
  a.equal(double({bascule:false}).vente.clients,0);
});
test('10 · Restauration réelle en 48 secondes, tardive en 68 secondes',()=>{
  a.equal(simple().studioOK,true);
  a.equal(simple({essaiStudio:false}).studioOK,false);
  a.equal(double({copie:false}).studioOK,false);
  a.equal(simple().caisse-simple({copie:false}).caisse,115000);
});
test('11 · Quatre semaines, puis une semaine de grâce payée avant le départ',()=>{
  const s=simple({support:false});
  a.deepEqual(s.travaux.map(w=>w.clients),[0,0,0,0,3,3,3,3,3,0,0,0]);
  a.equal(s.decouverte,false);
  a.equal(simple({support:false,recrue:true}).decouverte,true);
});
test('12 · Les deux plans couvrent cinq unités à la fin',()=>{
  const s=simple(),d=double();
  a.deepEqual([s.requises,s.libres,s.louees,s.coutLocation,s.picOK],[5,3,2,40000,true]);
  a.deepEqual([d.requises,d.libres,d.louees,d.coutLocation,d.picOK],[5,4,1,25000,true]);
});
test('13 · La vente finale est perdue sans le complément de capacité',()=>{
  a.equal(simple({location:false}).picOK,false);a.equal(double({location:false}).picOK,false);
  a.equal(double({location:false}).travaux[11].contrat,0);
});
test('14 · Prime soumise à une preuve valide et au plafond de devis',()=>{
  a.equal(double({repetition:false}).bonusOK,false);
  a.equal(double({prime:50000}).bonusOK,true);
  a.equal(double({prime:50001}).bonusOK,false);
});
test('15 · Douze clôtures et une seule charge par semaine',()=>{
  for (const r of [simple(),double()]) {
    a.equal(r.travaux.length,12);
    let sum=c.depart;
    r.travaux.forEach((w,i)=>{
      a.equal(w.semaine,i+1); a.equal(w.ouverture,sum); a.equal(w.fixes,35000);
      for(const v of Object.values(w)) if(typeof v==='number') a.ok(Number.isSafeInteger(v));
      sum+=w.contrat+w.abonnements-w.materiel-w.reservation-w.fixes-w.salaires-w.variables;
      a.equal(sum,w.caisse);
    });
    a.equal(r.travaux[3].caisse,r.concert4.caisse-35000);
    a.equal(r.travaux.filter(w=>w.abonnements>0).length,8);
  }
});
test('16 · Deux voies rentables dans le cas central',()=>{
  a.deepEqual([simple().caisse,double().caisse],[941000,945000]);
  a.deepEqual([simple().pointBas,double().pointBas],[695000,537000]);
  a.ok(simple().decouverte && double().decouverte);
});
test('17 · La prime de 410 euros donne exactement la parité',()=>{
  a.equal(double({prime:41000}).caisse,simple().caisse);
  a.equal(double({prime:0}).caisse-simple().caisse,-41000);
});
test('18 · Huit fois cinq euros absorbent l’avantage du secours',()=>{
  a.equal(double({coutB:500}).caisse,simple().caisse);
  a.equal(double({coutB:1000}).caisse-simple().caisse,-4000);
});
test('19 · Rejouer la saison donne les mêmes résultats sans changer les réglages',()=>{
  const avant=JSON.stringify(c);a.deepEqual(double(),double());a.equal(JSON.stringify(c),avant);
});
test('20 · Saisons extrêmes et les combinaisons des huit options',()=>{
  for(const voie of ['standard','continuite']) for(let mask=0;mask<256;mask++) {
    const options=Object.fromEntries(['bascule','support','recrue','copie','essaiStudio','repetition','location','coutB'].map((n,k)=>[n,k===7?(mask&128?1000:0):!!(mask & (1<<k))]));
    const s=saison(c,voie,options);
    a.equal(s.travaux.length,12);
    a.ok(!s.bonusOK || (s.picOK && s.concert4.reference && options.repetition));
    a.ok(s.louees<=2 && s.libres>=0);
    a.ok(s.travaux.every(w=>Number.isSafeInteger(w.caisse)&&w.clients<=c.serveur.capacite));
    a.equal(s.caisse,c.depart+s.travaux.reduce((a,b)=>a+b.flux,0));
  }
});
