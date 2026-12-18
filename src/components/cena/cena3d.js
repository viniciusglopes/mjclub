// Cena 3D da abertura: o mascote como um pin esmaltado (o desenho original, com
// espessura), o celular com a tela real do app e a carteirinha do clube.
// Só é baixada depois da página pronta e quando há GPU (ver cena-abertura.tsx).
import {
  ACESFilmicToneMapping,
  AmbientLight,
  CanvasTexture,
  CylinderGeometry,
  DirectionalLight,
  ExtrudeGeometry,
  Group,
  HemisphereLight,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PCFSoftShadowMap,
  PerspectiveCamera,
  RepeatWrapping,
  Scene,
  ShadowMaterial,
  Shape,
  ShapeGeometry,
  SphereGeometry,
  SRGBColorSpace,
  TextureLoader,
  WebGLRenderer,
} from "three";

import contorno from "./mascote-contorno.json";

const TINTA = 0x14110e;
const OURO = 0xd79a2b;

function retangulo(w, h, r) {
  const s = new Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** Face plana com UV de 0 a 1, para a imagem caber inteira na forma. */
function face(forma, w, h, material) {
  const g = new ShapeGeometry(forma, 14);
  const { uv, position } = g.attributes;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, position.getX(i) / w + 0.5, position.getY(i) / h + 0.5);
  }
  return new Mesh(g, material);
}

/** Recebe a sombra do que passa na frente sem mudar as cores da imagem. */
function pelicula(malha) {
  const m = new Mesh(malha.geometry, new ShadowMaterial({ opacity: 0.34 }));
  m.position.z = malha.position.z + 0.004;
  m.receiveShadow = true;
  return m;
}

function mascote(textura) {
  const g = new Group();
  const h = 2.62;
  const w = h * contorno.prop;
  const forma = new Shape();
  contorno.pontos.forEach(([x, y], i) => {
    const px = (x - 0.5) * w;
    const py = (y - 0.5) * h;
    if (i === 0) forma.moveTo(px, py);
    else forma.lineTo(px, py);
  });
  const corpo = new ExtrudeGeometry(forma, {
    depth: 0.12,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.006,
    bevelSegments: 2,
  });
  corpo.translate(0, 0, -0.138);
  const metal = new MeshStandardMaterial({ color: OURO, metalness: 0.75, roughness: 0.34 });
  const verso = new MeshStandardMaterial({ color: TINTA, metalness: 0.3, roughness: 0.5 });
  g.add(new Mesh(corpo, [verso, metal]));
  const frente = face(forma, w, h, new MeshBasicMaterial({ map: textura, toneMapped: false }));
  frente.position.z = 0.002;
  g.add(frente, pelicula(frente));
  return g;
}

function celular(textura) {
  const g = new Group();
  const W = 1.0;
  const H = 2.06;
  const corpo = new ExtrudeGeometry(retangulo(W, H, 0.15), {
    depth: 0.08,
    bevelEnabled: true,
    bevelThickness: 0.022,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 10,
  });
  corpo.translate(0, 0, -0.08);
  const casca = new Mesh(
    corpo,
    new MeshPhysicalMaterial({ color: 0x2b241b, roughness: 0.3, metalness: 0.7, clearcoat: 1, clearcoatRoughness: 0.2 }),
  );
  casca.castShadow = true;
  g.add(casca);
  const tela = face(retangulo(0.945, 1.967, 0.115), 0.945, 1.967, new MeshBasicMaterial({ map: textura, toneMapped: false }));
  tela.position.z = 0.024;
  g.add(tela, pelicula(tela));
  return g;
}

/** Carteirinha desenhada em canvas com a letra do site. Dados de exemplo. */
function texturaCarteira(letra) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 646;
  const x = c.getContext("2d");
  x.fillStyle = "#15120e";
  x.fillRect(0, 0, 1024, 646);
  x.save();
  x.translate(1024, 0);
  x.rotate(Math.PI / 4);
  ["#edb23e", "#f3ead6", "#15120e", "#edb23e"].forEach((cor, i) => {
    x.fillStyle = cor;
    x.fillRect(-400, 118 + i * 34, 1000, 34);
  });
  x.restore();
  x.textBaseline = "alphabetic";
  x.fillStyle = "#edb23e";
  x.font = `104px ${letra}`;
  x.fillText("MJClub", 66, 170);
  x.fillStyle = "#f3ead6";
  x.font = "500 38px system-ui, sans-serif";
  x.fillText("Clube de benefícios", 70, 232);
  x.font = `82px ${letra}`;
  x.fillText("João Pereira", 66, 480);
  x.fillStyle = "#c4b9a6";
  x.font = "600 40px ui-monospace, Menlo, Consolas, monospace";
  x.fillText("MJ-7K42-9QX", 70, 562);
  x.font = "500 34px system-ui, sans-serif";
  x.textAlign = "right";
  x.fillText("exemplo", 954, 562);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

