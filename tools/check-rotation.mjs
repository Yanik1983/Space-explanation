// בדיקה: הסיבוב של כוכבי הלכת והמקום של הירחים מול חישובים שלא תלויים בקוד. להריץ: node tools/check-rotation.mjs
import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';

const three = new URL('../vendor/three/three.module.min.js', import.meta.url).href;
registerHooks({ resolve: (name, ctx, next) => (name === 'three' ? { url: three, shortCircuit: true } : next(name, ctx)) });
const { rotationOf, heliocentric } = await import('../js/orbits.js');
const THREE = await import('three');

const DEG = Math.PI / 180, UP = new THREE.Vector3(0, 1, 0);
const days = (iso) => (Date.parse(iso) - Date.UTC(2000, 0, 1, 12)) / 86400000;
const gap = (a, b) => Math.abs(((a - b + 540) % 360 + 360) % 360 - 180);
// קו האורך (מזרח) על הגוף שנמצא בכיוון מסוים, כמו שהכדור מצויר באתר: אורך 0 הוא ציר x של הכדור
const longitudeAt = (id, d, dir) => {
  const t = rotationOf(id), v = dir.clone().applyQuaternion(t.quat.clone().invert()).applyAxisAngle(UP, -t.angle(d));
  return Math.atan2(-v.z, v.x) / DEG;
};
const toSun = (id, d) => heliocentric(id, d, new THREE.Vector3()).negate().normalize();

// כדור הארץ: ב־12:00 בגריניץ' השמש מעל קו האורך 0, עד כדי "משוואת הזמן" (דקות ידועות לכל תאריך, 4 דקות = מעלה)
for (const [iso, eot] of [['2026-03-20T12:00Z', -7.5], ['2026-06-21T12:00Z', -1.8], ['2026-11-03T12:00Z', 16.4], ['2026-12-22T18:00Z', 1.6]]) {
  const d = days(iso), want = -(new Date(iso).getUTCHours() - 12) * 15 - eot / 4;
  const got = longitudeAt('earth', d, toSun('earth', d));
  assert.ok(gap(got, want) < 0.6, `earth ${iso}: ${got} != ${want}`);
}
// הירחים של צדק: קווי האורך הממוצעים מהספר של Meeus (Astronomical Algorithms, פרק 44), נמדדים לאורך המסלול מנקודת השוויון.
// הנוסחה כאן היא בלי התיקונים הקטנים (סטייה מוכרת של 1–3 מעלות), ולכן מרשים 4
for (const [id, l0, rate] of [['io', 106.07719, 203.48895579], ['europa', 175.73161, 101.374724735], ['ganymede', 120.55883, 50.317609207], ['callisto', 84.44459, 21.571071177]]) {
  const d = days('2026-12-22T00:00Z'), t = d + 2451545 - 2443000.5, turn = rotationOf(id);
  const v = new THREE.Vector3(1, 0, 0).applyAxisAngle(UP, turn.angle(d) + Math.PI).applyQuaternion(turn.quat);
  const lon = Math.atan2(-v.z, v.x) / DEG;
  assert.ok(gap(lon, l0 + rate * t) < 4, `${id}: ${lon} != ${(l0 + rate * t) % 360}`);
}
// פלוטו וכארון נעולים זה מול זה: כארון תמיד מעל קו האורך 0 של פלוטו, כלומר מעל קצה המפה (הלב, במרכז המפה, בצד השני)
for (const d of [0, 9850.3]) {
  const moon = rotationOf('charon'), dir = new THREE.Vector3(1, 0, 0).applyAxisAngle(UP, moon.angle(d) + Math.PI).applyQuaternion(moon.quat);
  assert.ok(gap(longitudeAt('pluto', d, dir), 180) < 0.01);
}
console.log('rotation and moons: ok');
