// Modèle de conception autonome. Les montants sont des centimes entiers.
// Chaque simulation repart à zéro. Aucune sauvegarde de jeu n’est ouverte.
export function concert(c, choix = {}) {
  const d = c.concert;
  const h = c.serveur;
  const w = c.progression[3];
  const { devis = 'standard', plan = 'A', capacite = 3, essai = 'charge',
          preuveValide = true } = choix;
  if (!['standard', 'continuite'].includes(devis) || !['A', 'AA', 'AB'].includes(plan)
      || !Number.isInteger(capacite) || capacite < 0 || capacite > d.jetons
      || !['charge', 'reprise'].includes(essai)) throw new Error('Choix du concert invalide');
  const besoin = Math.ceil(w.picParMinute / h.debitParUnite);
  const preparation = d.chargeInitiale + capacite + Number(essai === 'charge');
  const disponible = plan === 'AA' ? h.capacite * 2 : h.capacite;
  const servies = Math.min(besoin, preparation, disponible);
  const apres = plan === 'AB' && essai === 'reprise' && preuveValide
    && d.repriseSecondes <= w.delaiSecondes ? Math.min(h.capacite, servies) : 0;
  const baseOK = servies === besoin;
  const promesseOK = baseOK && (devis === 'standard' || apres === besoin);
  const reference = promesseOK && devis === 'continuite';
  const finition = Math.min(d.jetons, d.jetons - capacite + Number(essai === 'reprise'));
  const acompte = Math.round(d[devis] * d.acomptePourcent / 100);
  const solde = baseOK ? (promesseOK ? d[devis] : d.standard) - acompte : 0;
  const materiel = (plan === 'A' ? 1 : 2) * h.prix + (plan === 'AB' ? h.prixBaieB : 0);
  const caisse = c.depart + acompte + solde - materiel - 3 * c.fixeHebdomadaire;
  return {besoin, servies, apres, baseOK, promesseOK, reference, acompte, solde, materiel,
    note: 4 * Number(baseOK) + 3 * Number(promesseOK) + finition, caisse};
}

export function offre(c, segment, prix, reference, libre) {
  const o = c.offres[segment];
  if (!o || !Number.isSafeInteger(prix) || prix < 0 || !Number.isInteger(libre) || libre < 0)
    throw new Error('Offre invalide');
  if (prix > o.plafond) return {clients:0, cause:'prix'};
  if (segment === 'continuite' && !reference) return {clients:0, cause:'référence'};
  return {clients: Math.min(o.prospects, libre), cause: libre < o.prospects ? 'capacité' : ''};
}

export function saison(c, voie='standard', options={}) {
  if (!['standard','continuite'].includes(voie)) throw new Error('Voie inconnue');
  const premium = voie === 'continuite';
  const {
    bascule = true, support = true, recrue = false, copie = true, essaiStudio = true,
    repetition = true, location = true, prix = c.offres[voie].plafond,
    prime = c.inscriptions.prime, coutB = c.coutSupplementaireHoteB,
  } = options;
  if (![prime,coutB].every(x=>Number.isSafeInteger(x) && x >= 0)) throw new Error('Montant invalide');
  const concert4 = concert(c, premium ?
    {devis:voie, plan:'AB', essai:'reprise', capacite:1, preuveValide:bascule} : {});
  const h = c.serveur, s = c.studio, i = c.inscriptions;
  const vente = offre(c,voie,prix,concert4.reference,h.capacite);
  const travaux = [];
  let caisse = c.depart;
  const dureeRestauration = copie ? (essaiStudio ? s.testeeSecondes : s.nonTesteeSecondes) : null;
  const studioOK = copie && dureeRestauration <= c.progression[7].delaiSecondes;
  const renouveles = support || recrue ? Math.min(vente.clients,c.offres.ticketsParPersonne) : 0;
  const debut = 5, echeance = debut + c.offres.duree;
  const requises = Math.ceil(c.progression[11].picParMinute / h.debitParUnite);
  const libres = h.capacite - renouveles;
  const manque = Math.max(0, requises - libres);
  const louees = location ? Math.min(manque, i.maximumLouable) : 0;
  const coutLocation = louees * (premium ? i.locationProtegee : i.locationSimple);
  const reprise = repetition ? i.testeeSecondes : i.nonTesteeSecondes;
  const picOK = libres + louees >= requises && i.base <= i.plafond;
  const bonusOK = picOK && concert4.reference && reprise <= c.progression[11].delaiSecondes
    && i.base + prime <= i.plafond;
  for (const w of c.progression) {
    const n = w.semaine;
    const ouverture = caisse;
    const clients = n < debut ? 0 : (n < echeance + c.offres.graceSemaines ? vente.clients : renouveles);
    const abonnements = clients * prix;
    const contrat = n === 1 ? concert4.acompte : n === 4 ? concert4.solde :
      n === 8 && studioOK ? s.prix : n === 12 && picOK ? i.base + (bonusOK ? prime : 0) : 0;
    const materiel = n === 2 ? concert4.materiel : n === 6 ? s.nas + (copie ? s.copie : 0) : 0;
    const reservation = n === 12 ? coutLocation : 0;
    const fixes = c.fixeHebdomadaire;
    const salaires = recrue && n >= echeance ? c.recrueHebdomadaire : 0;
    const variables = premium && n >= debut ? coutB : 0;
    const flux = abonnements + contrat - materiel - reservation - fixes - salaires - variables;
    caisse += flux;
    travaux.push({voie, semaine:n, action:w.action, ouverture, contrat, abonnements, materiel,
                  reservation, fixes, salaires, variables, flux, caisse, clients});
  }
  return {voie,concert4,vente,dureeRestauration,studioOK,renouveles,requises,libres,manque,louees,
    coutLocation,picOK,bonusOK,caisse,pointBas:Math.min(...travaux.map(w=>w.caisse)),
    decouverte:concert4.baseOK && renouveles > 0 && caisse > 0,travaux};
}
