/**
 * Vue isométrique 3D du datacenter (three.js), pilotée par l'état de la carrière.
 * Module chargé à la demande : il n'entre pas dans le bundle principal.
 */
import * as THREE from 'three';
import { FIRST_RACK_UNITS, MACHINES, STAGES, type IncidentKind, type MachineId } from '../content/career';
import { packRacks, rackSizes } from '../career/engine';

export interface SceneView {
  stage: number;
  machines: Record<MachineId, number>;
  /** Baies 42U achetées (hors baie 12U du palier 1). */
  extraRacks: number;
  coolingLevel: number;
  spike: boolean;
  /** Panne en cours : un gyrophare rouge clignote près de l'équipement touché. */
  incident: IncidentKind | null;
  rush: boolean;
  /** Fraction de la production réellement servie (activité des voyants). */
  activity: number;
  /** Heure de la journée (0–24, décimale) : pilote le soleil et l'éclairage. */
  dayHours: number;
  solarLevel: number;
  batteryLevel: number;
}

export interface SceneOptions {
  onWorkClick(x: number, y: number): void;
  onSpikeClick(x: number, y: number): void;
  onIncidentClick(x: number, y: number): void;
  lowQuality: boolean;
  reducedMotion: boolean;
}

const U = 0.0445;
const RACK_W = 0.6;
const RACK_D = 1.0;
const WALL_H = 2.6;

const MACHINE_COLORS: Record<MachineId, number> = {
  micro: 0x3a4452,
  occasion: 0x6b7686,
  server1u: 0x2b323d,
  storage: 0x35507a,
  gpu: 0x2f6b4a,
  blade: 0xb8c2cc,
  grid: 0x6c4aa8,
};

const LED_ON = new THREE.Color(0x7ee787);
const LED_RUSH = new THREE.Color(0xffb74d);
const LED_OFF = new THREE.Color(0x1f2a22);

function mat(color: number, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, ...opts });
}

