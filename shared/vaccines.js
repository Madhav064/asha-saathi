// Vaccines with several doses are stored as "penta1", "penta2"... A spoken
// "penta" becomes the next dose this child has not had yet.
const DOSES = { opv: [0, 1, 2, 3, 'b'], penta: [1, 2, 3], rota: [1, 2, 3], pcv: [1, 2, 'b'], ipv: [1, 2],
  mr: [1, 2], je: [1, 2], dpt: ['b1', 'b2'], hepb: [0], td: [1, 2, 'b'] };
export function nextDose(vaccine, given) {
  const doses = DOSES[vaccine];
  if (!doses) return vaccine;
  const next = doses.find((d) => !given.includes(`${vaccine}${d}`));
  return `${vaccine}${next ?? doses[doses.length - 1]}`;
}

// National immunisation schedule (simplified): age in days when each dose is due.
export const SCHEDULE = [
  { day: 0, ids: ['bcg', 'opv0', 'hepb0'] },
  { day: 42, ids: ['opv1', 'penta1', 'rota1', 'ipv1', 'pcv1'] },
  { day: 70, ids: ['opv2', 'penta2', 'rota2'] },
  { day: 98, ids: ['opv3', 'penta3', 'rota3', 'ipv2', 'pcv2'] },
  { day: 270, ids: ['mr1', 'pcvb', 'je1'] },
  { day: 480, ids: ['mr2', 'dptb1', 'opvb', 'je2'] },
];

const DAY = 24 * 60 * 60 * 1000;

/**
 * Vaccines a child should get now or within `withinDays`.
 * @returns {{ id, dueDay, overdueDays }[]} sorted oldest-due first
 */
export function dueVaccines(child, { withinDays = 7, now = Date.now() } = {}) {
  if (!child?.dob) return [];
  const ageDays = Math.floor((now - new Date(child.dob).getTime()) / DAY);
  const given = new Set(child.vaccines_given || []);
  const out = [];
  for (const { day, ids } of SCHEDULE) {
    if (day > ageDays + withinDays) break;
    for (const id of ids) if (!given.has(id)) out.push({ id, dueDay: day, overdueDays: ageDays - day });
  }
  return out;
}

/** "penta2" -> { base: 'penta', dose: '2' }, "pcvb" -> { base: 'pcv', dose: 'b' } */
export function splitDose(id) {
  const m = /^([a-z]+?)(\d+|b\d?)$/.exec(id);
  if (!m || !DOSES[m[1]]) return { base: id, dose: null };
  return { base: m[1], dose: m[2] };
}
