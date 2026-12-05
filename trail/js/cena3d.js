// Cena 3D (Three.js). Só desenha: todos os números vêm de K, montado a partir do motor de cálculo.
import * as THREE from 'three';

const R = 1.25, H = 3.6, CUSTO_X = 3.6, COLS = 16, ESP = 0.34;
const POS = [
  [0, 3.2, 11],
  [1.5, 4.6, 8.2],
  [-3.5, 2.8, 8.5],
  [-1.5, 2.2, 7.2],
  [3, 3.5, 8],
  [3.2, 2.6, 7.5],
  [0, 8.6, 11.2],
  [0.6, 10.6, 15.8]
];
const OLHA = [
  [0, 1.6, 0],
  [0, 3.2, 0],
  [0, 1.8, 0],
  [0, 1.8, 0],
  [0, 1.8, 0],
  [3.6, 0.4, 0],
  [0, -1.0, 1.0],
  [1.0, -1.1, 1.0]
];
const BRL_DARK = new THREE.Color(0xeee6d9);
const BRL_LIGHT = new THREE.Color(0x10362b);
const USD = new THREE.Color(0x7fb592);
const cor = new THREE.Color();
const lim = (x) => Math.min(1, Math.max(0, x));

export function criar(host) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  } catch {
    return null;
  }
  const mob = innerWidth <= 800;
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, mob ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.setAttribute('aria-hidden', 'true');
  host.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 80);
  scene.add(new THREE.HemisphereLight(0xeee6d9, 0x0b2921, 1.35));
  const sol = new THREE.DirectionalLight(0xffffff, 2.2);
  sol.position.set(4, 8, 5);
  scene.add(sol);

  const seg = mob ? 24 : 44;
  const geo = new THREE.CylinderGeometry(R, R, 1, seg);
  const metal = (c, r, m) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m });
  const chaoMat = metal(0x0e2f26, 1, 0);
  const chao = new THREE.Mesh(new THREE.CircleGeometry(8.5, 64).rotateX(-Math.PI / 2), chaoMat);
  chao.position.y = -0.01;
  scene.add(chao);

  const pilha = new THREE.InstancedMesh(geo, metal(0xffffff, 0.32, 0.55), 100);
  pilha.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  let corBRL = BRL_DARK;
  pilha.setColorAt(0, corBRL);
  const grupo = new THREE.Group();
  grupo.add(pilha);
  scene.add(grupo);

  const placas = [0, 1, 2].map(() => {
    const m = new THREE.Mesh(geo, metal(0xe53828, 0.4, 0.3));
    m.visible = false;
    scene.add(m);
    return m;
  });

  const fichas = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.145, 0.145, 0.05, mob ? 12 : 20),
    metal(0x7fb592, 0.3, 0.55),
    240
  );
  fichas.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  fichas.count = 0;
  scene.add(fichas);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const P = new THREE.Vector3();
  const S = new THREE.Vector3();
  const olha = new THREE.Vector3();
  let K = null, n = 0, chave = '';

  const ajustar = () => {
    const w = host.clientWidth || 1;
    const h = host.clientHeight || 1;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = w / h < 1 ? 46 : 32;
    cam.updateProjectionMatrix();
    chave = '';
  };
  new ResizeObserver(ajustar).observe(host);
  ajustar();

  return {
    setTema(escuro) {
      corBRL = escuro ? BRL_DARK : BRL_LIGHT;
      chaoMat.color.setHex(escuro ? 0x0e2f26 : 0xd9d0c1);
      chave = '';
    },
    montar(k, total) {
      K = k;
      n = total;
      fichas.count = total;
      chave = '';
    },
    limpar() {
      K = null;
      n = 0;
      fichas.count = 0;
      chave = '';
      pilha.visible = false;
      placas.forEach((p) => { p.visible = false; });
      fichas.instanceMatrix.needsUpdate = true;
      renderer.render(scene, cam);
    },
    desenhar(i, f, k = K) {
      if (!k) return;
      const id = `${i}|${f.toFixed(4)}|${n}|${k.hf[1]}|${k.th[0]}|${corBRL.getHex()}`;
      if (id === chave) return;
      chave = id;

      const g = (a) => a[i] + (a[i + 1] - a[i]) * f;
      const cf = g(k.cf);
      const th = g(k.th) / 180;
      const hp = g(k.hf) * (1 - cf) + k.hR * cf;

      // Oculta o cilindro quando convertido em cotas e sem residual relevante,
      // ou desloca para trás quando há residual, evitando sobreposição nas fichas.
      const mostrarPilha = hp > 0.004 && (cf < 0.92 || k.hR > 0.004);
      pilha.visible = mostrarPilha;
      if (mostrarPilha) {
        const lh = H / 100;
        for (let l = 0; l < 100; l++) {
          const v = lim(hp * 100 - l);
          P.set(0, l * lh + (v * lh) / 2, 0);
          S.set(1, v > 0.001 ? Math.max(v * lh * 0.86, 1e-4) : 1e-4, 1);
          pilha.setMatrixAt(l, m4.compose(P, q.identity(), S));
          cor.copy(corBRL).lerp(USD, lim(th * 1.7 - (l / 100) * 0.7));
          pilha.setColorAt(l, cor);
        }
        pilha.instanceMatrix.needsUpdate = pilha.instanceColor.needsUpdate = true;
        grupo.rotation.y = th * Math.PI * 2;
        grupo.position.set(0, Math.sin(th * Math.PI) * 0.9, -cf * 2.4);
        const escPilha = k.hR <= 0.004 ? Math.max(0.01, 1 - cf * 0.95) : 1 - cf * 0.35;
        grupo.scale.setScalar(escPilha);
      }

      // Placas de custo saem do topo da pilha e formam a pilha vermelha ao lado
      let base = 0;
      [k.iof, k.spr, k.fee].forEach((a, j) => {
        const e = g(a);
        const esp = Math.max(k.esp[j] * H, 0.03);
        const p = placas[j];
        p.visible = e > 0.002;
        if (p.visible) {
          p.scale.set(1, esp, 1);
          p.position.set(
            e * CUSTO_X,
            hp * H * (1 - e) + (base + esp / 2) * e + Math.sin(Math.PI * e) * 1.3,
            -cf * 1.2
          );
        }
        base += esp;
      });

      // Fichas: uma por cota, em grade organizada bem acima do HUD
      const v = cf * n;
      const lin = Math.ceil(n / COLS);
      for (let c = 0; c < n; c++) {
        const p = lim(v - c);
        P.set(
          (c % COLS - (COLS - 1) / 2) * ESP,
          0.03 + (1 - p) * 2.8,
          (Math.floor(c / COLS) - (lin - 1) / 2) * ESP + 1.0
        );
        S.setScalar(p > 0.002 ? 1 : 1e-4);
        fichas.setMatrixAt(c, m4.compose(P, q.identity(), S));
      }
      fichas.instanceMatrix.needsUpdate = true;

      // Câmera acompanha o dinheiro sem cortar fichas no HUD inferior
      const d = cam.aspect < 1 ? 1.38 : 1;
      const s = (a) => a[i].map((x, j) => x + (a[i + 1][j] - x) * f);
      const [px, py, pz] = s(POS);
      const [lx, ly, lz] = s(OLHA);
      cam.position.set(px * d, py * d, pz * d);
      cam.lookAt(olha.set(lx, ly, lz));
      renderer.render(scene, cam);
    }
  };
}