function carteira(textura) {
  const g = new Group();
  const w = 1.36;
  const h = 0.858;
  const corpo = new ExtrudeGeometry(retangulo(w, h, 0.07), {
    depth: 0.02,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.012,
    bevelSegments: 3,
  });
  corpo.translate(0, 0, -0.032);
  const casca = new Mesh(corpo, new MeshStandardMaterial({ color: OURO, metalness: 0.8, roughness: 0.28 }));
  casca.castShadow = true;
  g.add(casca);
  const frente = face(retangulo(w, h, 0.07), w, h, new MeshBasicMaterial({ map: textura, toneMapped: false }));
  frente.position.z = 0.003;
  g.add(frente);
  return g;
}

/** Poste de barbearia: as listras sobem pela textura, o vidro fica parado. */
function poste() {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const x = c.getContext("2d");
  const cores = ["#15120e", "#f3ead6", "#fff6df", "#f3ead6"];
  for (let i = -8; i < 12; i++) {
    x.fillStyle = cores[((i % 4) + 4) % 4];
    x.beginPath();
    x.moveTo(0, i * 32);
    x.lineTo(128, i * 32 - 128);
    x.lineTo(128, i * 32 - 96);
    x.lineTo(0, i * 32 + 32);
    x.fill();
  }
  const listras = new CanvasTexture(c);
  listras.colorSpace = SRGBColorSpace;
  listras.wrapS = listras.wrapT = RepeatWrapping;
  listras.repeat.set(1, 2.6);

  const g = new Group();
  const metal = new MeshStandardMaterial({ color: OURO, metalness: 0.85, roughness: 0.25 });
  const tubo = new Mesh(
    new CylinderGeometry(0.15, 0.15, 1.15, 32),
    new MeshPhysicalMaterial({ map: listras, roughness: 0.25, clearcoat: 1 }),
  );
  g.add(tubo);
  for (const lado of [-1, 1]) {
    const aro = new Mesh(new CylinderGeometry(0.2, 0.2, 0.1, 32), metal);
    aro.position.y = lado * 0.6;
    const copo = new Mesh(new CylinderGeometry(lado > 0 ? 0.13 : 0.18, lado > 0 ? 0.18 : 0.13, 0.12, 32), metal);
    copo.position.y = lado * 0.7;
    const bola = new Mesh(new SphereGeometry(0.11, 24, 16), metal);
    bola.position.y = lado * 0.82;
    g.add(aro, copo, bola);
  }
  return { grupo: g, listras };
}

const suave = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

/**
 * @param {HTMLCanvasElement} canvas
 * @param {{ mascote: string, tela: string, letra: string, parado?: boolean, aoPronto?: () => void }} opcoes
 */
