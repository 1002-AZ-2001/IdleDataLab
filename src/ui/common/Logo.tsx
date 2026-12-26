/** Logos d'entreprise dans les menus. Décoratifs : le nom est toujours écrit à côté ou dans l'aria-label. */
import type { Logo } from '../../content/logos';
import { companyLogoSvg, rivalLogoSvg } from './logoArt';

function Drawing({ svg, size }: { svg: string; size: number }) {
  // Texte fabriqué par `logoArt` ; la seule donnée du joueur, l'initiale, y est échappée.
  return <svg className="g-logo" width={size} height={size} viewBox="0 0 48 48" aria-hidden focusable={false} dangerouslySetInnerHTML={{ __html: svg }} />;
}

export const CompanyLogo = ({ logo, name, size = 24 }: { logo: Logo; name: string; size?: number }) => <Drawing svg={companyLogoSvg(logo, name)} size={size} />;
export const RivalLogo = ({ company, size = 20 }: { company: string; size?: number }) => <Drawing svg={rivalLogoSvg(company)} size={size} />;
