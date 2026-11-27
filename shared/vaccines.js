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
