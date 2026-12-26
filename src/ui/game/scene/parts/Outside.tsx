/** Extérieur (lot 20) : terrain, parking, drapeaux des filiales, bâtiments et kiosque. */
import { PX } from '../iso3d';
import { FLAG, type Layout, type SceneBuilding, type SceneOutside, type SceneSite, type SceneVehicle } from '../sceneModel';
import { rivalLogoSvg } from '../../../common/logoArt';
import { Block, BlockBatch, type Box } from './Block';
import { LogoFace } from './LogoFace';
import { GLOWING, siteBoxes } from '../siteBoxes';

const GLASS = '#bfe3f2';

function Windows({ b, rows, cols, color = GLASS }: { b: SceneBuilding; rows: number; cols: number; color?: string }) {
  // Fenêtres sur les deux faces visibles (avant +y et droite +x).
  const panes: Box[] = [];
  const stepX = (b.w - 0.4) / cols;
  const stepY = (b.d - 0.4) / cols;
  const stepZ = (b.h - 50) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const z = 30 + r * stepZ;
      panes.push({ x: b.x + 0.2 + c * stepX, y: b.y + b.d, z, w: stepX - 0.12, d: 0.02, h: stepZ - 10, color });
      panes.push({ x: b.x + b.w, y: b.y + 0.2 + c * stepY, z, w: 0.02, d: stepY - 0.12, h: stepZ - 10, color });
    }
  }
  return <BlockBatch boxes={panes} emissive={color} intensity={0.15} />;
}

/** Grand chantier (lot 39) : structure qui monte, puis bâtiment fini. */
function Site({ s }: { s: SceneSite }) {
  const boxes = siteBoxes(s);
  return (
    <group>
      <BlockBatch boxes={boxes.filter((b) => !GLOWING.has(b.color))} />
      {boxes.filter((b) => GLOWING.has(b.color)).map((b, i) => (
        <Block key={i} {...b} emissive={b.color} intensity={0.3} />
      ))}
    </group>
  );
}

function Building({ b, logo }: { b: SceneBuilding; logo: string }) {
  switch (b.kind) {
    case 'siege':
      return (
        <group>
          <Block x={b.x} y={b.y} w={b.w} d={b.d} h={b.h} color="#4f7fae" />
          <Windows b={b} rows={8} cols={3} color="#d6eefa" />
          <Block x={b.x + 0.3} y={b.y + 0.3} z={b.h} w={b.w - 0.6} d={b.d - 0.6} h={14} color="#2b2a33" />
          {/* logo du joueur en haut des deux faces visibles */}
          <LogoFace svg={logo} size={1.3} position={[b.x + b.w / 2, (b.h - 52) * PX, b.y + b.d + 0.04]} />
          <LogoFace svg={logo} size={1.3} position={[b.x + b.w + 0.04, (b.h - 52) * PX, b.y + b.d / 2]} turned />
        </group>
      );
    case 'musee':
      return (
        <group>
          <Block x={b.x} y={b.y} w={b.w} d={b.d} h={12} color="#e6dccb" />
          <Block x={b.x + 0.2} y={b.y + 0.2} z={12} w={b.w - 0.4} d={b.d - 0.6} h={b.h - 50} color="#f1ead9" />
          {[0, 1, 2, 3].map((i) => (
            <Block key={i} x={b.x + 0.25 + i * ((b.w - 0.6) / 3)} y={b.y + b.d - 0.45} z={12} w={0.16} d={0.16} h={b.h - 50} color="#fdf8ec" />
          ))}
          <Block x={b.x} y={b.y} z={b.h - 38} w={b.w} d={b.d} h={14} color="#e6dccb" />
          <Block x={b.x + 0.2} y={b.y + 0.2} z={b.h - 24} w={b.w - 0.4} d={b.d - 0.4} h={24} color="#d8ccb2" />
        </group>
      );
    case 'cafeteria':
      return (
        <group>
          <Block x={b.x} y={b.y} w={b.w} d={b.d} h={b.h} color="#e9b47c" />
          <Windows b={b} rows={1} cols={3} />
          <Block x={b.x - 0.1} y={b.y + b.d - 0.1} z={b.h - 40} w={b.w + 0.2} d={0.5} h={6} color="#c8443a" />
        </group>
      );
    default: {
      // Annexes : bureau d'études, labo R&D, centre de design, bureaux du campus.
      const color = { 'bureau-etudes': '#9aa7b8', 'labo-rd': '#f1efe9', 'centre-design': '#e8a0b4', bureaux: '#8fa7bd' }[b.kind] ?? '#9aa7b8';
      return (
        <group>
          <Block x={b.x} y={b.y} w={b.w} d={b.d} h={b.h} color={color} />
          <Windows b={b} rows={Math.max(2, Math.round(b.h / 70))} cols={3} />
          <Block x={b.x} y={b.y} z={b.h} w={b.w} d={b.d} h={6} color="#5b6270" />
        </group>
      );
    }
  }
}