function box(w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  m.position.set(x, y + h / 2, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

interface RackSlot {
  x: number;
  z: number;
  units: number;
}

export class DatacenterScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera: THREE.OrthographicCamera;
  private root = new THREE.Group();
  private clickable: THREE.Object3D[] = [];
  private walls: { mesh: THREE.Object3D; side: 'xneg' | 'zneg' | 'xpos' | 'zpos' }[] = [];
  private spikeMesh: THREE.Mesh;
  private spikeLight: THREE.PointLight;
  private beacon: THREE.Group;
  private beaconLight: THREE.PointLight;
  private hemi!: THREE.HemisphereLight;
  private sun!: THREE.DirectionalLight;
  private indoor!: THREE.PointLight;
  private groundMat: THREE.MeshStandardMaterial | null = null;
  private lastDayKey = -1;
  private leds: THREE.InstancedMesh | null = null;
  private ledCount = 0;
  private builtKey = '';
  private machinesKey = '';
  private view: SceneView | null = null;
  private angle = Math.PI / 4;
  private targetAngle = Math.PI / 4;
  private zoom = 1;
  private target = new THREE.Vector3();
  private viewSize = 6;
  /** Marges (px) couvertes par des panneaux posés sur la vue : la pièce est cadrée dans le reste. */
  private inset = { top: 0, right: 0, bottom: 0, left: 0 };
  private raf = 0;
  private lastLed = 0;
  private resizeObs: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private pointerDown: { x: number; y: number; target: THREE.Vector3 } | null = null;
  private dragging = false;
  private disposed = false;

  constructor(private container: HTMLElement, private opts: SceneOptions) {
    this.renderer = new THREE.WebGLRenderer({ antialias: !opts.lowQuality, alpha: false, powerPreference: 'low-power' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, opts.lowQuality ? 1 : 2));
    this.renderer.shadowMap.enabled = !opts.lowQuality;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.className = 'scene-canvas';
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x1b2330);
    this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200);

    const hemi = new THREE.HemisphereLight(0xdfe8ff, 0x2a2f38, 1.1);
    this.hemi = hemi;
    this.scene.add(hemi);
    // Éclairage intérieur : s'allume à la tombée de la nuit.
    this.indoor = new THREE.PointLight(0xffd9a0, 0, 30, 1.2);
    this.indoor.position.set(0, 2.4, 0);
    this.scene.add(this.indoor);
    const sun = new THREE.DirectionalLight(0xfff2dd, 1.6);
    this.sun = sun;
    sun.position.set(8, 14, 6);
    sun.castShadow = !opts.lowQuality;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -20;
    sun.shadow.camera.right = 20;
    sun.shadow.camera.top = 20;
    sun.shadow.camera.bottom = -20;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);
    this.scene.add(this.root);

    this.spikeMesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.32),
      new THREE.MeshStandardMaterial({ color: 0xffb74d, emissive: 0xff9800, emissiveIntensity: 1.4, roughness: 0.3 }),
    );
    this.spikeMesh.visible = false;
    this.spikeLight = new THREE.PointLight(0xffb74d, 0, 6);
    this.scene.add(this.spikeMesh, this.spikeLight);

    // Gyrophare de panne : socle, dôme rouge et lumière tournante.
    this.beacon = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 0.12, 16), new THREE.MeshStandardMaterial({ color: 0x222831 }));
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.15, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0xff3b30, emissive: 0xff1a10, emissiveIntensity: 1.6, roughness: 0.3 }),
    );
    dome.position.y = 0.06;
    this.beacon.add(base, dome);
    this.beacon.visible = false;
    this.beaconLight = new THREE.PointLight(0xff3020, 0, 7);
    this.scene.add(this.beacon, this.beaconLight);

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointerleave', this.onPointerLeave);
    el.addEventListener('wheel', this.onWheel, { passive: false });

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.resize();
    this.loop(0);
  }

  // -------------------------------------------------------------------------
  // API publique
  // -------------------------------------------------------------------------

  update(view: SceneView): void {
    this.view = view;
    const key = `${view.stage}|${view.extraRacks}|${Math.min(view.coolingLevel, 8)}|${Math.min(view.solarLevel, 8)}|${Math.min(view.batteryLevel, 6)}`;
    if (key !== this.builtKey) {
      this.builtKey = key;
      this.machinesKey = '';
      this.buildRoom(view);
    }
    const mk = MACHINES.map((m) => view.machines[m.id]).join(',');
    if (mk !== this.machinesKey) {
      this.machinesKey = mk;
      this.buildMachines(view);
    }
    this.applyDaylight(view.dayHours);
    this.spikeMesh.visible = view.spike;
    this.spikeLight.intensity = view.spike ? 3 : 0;
    this.beacon.visible = view.incident !== null;
    if (view.incident) this.placeBeacon(view.incident);
    else this.beaconLight.intensity = 0;
  }

  /** Soleil, ciel et lumière intérieure selon l'heure (mis à jour au plus 60 fois par heure de jeu). */
  private applyDaylight(hours: number): void {
    const key = Math.floor(hours * 60);
    if (key === this.lastDayKey) return;
    this.lastDayKey = key;
    const angle = (Math.PI * (hours - 6)) / 12; // lever 6 h, coucher 18 h
    const day = Math.max(0, Math.sin(angle));
    const dusk = Math.max(0, 1 - Math.abs(Math.sin(angle)) * 3) * (hours > 4 && hours < 20 ? 1 : 0);
    const lerp = (a: number, b: number, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t);
    this.sun.intensity = 0.15 + 1.5 * day;
    this.sun.color.copy(lerp(0xffa060, 0xfff2dd, Math.min(1, day * 2)));
    this.sun.position.set(Math.cos(angle) * 14, 2 + Math.max(0, Math.sin(angle)) * 12, 6);
    this.hemi.intensity = 0.35 + 0.8 * day;
    this.hemi.color.copy(lerp(0x5a6a9a, 0xdfe8ff, day));
    (this.scene.background as THREE.Color).copy(lerp(0x070b14, 0x2a3a52, day).lerp(new THREE.Color(0x5a3a3a), dusk * 0.4));
    this.groundMat?.color.copy(lerp(0x161f1c, 0x3d4a3a, day));
    this.indoor.intensity = (1 - day) * 3;
  }

  private placeBeacon(kind: IncidentKind): void {
    const { w, d } = this.room();
    const scale = Math.max(1, this.viewSize / 7);
    this.beacon.scale.setScalar(scale);
    // Climatisation : mur du fond à droite ; électricité : tableau au fond ; réseau : mur gauche.
    const pos =
      kind === 'cooling' ? new THREE.Vector3(w / 2 - 1.0, WALL_H, -d / 2 + 0.4) : kind === 'power' ? new THREE.Vector3(w / 2 - 2.2, WALL_H, -d / 2 + 0.4) : new THREE.Vector3(-w / 2 + 0.4, WALL_H, -d / 4);
    this.beacon.position.copy(pos);
    this.beaconLight.position.set(pos.x, pos.y + 0.3 * scale, pos.z + 0.4);
  }

  /** Indique les marges (px) masquées par des panneaux, pour centrer la pièce dans la zone visible. */
  setViewInset(inset: { top: number; right: number; bottom: number; left: number }): void {
    const i = this.inset;
    if (i.top === inset.top && i.right === inset.right && i.bottom === inset.bottom && i.left === inset.left) return;
    this.inset = { ...inset };
    this.updateCamera();
  }

  zoomBy(factor: number): void {
    this.zoom = Math.min(4, Math.max(0.5, this.zoom * factor));
    this.updateCamera();
  }

  rotate(dir: 1 | -1): void {
    this.targetAngle += (dir * Math.PI) / 2;
  }

  resetView(): void {
    this.zoom = 1;
    this.target.set(0, 0, 0);
    this.targetAngle = Math.PI / 4 + Math.round((this.targetAngle - Math.PI / 4) / (Math.PI * 2)) * Math.PI * 2;
    this.updateCamera();
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    const el = this.renderer.domElement;
    el.removeEventListener('pointerdown', this.onPointerDown);
    el.removeEventListener('pointermove', this.onPointerMove);
    el.removeEventListener('pointerup', this.onPointerUp);
    el.removeEventListener('pointerleave', this.onPointerLeave);
    el.removeEventListener('wheel', this.onWheel);
    this.clearGroup(this.root);
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh;
      m.geometry?.dispose?.();
      const mm = m.material as THREE.Material | THREE.Material[] | undefined;
      if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
      else mm?.dispose?.();
    });
    this.renderer.dispose();
    el.remove();
  }

  // -------------------------------------------------------------------------
  // Construction
  // -------------------------------------------------------------------------

  private clearGroup(g: THREE.Object3D): void {
    for (const child of [...g.children]) {
      child.traverse((o) => {
        const m = o as THREE.Mesh;
        m.geometry?.dispose?.();
        const mm = m.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mm)) mm.forEach((x) => x.dispose());
        else mm?.dispose?.();
      });
      g.remove(child);
    }
  }

  private room(): { w: number; d: number } {
    const r = STAGES[this.view?.stage ?? 0].room;
    return { w: r.width, d: r.depth };
  }

  private rackSlots(view: SceneView): RackSlot[] {
    const { w, d } = this.room();
    const slots: RackSlot[] = [];
    const racks: number[] = [];
    if (view.stage >= 1) racks.push(FIRST_RACK_UNITS);
    for (let i = 0; i < view.extraRacks; i++) racks.push(42);
    if (view.stage <= 1) {
      // Garage : la baie 12U au fond à droite.
      racks.forEach((units) => slots.push({ x: w / 2 - 0.8, z: -d / 2 + 0.7, units }));
      return slots;
    }
    const perRow = Math.max(1, Math.floor((w - 2.4) / (RACK_W + 0.04)));
    racks.forEach((units, i) => {
      const row = Math.floor(i / perRow);
      const col = i % perRow;
      slots.push({ x: -w / 2 + 1.8 + col * (RACK_W + 0.04), z: -d / 2 + 1.3 + row * (RACK_D + 1.3), units });
    });
    return slots;
  }

  private buildRoom(view: SceneView): void {
    this.clearGroup(this.root);
    this.clickable = [];
    this.walls = [];
    const { w, d } = this.room();
    const stage = view.stage;

    // Terrain extérieur
    this.groundMat = mat(0x3d4a3a);
    this.lastDayKey = -1;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(w + 30, d + 30), this.groundMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.02;
    ground.receiveShadow = true;
    this.root.add(ground);
    // Allée bétonnée qui mène à la porte (mur gauche)
    this.root.add(box(6, 0.02, 2.8, mat(0x6f747a), -w / 2 - 3, -0.02, 0.4));

    // Sol de la pièce
    const raised = stage >= 3;
    const floorGroup = new THREE.Group();
    if (raised) {
      // Faux plancher : toutes les dalles dans un seul InstancedMesh (un seul appel de rendu).
      const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.98, 0.08, 0.98), new THREE.MeshStandardMaterial({ roughness: 0.85 }), w * d);
      const m4 = new THREE.Matrix4();
      const c = new THREE.Color();
      let i = 0;
      for (let x = 0; x < w; x++) {
        for (let z = 0; z < d; z++) {
          m4.makeTranslation(-w / 2 + x + 0.5, 0.04, -d / 2 + z + 0.5);
          tiles.setMatrixAt(i, m4);
          tiles.setColorAt(i, c.setHex((x + z) % 2 ? 0xc9ced4 : 0xb4bac2));
          i++;
        }
      }
      tiles.receiveShadow = true;
      floorGroup.add(tiles);
    } else {
      floorGroup.add(box(w, 0.08, d, mat(stage >= 2 ? 0x8d9299 : 0x7c7f84), 0, 0, 0));
    }
    this.root.add(floorGroup);

    // Murs (coupe : seuls les murs opposés à la caméra s'affichent)
    const wallMat = mat(stage >= 3 ? 0xe4e7eb : stage >= 2 ? 0xcfd3d8 : 0xa89f94);
    const addWall = (mesh: THREE.Mesh, side: 'xneg' | 'zneg' | 'xpos' | 'zpos') => {
      this.root.add(mesh);
      this.walls.push({ mesh, side });
    };
    addWall(box(w + 0.2, WALL_H, 0.12, wallMat, 0, 0, -d / 2 - 0.06), 'zneg');
    addWall(box(0.12, WALL_H, d, wallMat, -w / 2 - 0.06, 0, 0), 'xneg');
    addWall(box(w + 0.2, WALL_H, 0.12, wallMat, 0, 0, d / 2 + 0.06), 'zpos');
    addWall(box(0.12, WALL_H, d, wallMat, w / 2 + 0.06, 0, 0), 'xpos');

    // Décor propre à chaque palier
    if (stage <= 1) this.buildGarage(w, d);
    else this.buildHall(view, w, d);

    // Baies : châssis et capots instanciés
    const slots = this.rackSlots(view);
    if (slots.length) {
      const frames = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0x1c2129, { metalness: 0.4, roughness: 0.6 }), slots.length);
      const tops = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat(0x343d4a), slots.length);
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      slots.forEach((slot, i) => {
        const h = slot.units * U + 0.12;
        m4.compose(new THREE.Vector3(slot.x, 0.08 + h / 2, slot.z), q, new THREE.Vector3(RACK_W, h, RACK_D));
        frames.setMatrixAt(i, m4);
        m4.compose(new THREE.Vector3(slot.x, 0.08 + h + 0.015, slot.z), q, new THREE.Vector3(RACK_W + 0.02, 0.03, RACK_D + 0.02));
        tops.setMatrixAt(i, m4);
      });
      frames.castShadow = frames.receiveShadow = true;
      frames.userData.kind = 'work';
      this.root.add(frames, tops);
      this.clickable.push(frames);
    }

    // Énergie : champ de panneaux solaires et armoires de batteries devant le bâtiment.
    if (view.solarLevel > 0) {
      const n = Math.min(32, 4 * view.solarLevel);
      const panels = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.05, 0.7), mat(0x1d3a6e, { metalness: 0.5, roughness: 0.3 }), n);
      const m4 = new THREE.Matrix4();
      const tilt = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.5, 0, 0));
      for (let i = 0; i < n; i++) {
        const col = i % 8;
        const row = Math.floor(i / 8);
        m4.compose(new THREE.Vector3(-w / 2 + 0.8 + col * 1.25, 0.45, d / 2 + 1.6 + row * 1.1), tilt, new THREE.Vector3(1, 1, 1));
        panels.setMatrixAt(i, m4);
      }
      panels.castShadow = true;
      this.root.add(panels);
    }
    if (view.batteryLevel > 0) {
      const n = Math.min(12, 2 * view.batteryLevel);
      for (let i = 0; i < n; i++) {
        this.root.add(box(0.6, 1.2, 0.6, mat(0xe8efe9), w / 2 + 1.2, 0, -d / 2 + 0.6 + i * 0.75));
        this.root.add(box(0.08, 0.08, 0.02, mat(0x7ee787, { emissive: 0x7ee787, emissiveIntensity: 1 }), w / 2 + 1.2, 1.0, -d / 2 + 0.92 + i * 0.75));
      }
    }

    // Extérieur selon le palier
    if (stage >= 4) {
      for (let i = 0; i < Math.min(4, stage - 2); i++) {
        this.root.add(box(1.2, 1.4, 2.2, mat(0x59606b), -w / 2 - 2.4, 0, -d / 2 + 1.5 + i * 2.8));
        this.root.add(box(1.0, 0.25, 1.0, mat(0x2b323d), -w / 2 - 2.4, 1.4, -d / 2 + 1.5 + i * 2.8));
      }
      const gen = box(2.4, 1.2, 1.2, mat(0xc7a33a), w / 2 + 3.6, 0, -d / 2 + 1.5);
      this.root.add(gen);
    }
    if (stage >= 5) {
      for (let i = 0; i < 3; i++) this.root.add(box(6, 3.2, 5, mat(0x9aa3ad), -w / 2 - 9, 0, -d / 2 + 3 + i * 7));
    }

    this.viewSize = Math.max(w, d) * 0.62 + 1.5;
    this.updateCamera();
    this.updateWalls();
  }

  private buildGarage(w: number, d: number): void {
    // Porte de garage sectionnelle sur le mur gauche
    const doorMat = mat(0xd9dde2);
    for (let i = 0; i < 6; i++) this.root.add(box(0.06, 0.34, 2.6, doorMat, -w / 2 + 0.01, 0.1 + i * 0.36, 0.4));
    // Établi + étagère au fond, terminal cliquable
    const wood = mat(0x8a6a48);
    const bench = new THREE.Group();
    bench.add(box(2.6, 0.06, 0.7, wood, -w / 2 + 2.0, 0.8, -d / 2 + 0.45));
    for (const dx of [-1.2, 1.2]) bench.add(box(0.06, 0.8, 0.6, wood, -w / 2 + 2.0 + dx, 0, -d / 2 + 0.45));
    bench.add(box(2.6, 0.04, 0.35, wood, -w / 2 + 2.0, 1.55, -d / 2 + 0.22));
    bench.add(box(2.6, 0.04, 0.35, wood, -w / 2 + 2.0, 2.0, -d / 2 + 0.22));
    bench.children.forEach((c) => (c.userData.kind = 'work'));
    this.root.add(bench);
    this.clickable.push(...bench.children);
    const laptop = box(0.5, 0.03, 0.35, mat(0x2b323d), -w / 2 + 1.4, 0.86, -d / 2 + 0.5);
    const screen = box(0.5, 0.32, 0.03, mat(0x0f1318, { emissive: 0x4fc3f7, emissiveIntensity: 0.6 }), -w / 2 + 1.4, 0.89, -d / 2 + 0.32);
    laptop.userData.kind = 'work';
    screen.userData.kind = 'work';
    this.root.add(laptop, screen);
    this.clickable.push(laptop, screen);
    // Tableau électrique, cartons, lampe
    this.root.add(box(0.5, 0.7, 0.12, mat(0xe6e1d6), w / 2 - 2.2, 1.2, -d / 2 + 0.08));
    const carton = mat(0xb9925e);
    this.root.add(box(0.6, 0.45, 0.5, carton, w / 2 - 0.6, 0.08, d / 2 - 0.6));
    this.root.add(box(0.45, 0.35, 0.4, carton, w / 2 - 0.65, 0.53, d / 2 - 0.6));
    this.root.add(box(0.5, 0.06, 0.12, mat(0xfff3c4, { emissive: 0xfff3c4, emissiveIntensity: 0.8 }), 0, 2.3, -d / 2 + 0.08));
  }

  private buildHall(view: SceneView, w: number, d: number): void {
    // Étagères à microserveurs le long du mur gauche
    const shelfMat = mat(0x59606b, { metalness: 0.3 });
    const shelves = Math.ceil(STAGES[view.stage].floorSlots / 10);
    for (let i = 0; i < Math.min(shelves, Math.floor(d / 1.2)); i++) {
      const z = -d / 2 + 0.8 + i * 1.2;
      for (const y of [0.6, 1.2]) {
        const s = box(0.4, 0.04, 1.0, shelfMat, -w / 2 + 0.3, y, z);
        s.userData.kind = 'work';
        this.root.add(s);
        this.clickable.push(s);
      }
    }
    // Climatiseurs de précision sur le mur du fond (selon le niveau de refroidissement)
    const crac = Math.min(Math.max(1, view.coolingLevel), Math.floor((w - 2) / 1.4), 8);
    for (let i = 0; i < crac; i++) {
      this.root.add(box(1.0, 1.9, 0.6, mat(0xf2f4f6), w / 2 - 1.0 - i * 1.4, 0.08, -d / 2 + 0.35));
      this.root.add(box(0.7, 0.5, 0.02, mat(0x9aa7b5), w / 2 - 1.0 - i * 1.4, 1.2, -d / 2 + 0.66));
    }
    // Bureau de supervision
    this.root.add(box(1.4, 0.05, 0.7, mat(0xd9dde2), w / 2 - 1.2, 0.75, d / 2 - 0.8));
    this.root.add(box(0.6, 0.38, 0.04, mat(0x0f1318, { emissive: 0x4fc3f7, emissiveIntensity: 0.5 }), w / 2 - 1.2, 0.8, d / 2 - 1.05));
    // Piliers pour les grands bâtiments
    if (view.stage >= 4) {
      for (let x = -w / 2 + 4; x < w / 2 - 1; x += 6) {
        for (let z = -d / 2 + 4; z < d / 2 - 1; z += 6) this.root.add(box(0.4, WALL_H, 0.4, mat(0xbfc5cc), x, 0, z));
      }
    }
  }

  private buildMachines(view: SceneView): void {
    // Retire les anciennes machines
    for (const child of [...this.root.children]) {
      if (child.userData.machines) {
        this.root.remove(child);
        // Retirer aussi les meshes descendants des cibles de clic (sinon ils s'accumulent).
        const gone = new Set<THREE.Object3D>();
        child.traverse((o) => gone.add(o));
        this.clickable = this.clickable.filter((c) => !gone.has(c));
        child.traverse((o) => {
          const m = o as THREE.Mesh;
          m.geometry?.dispose?.();
          (m.material as THREE.Material | undefined)?.dispose?.();
        });
      }
    }
    const { w, d } = this.room();
    const slabs: { pos: THREE.Vector3; h: number; color: number; led: THREE.Vector3 }[] = [];
    // Microserveurs : sur l'étagère du garage ou les étagères du hall
    const micro = view.machines.micro;
    for (let i = 0; i < micro; i++) {
      let x: number;
      let y: number;
      let z: number;
      if (view.stage <= 1) {
        const level = Math.floor(i / 5);
        x = -w / 2 + 1.0 + (i % 5) * 0.48;
        y = level === 0 ? 1.59 : 2.04;
        z = -d / 2 + 0.22;
      } else {
        const shelf = Math.floor(i / 10);
        const k = i % 10;
        x = -w / 2 + 0.3;
        y = k < 5 ? 0.64 : 1.24;
        z = -d / 2 + 0.8 + shelf * 1.2 - 0.38 + (k % 5) * 0.19;
      }
      slabs.push({ pos: new THREE.Vector3(x, y, z), h: 0.12, color: MACHINE_COLORS.micro, led: new THREE.Vector3(x + 0.1, y + 0.06, z + 0.16) });
    }
    // Machines de baie : même rangement que le moteur (une machine payée est toujours visible)
    const slots = this.rackSlots(view);
    const packed = packRacks(view.machines, rackSizes(view.stage, view.extraRacks));
    packed.racks.forEach((items, r) => {
      const s = slots[r];
      if (!s) return;
      for (const it of items) {
        const h = it.units * U - 0.006;
        const y = 0.14 + it.startU * U;
        slabs.push({
          pos: new THREE.Vector3(s.x, y, s.z + 0.02),
          h,
          color: MACHINE_COLORS[it.id],
          led: new THREE.Vector3(s.x - RACK_W / 2 + 0.1, y + h / 2, s.z + RACK_D / 2 + 0.03),
        });
      }
    });
    const group = new THREE.Group();
    group.userData.machines = true;
    if (slabs.length) {
      const geo = new THREE.BoxGeometry(1, 1, 1);
      const material = new THREE.MeshStandardMaterial({ roughness: 0.6, metalness: 0.3 });
      const mesh = new THREE.InstancedMesh(geo, material, slabs.length);
      const m4 = new THREE.Matrix4();
      const c = new THREE.Color();
      slabs.forEach((sl, i) => {
        const isMicro = sl.h === 0.12;
        const sx = isMicro ? 0.36 : RACK_W - 0.06;
        const sz = isMicro ? 0.3 : RACK_D - 0.04;
        m4.compose(new THREE.Vector3(sl.pos.x, sl.pos.y + sl.h / 2, sl.pos.z), new THREE.Quaternion(), new THREE.Vector3(sx, sl.h, sz));
        mesh.setMatrixAt(i, m4);
        mesh.setColorAt(i, c.setHex(sl.color));
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.userData.kind = 'work';
      group.add(mesh);
      this.clickable.push(mesh);

      const ledGeo = new THREE.BoxGeometry(0.05, 0.025, 0.015);
      const ledMat = new THREE.MeshBasicMaterial();
      const leds = new THREE.InstancedMesh(ledGeo, ledMat, slabs.length);
      slabs.forEach((sl, i) => {
        m4.makeTranslation(sl.led.x, sl.led.y, sl.led.z);
        leds.setMatrixAt(i, m4);
        leds.setColorAt(i, LED_ON);
      });
      group.add(leds);
      this.leds = leds;
      this.ledCount = slabs.length;
    } else {
      this.leds = null;
      this.ledCount = 0;
    }
    this.root.add(group);
  }

  // -------------------------------------------------------------------------
  // Caméra et rendu
  // -------------------------------------------------------------------------

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.updateCamera();
  }

  private updateCamera(): void {
    const { clientWidth: w, clientHeight: h } = this.container;
    const fw = w || 300;
    const fh = h || 200;
    // Zone visible : la vue moins les panneaux posés dessus. Le cadrage se calcule sur elle.
    const { top, right, bottom, left } = this.inset;
    const vw = Math.max(80, fw - left - right);
    const vh = Math.max(80, fh - top - bottom);
    const aspect = vw / vh;
    // Zone étroite (mobile) : élargir le cadrage pour garder toute la pièce.
    const half = (this.viewSize / this.zoom) * (aspect < 1.2 ? 1.2 / aspect : 1);
    const perPx = (2 * half) / vh;
    // Décalage du centre de la zone visible par rapport au centre de la vue (px).
    const cx = (left - right) / 2;
    const cy = (top - bottom) / 2;
    this.camera.left = (-fw / 2 - cx) * perPx;
    this.camera.right = (fw / 2 - cx) * perPx;
    this.camera.top = (fh / 2 + cy) * perPx;
    this.camera.bottom = (-fh / 2 + cy) * perPx;
    const dist = 40;
    const elev = Math.atan(1 / Math.SQRT2); // angle isométrique
    this.camera.position.set(
      this.target.x + dist * Math.cos(elev) * Math.cos(this.angle),
      this.target.y + dist * Math.sin(elev),
      this.target.z + dist * Math.cos(elev) * Math.sin(this.angle),
    );
    this.camera.lookAt(this.target);
    this.camera.updateProjectionMatrix();
  }

  private updateWalls(): void {
    const cx = Math.cos(this.angle);
    const cz = Math.sin(this.angle);
    for (const { mesh, side } of this.walls) {
      mesh.visible =
        (side === 'xneg' && cx > 0.01) || (side === 'xpos' && cx < -0.01) || (side === 'zneg' && cz > 0.01) || (side === 'zpos' && cz < -0.01);
    }
  }

  private loop = (t: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    if (Math.abs(this.targetAngle - this.angle) > 1e-3) {
      // Mouvement réduit : rotation instantanée.
      this.angle = this.opts.reducedMotion ? this.targetAngle : this.angle + (this.targetAngle - this.angle) * 0.15;
      if (Math.abs(this.targetAngle - this.angle) < 1e-3) this.angle = this.targetAngle;
      this.updateCamera();
      this.updateWalls();
    }
    const v = this.view;
    if (v?.spike) {
      const { d } = this.room();
      const bob = this.opts.reducedMotion ? 0 : Math.sin(t / 300) * 0.15;
      const scale = Math.max(1, this.viewSize / 6);
      this.spikeMesh.scale.setScalar(scale);
      this.spikeMesh.position.set(0, 2.9 + scale * 0.6 + bob, -d / 4);
      if (!this.opts.reducedMotion) this.spikeMesh.rotation.y = t / 500;
      this.spikeLight.position.copy(this.spikeMesh.position);
    }
    if (v?.incident) {
      // Gyrophare : la lumière pulse ; sans animation, elle reste allumée.
      this.beaconLight.intensity = this.opts.reducedMotion ? 2.5 : 1.5 + Math.abs(Math.sin(t / 180)) * 3.5;
      if (!this.opts.reducedMotion) this.beacon.rotation.y = t / 200;
    }
    // Voyants : activité proportionnelle à la production servie
    if (this.leds && v && t - this.lastLed > (this.opts.lowQuality ? 300 : 150)) {
      this.lastLed = t;
      if (!this.opts.reducedMotion) {
        const flips = Math.max(1, Math.round(this.ledCount * 0.08 * Math.max(0.1, v.activity)));
        for (let k = 0; k < flips; k++) {
          const i = Math.floor(Math.random() * this.ledCount);
          this.leds.setColorAt(i, Math.random() < 0.5 ? LED_OFF : v.rush ? LED_RUSH : LED_ON);
        }
        if (this.leds.instanceColor) this.leds.instanceColor.needsUpdate = true;
      }
    }
    this.renderer.render(this.scene, this.camera);
  };

  // -------------------------------------------------------------------------
  // Pointeur : clic, glisser pour déplacer, molette pour zoomer
  // -------------------------------------------------------------------------

  private pick(ev: PointerEvent): 'spike' | 'incident' | 'work' | null {
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new THREE.Vector2(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    if (this.spikeMesh.visible && this.raycaster.intersectObject(this.spikeMesh).length) return 'spike';
    if (this.beacon.visible && this.raycaster.intersectObject(this.beacon, true).length) return 'incident';
    return this.raycaster.intersectObjects(this.clickable, false).length ? 'work' : null;
  }

  private onPointerDown = (ev: PointerEvent): void => {
    this.pointerDown = { x: ev.clientX, y: ev.clientY, target: this.target.clone() };
    this.dragging = false;
  };

  private onPointerMove = (ev: PointerEvent): void => {
    if (this.pointerDown && (ev.buttons & 1) === 1) {
      const dx = ev.clientX - this.pointerDown.x;
      const dy = ev.clientY - this.pointerDown.y;
      if (!this.dragging && Math.hypot(dx, dy) > 6) this.dragging = true;
      if (this.dragging) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const worldPerPx = (this.camera.top - this.camera.bottom) / rect.height;
        const right = new THREE.Vector3(-Math.sin(this.angle), 0, Math.cos(this.angle));
        const fwd = new THREE.Vector3(-Math.cos(this.angle), 0, -Math.sin(this.angle));
        this.target.copy(this.pointerDown.target).addScaledVector(right, -dx * worldPerPx).addScaledVector(fwd, dy * worldPerPx * 1.4);
        this.updateCamera();
      }
      return;
    }
    const hit = this.pick(ev);
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
  };

  private onPointerUp = (ev: PointerEvent): void => {
    const wasDrag = this.dragging;
    this.pointerDown = null;
    this.dragging = false;
    if (wasDrag) return;
    const hit = this.pick(ev);
    const rect = this.container.getBoundingClientRect();
    if (hit === 'spike') this.opts.onSpikeClick(ev.clientX - rect.left, ev.clientY - rect.top);
    else if (hit === 'incident') this.opts.onIncidentClick(ev.clientX - rect.left, ev.clientY - rect.top);
    else if (hit === 'work') this.opts.onWorkClick(ev.clientX - rect.left, ev.clientY - rect.top);
  };

  private onPointerLeave = (): void => {
    this.pointerDown = null;
    this.dragging = false;
  };

  private onWheel = (ev: WheelEvent): void => {
    ev.preventDefault();
    this.zoomBy(ev.deltaY < 0 ? 1.1 : 1 / 1.1);
  };
}

/** Vérifie que WebGL est disponible avant de charger la scène. */
export function webglAvailable(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}
