/** Première partie guidée (lot 43) : étapes courtes, validées par l'état de la partie. */
export type GuideId = 'produit' | 'composants' | 'esthetique' | 'sortie' | 'contrat' | 'recherche' | 'atelier' | 'employe';

export interface GuideStep {
  id: GuideId;
  title: string;
  hint: string;
}

export const GUIDE_STEPS: readonly GuideStep[] = [
  { id: 'produit', title: 'Lance ta calculatrice', hint: 'Clique sur Nouveau produit et choisis la calculatrice.' },
  { id: 'composants', title: 'Choisis ses composants', hint: 'Prends des pièces qui tiennent dans ton budget.' },
  { id: 'esthetique', title: 'Choisis son esthétique', hint: 'Le style plaît à ton public.' },
  { id: 'sortie', title: 'Sors-la', hint: 'Fixe le prix et la garantie, puis lance la vente.' },
  { id: 'contrat', title: 'Accepte un contrat', hint: 'Un petit client paie vite et donne des points de recherche.' },
  { id: 'recherche', title: 'Dépense tes points de recherche', hint: 'Une technologie rend tes prochains produits meilleurs.' },
  { id: 'atelier', title: 'Déménage dans l’atelier', hint: 'L’atelier ouvre quatre postes pour une équipe.' },
  { id: 'employe', title: 'Recrute ton premier employé', hint: 'Un ingénieur fait avancer tes projets plus vite.' },
];