/** Véhicules des routes d'export (lot 24) : semi-remorque, pile de conteneurs, avion-cargo. */
function Vehicle({ v }: { v: SceneVehicle }) {
  if (v.kind === 'semi') {
    return (
      <group>
        <Block x={v.x} y={v.y} z={10} w={v.w * 0.72} d={v.d} h={70} color="#2f6fb3" />
        <Block x={v.x + v.w * 0.75} y={v.y + 0.08} z={10} w={v.w * 0.25} d={v.d - 0.16} h={52} color="#e9e4d8" />
        <Block x={v.x + v.w * 0.97} y={v.y + 0.18} z={32} w={0.02} d={v.d - 0.36} h={18} color={GLASS} emissive={GLASS} intensity={0.3} />
        {[0.3, 1.2, v.w * 0.85].map((dx) => (
          <Block key={dx} x={v.x + dx - 0.15} y={v.y - 0.04} w={0.3} d={v.d + 0.08} h={14} color="#2b2a33" />
        ))}
      </group>
    );
  }
  if (v.kind === 'containers') {
    const colors = ['#c8443a', '#2f6fb3', '#3aa676', '#e07b39'];
    return (
      <group>
        {[0, 1].map((r) =>
          [0, 1].map((c) => <Block key={`${r}-${c}`} x={v.x} y={v.y + c * (v.d / 2)} z={r * 34} w={v.w} d={v.d / 2 - 0.04} h={32} color={colors[r * 2 + c]} />),
        )}
      </group>
    );
  }
  // Avion-cargo sur son tarmac.
  return (
    <group>
      <Block x={v.x - 0.2} y={v.y - 0.2} w={v.w + 0.4} d={v.d + 0.4} h={0.8} color="#5b6270" />
      <Block x={v.x} y={v.y + v.d * 0.38} z={14} w={v.w} d={v.d * 0.24} h={28} color="#f5f1e8" />
      <Block x={v.x + v.w * 0.35} y={v.y} z={26} w={v.w * 0.22} d={v.d} h={5} color="#dfe3e8" />
      <Block x={v.x + v.w * 0.02} y={v.y + v.d * 0.3} z={30} w={v.w * 0.12} d={v.d * 0.4} h={4} color="#dfe3e8" />
      <Block x={v.x + v.w * 0.02} y={v.y + v.d * 0.47} z={42} w={v.w * 0.12} d={0.06} h={26} color="#c8443a" />
      <Block x={v.x + v.w * 0.9} y={v.y + v.d * 0.42} z={30} w={0.04} d={v.d * 0.16} h={8} color={GLASS} emissive={GLASS} intensity={0.3} />
    </group>
  );
}

