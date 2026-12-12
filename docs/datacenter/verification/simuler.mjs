import {readFileSync} from 'node:fs';
import {saison} from './modele.mjs';
const c = JSON.parse(readFileSync(new URL('../donnees/reglages.json',import.meta.url), 'utf8'));
const variantes = [
  ['Référence',{}], ['Sans prime',{prime:0}], ['Test de reprise final omis',{repetition:false}],
  ['Surcoût B de 10 € par semaine',{coutB:1000}], ['Sans location',{location:false}],
  ['Sans support',{support:false}], ['Sans copie du studio',{copie:false}],
  ['Restauration non répétée',{essaiStudio:false}], ['Recrue en S9',{recrue:true}],
  ['Échec du secours au concert',{bascule:false}]
];
const parcours = variantes.map(([nom,v])=>{
  const a=saison(c,'standard',v), b=saison(c,'continuite',v);
  return {nom,standard:a.caisse,continuite:b.caisse,ecart:b.caisse-a.caisse,
    objectifStandard:a.decouverte,objectifContinuite:b.decouverte};
});
const standard=saison(c,'standard'), continuite=saison(c,'continuite');
if(process.argv.includes('--json')) console.log(JSON.stringify({standard,continuite,parcours},null,2));
else {
  const eur=v=> (v/100).toLocaleString('fr-FR',{style:'currency',currency:'EUR'});
  console.table(standard.travaux.map((s,k)=>({Semaine:k+1,Action:s.action,Standard:eur(s.caisse),Continuité:eur(continuite.travaux[k].caisse)})));
  console.table(parcours.map(p=>({Variante:p.nom,Standard:eur(p.standard),Continuité:eur(p.continuite),Écart:eur(p.ecart)})));
}
