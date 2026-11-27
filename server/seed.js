// Demo data: one ASHA and the 10 households she looks after.
// Names and numbers are made up. Dates are computed relative to "today" so
// pregnancy months and vaccine due dates always look current in a demo.

const DAY = 24 * 60 * 60 * 1000;
const iso = (d) => d.toISOString().slice(0, 10);
const daysAgo = (n) => iso(new Date(Date.now() - n * DAY));

export const DEMO_ASHA = {
  id: 1,
  name: 'Kamla Devi',
  name_hi: 'कमला देवी',
  village: 'Rampur',
  village_hi: 'रामपुर',
  block: 'Mishrikh',
  district: 'Sitapur',
  state: 'Uttar Pradesh',
};

// lmp = last menstrual period; pregnancy month is derived from it.
export function seedBeneficiaries() {
  return [
    // --- pregnant women ---
    {
      name: 'Meena Devi', name_hi: 'मीना देवी', type: 'pregnant',
      relation: 'husband', relation_name: 'Ramu', relation_name_hi: 'रामू', age: 24,
      lmp: daysAgo(186), last_bp: '128/84', phone: null,
      notes: 'Second pregnancy', notes_hi: 'दूसरी गर्भावस्था',
    },
    {
      name: 'Meena Kumari', name_hi: 'मीना कुमारी', type: 'pregnant',
      relation: 'husband', relation_name: 'Dinesh', relation_name_hi: 'दिनेश', age: 21,
      lmp: daysAgo(95), last_bp: '110/70', notes: 'First pregnancy', notes_hi: 'पहली गर्भावस्था',
    },
    {
      name: 'Sunita Yadav', name_hi: 'सुनीता यादव', type: 'pregnant',
      relation: 'husband', relation_name: 'Rakesh', relation_name_hi: 'राकेश', age: 27,
      lmp: daysAgo(240), last_bp: '118/76', notes: 'Hb was 9.2 last month', notes_hi: 'पिछले महीने एचबी 9.2 था',
    },
    {
      name: 'Pooja Kumari', name_hi: 'पूजा कुमारी', type: 'pregnant',
      relation: 'husband', relation_name: 'Sanjay', relation_name_hi: 'संजय', age: 19,
      lmp: daysAgo(60), last_bp: null, notes: 'Registered last week', notes_hi: 'पिछले हफ़्ते पंजीकरण हुआ',
    },
    // --- children under 2 ---
    {
      name: 'Golu', name_hi: 'गोलू', type: 'child', sex: 'M',
      relation: 'mother', relation_name: 'Rekha Devi', relation_name_hi: 'रेखा देवी',
      dob: daysAgo(44), vaccines_given: ['bcg', 'opv0', 'hepb0'],
    },
    {
      name: 'Pari', name_hi: 'परी', type: 'child', sex: 'F',
      relation: 'mother', relation_name: 'Anita', relation_name_hi: 'अनीता',
      dob: daysAgo(100), vaccines_given: ['bcg', 'opv0', 'hepb0', 'opv1', 'penta1', 'rota1', 'ipv1', 'pcv1', 'opv2', 'penta2', 'rota2'],
    },
    {
      name: 'Aarav', name_hi: 'आरव', type: 'child', sex: 'M',
      relation: 'mother', relation_name: 'Kiran', relation_name_hi: 'किरन',
      dob: daysAgo(265), vaccines_given: ['bcg', 'opv0', 'hepb0', 'opv1', 'penta1', 'rota1', 'ipv1', 'pcv1', 'opv2', 'penta2', 'rota2', 'opv3', 'penta3', 'rota3', 'ipv2', 'pcv2'],
    },
    {
      name: 'Khushi', name_hi: 'ख़ुशी', type: 'child', sex: 'F',
      relation: 'mother', relation_name: 'Savitri', relation_name_hi: 'सावित्री',
      dob: daysAgo(520), vaccines_given: ['bcg', 'opv0', 'hepb0', 'opv1', 'penta1', 'rota1', 'ipv1', 'pcv1', 'opv2', 'penta2', 'rota2', 'opv3', 'penta3', 'rota3', 'ipv2', 'pcv2', 'mr1', 'pcvb', 'je1'],
    },
    // --- others ---
    {
      name: 'Shanti Devi', name_hi: 'शांति देवी', type: 'other',
      relation: 'husband', relation_name: 'Late Mohan', relation_name_hi: 'स्व. मोहन', age: 62,
      notes: 'Diabetes, on medicine', notes_hi: 'शुगर (डायबिटीज़), दवा चल रही है',
    },
    {
      name: 'Ramesh Pal', name_hi: 'रमेश पाल', type: 'other',
      relation: 'father', relation_name: 'Hari Pal', relation_name_hi: 'हरि पाल', age: 38,
      notes: 'TB treatment, month 3 of 6', notes_hi: 'टीबी का इलाज, 6 में से तीसरा महीना',
    },
  ];
}

export function pregnancyMonthFromLmp(lmp) {
  if (!lmp) return null;
  const days = (Date.now() - new Date(lmp).getTime()) / DAY;
  return Math.min(10, Math.max(1, Math.floor(days / 30.4) + 1));
}

export function ageInMonths(dob) {
  if (!dob) return null;
  return Math.max(0, Math.floor((Date.now() - new Date(dob).getTime()) / (30.4 * DAY)));
}