export function Outside({ L, o, logo }: { L: Layout; o: SceneOutside; logo: string }) {
  const g = o.ground;
  return (
    <group>
      {/* herbe sous tout le terrain, goudron devant et à droite */}
      <mesh rotation-x={-Math.PI / 2} position={[g.x + g.w / 2, -0.01, g.y + g.d / 2]} receiveShadow>
        <planeGeometry args={[g.w, g.d]} />
        <meshStandardMaterial color="#9cc47a" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[(0 + g.x + g.w) / 2, -0.005, L.d + (g.y + g.d - L.d) / 2]} receiveShadow>
        <planeGeometry args={[g.x + g.w, g.y + g.d - L.d]} />
        <meshStandardMaterial color="#6f747c" roughness={1} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[L.w + (g.x + g.w - L.w) / 2, -0.005, L.d / 2]} receiveShadow>
        <planeGeometry args={[g.x + g.w - L.w, L.d]} />
        <meshStandardMaterial color="#6f747c" roughness={1} />
      </mesh>
      {/* places de parking et voitures */}
      {o.cars.map((c, i) => (
        <group key={i}>
          <mesh rotation-x={-Math.PI / 2} position={[c.x - 0.15, 0.002, c.y + c.d / 2]}>
            <planeGeometry args={[0.04, c.d + 0.2]} />
            <meshBasicMaterial color="#f5f1e8" />
          </mesh>
        </group>
      ))}
      <BlockBatch boxes={o.cars.flatMap(c => [
        { x: c.x, y: c.y, z: 4, w: c.w, d: c.d, h: 16, color: c.color },
        { x: c.x + .08, y: c.y + .35, z: 20, w: c.w - .16, d: c.d - .75, h: 12, color: GLASS },
        ...[c.x - .04, c.x + c.w - .04].flatMap(x => [c.y + .2, c.y + c.d - .5].map(y => (
          { x, y, w: .08, d: .3, h: 8, color: '#2b2a33' }
        ))),
      ])} />
      {/* drapeaux des filiales */}
      <BlockBatch boxes={o.flags.flatMap((f) => [
        { x: f.x, y: f.y, w: 0.05, d: 0.05, h: FLAG.mast, color: '#c9cdd2' },
        { x: f.x + 0.05, y: f.y + 0.015, z: FLAG.mast - FLAG.h - 4, w: FLAG.w - 0.05, d: 0.02, h: FLAG.h, color: '#fdf6e3' },
      ])} />
      {o.flags.map((f) => (
        <LogoFace key={f.company} svg={rivalLogoSvg(f.company)} size={0.54} position={[f.x + 0.05 + (FLAG.w - 0.05) / 2, (FLAG.mast - 4 - FLAG.h / 2) * PX, f.y + 0.045]} />
      ))}
      {/* kiosque du réseau de boutiques */}
      {o.kiosk && (
        <group>
          <Block x={o.kiosk.x} y={o.kiosk.y} w={o.kiosk.w} d={o.kiosk.d} h={50} color="#f5f1e8" />
          <Block x={o.kiosk.x + 0.1} y={o.kiosk.y + o.kiosk.d} z={10} w={o.kiosk.w - 0.2} d={0.02} h={30} color={GLASS} emissive={GLASS} intensity={0.2} />
          {[0, 1, 2, 3].map((i) => (
            <Block key={i} x={o.kiosk!.x - 0.1 + i * ((o.kiosk!.w + 0.2) / 4)} y={o.kiosk!.y - 0.1} z={50} w={(o.kiosk!.w + 0.2) / 4} d={o.kiosk!.d + 0.5} h={8} color={i % 2 ? '#fdf6e3' : '#c8443a'} />
          ))}
        </group>
      )}
      {o.buildings.map((b) => (
        <Building key={b.kind} b={b} logo={logo} />
      ))}
      {o.sites.map((x) => (
        <Site key={x.kind} s={x} />
      ))}
      {o.vehicles.map((v) => (
        <Vehicle key={v.kind} v={v} />
      ))}
    </group>
  );
}
