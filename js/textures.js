// טקסטורות של כוכבי הלכת.
// - כוכבי הלכת והירח שלנו: מפות אמיתיות (Solar System Scope). פלוטו והירחים: צילומים של חלליות (USGS ופרויקט Celestia). הפרטים ב־README.
// - השמש: פני השטח מתוך מודל תלת־ממדי חופשי (CC BY, ראו README), ומקרוב – המפה של Solar System Scope.
// בכל מקרה קודם מוצגת גרסה קטנה ומחושבת שנטענת מיד, ואז היא מוחלפת. אם תמונה לא נטענת – Web Worker
// מייצר במקומה גרסה מחושבת מפורטת.

import * as THREE from 'three';
import { generate, ringProfile, SIZES } from './texgen.js';

function canvasFrom(rgba, w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  canvas.getContext('2d').putImageData(new ImageData(rgba, w, h), 0, 0);
  return canvas;
}

// גרסה מהירה (256×128) שמוצגת מיד בטעינה
export function planetTexture(id) {
  const { rgba } = generate(id, 256, 128);
  const tex = new THREE.CanvasTexture(canvasFrom(rgba, 256, 128));
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function dataTexture(data, w, h, srgb) {
  const tex = new THREE.DataTexture(data, w, h);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

// מייצר את הטקסטורות המפורטות ברקע, אחת אחרי השנייה, וקורא ל־onReady(id, map, bump) לכל אחת
export function loadDetailed(ids, onReady) {
  const queue = ids.filter((id) => SIZES[id]);
  let worker = null;
  try {
    // ה־Worker לא רואה את מפת הייבוא של הדף, ולכן מעבירים לו את מספר הגרסה בעצמנו
    worker = new Worker(new URL(`./texture-worker.js${new URL(import.meta.url).search}`, import.meta.url), { type: 'module' });
  } catch {
    return; // דפדפן ישן: נשארים עם הגרסה הקטנה
  }
  const next = () => worker.postMessage({ id: queue.shift() });
  worker.onmessage = (e) => {
    const { id, w, h, rgba, bump } = e.data;
    onReady(id, dataTexture(rgba, w, h, true), bump && dataTexture(bump, w, h, false));
    if (queue.length) next();
    else worker.terminate();
  };
  worker.onerror = () => worker.terminate();
  if (queue.length) next();
}

const loader = new THREE.TextureLoader();

// מפות אמיתיות: map = צבע, bump = מפת גובה (הרים ומכתשים)
// כוכבי הלכת: מפות של Solar System Scope (CC BY 4.0, מבוססות על צילומי נאס"א), ב־2048×1024 לכולם. פלוטו: צילומי ניו הורייזנס (USGS).
// לנוגה – שכבת העננים העליונה, כמו שהוא נראה באמת
const PHOTOS = {
  sun: { map: 'sun_1024.jpg' },
  mercury: { map: 'planets/mercury-2k.jpg', bump: 'mercury_bump_1024.jpg' },
  venus: { map: 'planets/venus-2k.jpg' },
  mars: { map: 'planets/mars-2k.jpg', bump: 'mars_bump_1024.jpg' },
  jupiter: { map: 'planets/jupiter-2k.jpg' },
  saturn: { map: 'planets/saturn-2k.jpg' },
  uranus: { map: 'planets/uranus-2k.jpg' },
  neptune: { map: 'planets/neptune-2k.jpg' },
  pluto: { map: 'planets/pluto-2k.jpg' },
};
const planetFile = (name) => `textures/planets/${name}.jpg`;
// המפות המפורטות שנטענות כשמתקרבים לכוכב לכת: near – בכל מכשיר, desktop – רק במחשב, max – רק כשהכדור גדול מאוד על המסך.
// clouds ו־moon: שכבת העננים והירח של כדור הארץ. לאורנוס ולנפטון אין מפה אמיתית מפורטת יותר
export const HI_RES = {
  sun: { near: { map: 'textures/sun-4k.jpg' } },
  mercury: { near: { map: planetFile('mercury-4k') }, desktop: { normalMap: planetFile('mercury-relief-4k') }, max: { map: planetFile('mercury-8k') } },
  venus: { near: { map: planetFile('venus-4k') } },
  earth: {
    near: { map: planetFile('earth-4k'), emissiveMap: planetFile('earth-night-4k') },
    desktop: { normalMap: planetFile('earth-relief-4k'), specularMap: planetFile('earth-specular-4k') },
    max: { map: planetFile('earth-8k'), emissiveMap: planetFile('earth-night-8k') },
  },
  clouds: { desktop: { alphaMap: planetFile('earth-clouds-4k') } },
  moon: { near: { map: planetFile('moon-4k') }, desktop: { normalMap: planetFile('moon-relief-2k') } },
  mars: { near: { map: planetFile('mars-4k') }, desktop: { normalMap: planetFile('mars-relief-4k') }, max: { map: planetFile('mars-8k') } },
  jupiter: { near: { map: planetFile('jupiter-4k') } },
  saturn: { near: { map: planetFile('saturn-4k') } },
  pluto: { near: { map: planetFile('pluto-4k') } },
};
export const moonMap = (id) => `textures/moons/${id}.jpg`;
export { loadTexture };
export const PHOTO_IDS = Object.keys(PHOTOS);

function loadTexture(path, srgb) {
  return new Promise((resolve, reject) => {
    loader.load(path, (tex) => {
      if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 8;
      tex.wrapS = THREE.RepeatWrapping; // מפה של כדור: הקצה הימני ממשיך את השמאלי (חשוב לפסים שזורמים)
      // הפענוח נעשה ברקע, כדי שתמונה גדולה לא תעצור את התנועה
      tex.image.decode().catch(() => {}).then(() => resolve(tex));
    }, undefined, reject);
  });
}

// טוען את המפות האמיתיות. onReady(id, map, bump) כשהן מוכנות, onFail(id) אם משהו לא נטען
export function loadPhotos(onReady, onFail) {
  for (const [id, p] of Object.entries(PHOTOS)) {
    Promise.all([loadTexture(`textures/${p.map}`, true), p.bump ? loadTexture(`textures/${p.bump}`, false) : null])
      .then(([map, bump]) => onReady(id, map, bump))
      .catch(() => onFail(id));
  }
}

// הטבעות של שבתאי: צבעים מצילום, שקיפות לפי הצפיפות של כל טבעת
export function ringPhoto(onReady) {
  loadTexture('textures/saturn-ring-4k.png', true).then((tex) => {
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.anisotropy = 1; // המפה היא שורה אחת, והסינון הרגיל מחליק אותה בדיוק נכון (anisotropy משאיר קווים מנוקדים)
    onReady(tex);
  }).catch(() => {});
}

// השמיים: תמונה אמיתית של שביל החלב (cube map)
export function skyTexture() {
  const tex = new THREE.CubeTextureLoader()
    .setPath('textures/sky/')
    .load(['px.jpg', 'nx.jpg', 'py.jpg', 'ny.jpg', 'pz.jpg', 'nz.jpg']);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function imageTexture(path, srgb = true) {
  const tex = loader.load(path);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function ringTexture() {
  const tex = dataTexture(ringProfile(1024), 1024, 1, true);
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearFilter;
  return tex;
}

export function glowTexture(inner = 'rgba(255,220,120,1)', outer = 'rgba(255,140,0,0)') {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, inner);
  g.addColorStop(0.25, 'rgba(255,190,80,0.55)');
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