export function iniciar(canvas, opcoes) {
  const parado = !!opcoes.parado;
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;

  const cena = new Scene();
  const camera = new PerspectiveCamera(28, 1, 0.1, 40);
  camera.position.set(0, 0, 7.2);
  cena.add(new HemisphereLight(0xfff2d0, 0x6b4510, 1.5), new AmbientLight(0xffffff, 0.35));
  const sol = new DirectionalLight(0xfff0d2, 3);
  sol.position.set(2.6, 3.4, 5);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  sol.shadow.camera.left = sol.shadow.camera.bottom = -2.6;
  sol.shadow.camera.right = sol.shadow.camera.top = 2.6;
  sol.shadow.radius = 6;
  cena.add(sol);
  const beira = new DirectionalLight(0xffffff, 2);
  beira.position.set(-4, 1, 1);
  cena.add(beira);

  const tudo = new Group();
  cena.add(tudo);

  const carregador = new TextureLoader();
  const imagem = (url) =>
    carregador.loadAsync(url).then((t) => {
      t.colorSpace = SRGBColorSpace;
      t.anisotropy = 8;
      return t;
    });

  let encerrado = false;
  let rodando = false;
  let visivel = true;
  let quadro = 0;
  let inicio = 0;
  let pecas = null;
  const alvo = { x: 0, y: 0 };
  const atual = { x: 0, y: 0 };
  let rolagem = 0;

  const desenhar = () => renderer.render(cena, camera);

  function medir() {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // A composição tem ~3,7 de largura por ~3,2 de altura: cabe pelo lado menor.
    const alturaVista = 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.position.z;
    tudo.userData.escala = Math.min((alturaVista * camera.aspect) / 3.8, alturaVista / 3.1);
    tudo.scale.setScalar(tudo.userData.escala);
    desenhar();
  }

  function posar(t) {
    const { boneco, fone, cartao, mastro } = pecas;
    const a = suave(t / 1.1);
    const b = suave((t - 0.25) / 1.1);
    const c = suave((t - 0.5) / 1.1);
    boneco.rotation.y = 0.16 - (1 - a) * Math.PI * 0.9 + Math.sin(t * 0.6) * 0.05;
    boneco.position.set(-0.46, 0.17 + Math.sin(t * 0.9) * 0.025, -0.1);
    boneco.scale.setScalar(0.7 + 0.3 * a);
    fone.position.set(1.14, -0.36 - (1 - b) * 2.2 + Math.sin(t * 0.8 + 1) * 0.04, 0.55);
    fone.rotation.set(-0.06, -0.36 + (1 - b) * 0.9, -0.07);
    cartao.scale.setScalar(0.86);
    cartao.position.set(-1.0 - (1 - c) * 1.6, -1.06 + Math.sin(t * 0.7 + 2) * 0.035, 0.75);
    cartao.rotation.set(-0.16, 0.34 + (1 - c) * 1.6, 0.1);
    mastro.grupo.position.set(1.32, 0.95 + (1 - b) * 1.4, -0.75);
    mastro.grupo.rotation.z = -0.16;
    mastro.listras.offset.y = -t * 0.12;
  }

  function passo(agora) {
    if (!rodando) return;
    quadro = requestAnimationFrame(passo);
    const t = (agora - inicio) / 1000;
    atual.x += (alvo.x - atual.x) * 0.06;
    atual.y += (alvo.y - atual.y) * 0.06;
    tudo.rotation.y = atual.x * 0.2 + rolagem * 0.5;
    tudo.rotation.x = atual.y * 0.09;
    posar(t);
    desenhar();
  }

  function ligar() {
    if (rodando || parado || encerrado || !pecas || !visivel || document.hidden) return;
    rodando = true;
    quadro = requestAnimationFrame(passo);
  }
  function desligar() {
    rodando = false;
    cancelAnimationFrame(quadro);
  }

  const aoMover = (e) => {
    const r = canvas.getBoundingClientRect();
    alvo.x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 1.4));
    alvo.y = Math.max(-1, Math.min(1, ((e.clientY - r.top) / r.height - 0.5) * 1.4));
  };
  const aoRolar = () => {
    const r = canvas.getBoundingClientRect();
    rolagem = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height)));
  };
  const aoEsconder = () => (document.hidden ? desligar() : ligar());

  const ro = new ResizeObserver(medir);
  const io = new IntersectionObserver(([e]) => {
    visivel = e.isIntersecting;
    if (visivel) ligar();
    else desligar();
  });

  Promise.all([imagem(opcoes.mascote), imagem(opcoes.tela), document.fonts.load(`80px ${opcoes.letra}`).catch(() => null)])
    .then(([tMascote, tTela]) => {
      if (encerrado) return;
      pecas = {
        boneco: mascote(tMascote),
        fone: celular(tTela),
        cartao: carteira(texturaCarteira(opcoes.letra)),
        mastro: poste(),
      };
      tudo.add(pecas.mastro.grupo, pecas.boneco, pecas.fone, pecas.cartao);
      posar(parado ? 9 : 0);
      ro.observe(canvas);
      medir();
      inicio = performance.now();
      if (!parado) {
        window.addEventListener("pointermove", aoMover, { passive: true });
        window.addEventListener("scroll", aoRolar, { passive: true });
        document.addEventListener("visibilitychange", aoEsconder);
        io.observe(canvas);
        ligar();
      }
      opcoes.aoPronto?.();
    })
    .catch(() => {
      // Sem imagem não há cena: a versão em CSS continua na tela.
    });

  return () => {
    encerrado = true;
    desligar();
    ro.disconnect();
    io.disconnect();
    window.removeEventListener("pointermove", aoMover);
    window.removeEventListener("scroll", aoRolar);
    document.removeEventListener("visibilitychange", aoEsconder);
    cena.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat()) {
        m?.map?.dispose();
        m?.dispose();
      }
    });
    renderer.dispose();
  };
}
