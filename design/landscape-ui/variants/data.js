/* Malines — shared data for the four UI concept prototypes */
(() => {
  'use strict';

  const SOLDIER_SEED = [
    { id: 'khalid',  name: 'Khalid Al-Otaibi',   tag: 'NAJD', level: 32, role: 'Command',  xp: 21500, xpMax: 25500, kills: 106, deaths: 127, kdr: 1.75, spm: 425, wins: 7,  matches: 15, muted: false },
    { id: 'turki',   name: 'Turki Al-Shammari',  tag: 'NAJD', level: 55, role: 'Command',  xp: 38500, xpMax: 42000, kills: 231, deaths: 158, kdr: 2.41, spm: 510, wins: 19, matches: 34, muted: false },
    { id: 'saeed',   name: 'Saeed Al-Harbi',     tag: 'HEJZ', level: 51, role: 'Infantry', xp: 34800, xpMax: 38500, kills: 204, deaths: 149, kdr: 2.02, spm: 488, wins: 16, matches: 30, muted: false },
    { id: 'bandar',  name: 'Bandar Al-Qahtani',  tag: 'NAJD', level: 42, role: 'Signals',  xp: 26700, xpMax: 31000, kills: 158, deaths: 132, kdr: 1.86, spm: 441, wins: 11, matches: 23, muted: true },
    { id: 'nawaf',   name: 'Nawaf Al-Subaie',    tag: 'EAST', level: 41, role: 'Artillery', xp: 25900, xpMax: 30000, kills: 147, deaths: 121, kdr: 1.78, spm: 432, wins: 10, matches: 21, muted: false },
    { id: 'mansour', name: 'Mansour Al-Dossari', tag: 'RIYD', level: 36, role: 'Armour',   xp: 23100, xpMax: 27000, kills: 128, deaths: 118, kdr: 1.55, spm: 405, wins: 8,  matches: 18, muted: false },
    { id: 'waleed',  name: 'Waleed Al-Yami',     tag: 'ASIR', level: 29, role: 'Engineer', xp: 18400, xpMax: 22500, kills: 96,  deaths: 104, kdr: 1.24, spm: 378, wins: 6,  matches: 14, muted: false },
    { id: 'hassan',  name: 'Hassan Al-Ghamdi',   tag: 'HEJZ', level: 28, role: 'Infantry', xp: 17900, xpMax: 21500, kills: 91,  deaths: 101, kdr: 1.18, spm: 369, wins: 6,  matches: 13, muted: false },
    { id: 'ayman',   name: 'Ayman Al-Zahrani',   tag: 'ASIR', level: 17, role: 'Recon',    xp: 11200, xpMax: 14500, kills: 54,  deaths: 73,  kdr: 1.05, spm: 322, wins: 4,  matches: 9,  muted: false },
    { id: 'bader',   name: 'Bader Al-Mutairi',   tag: 'EAST', level: 15, role: 'Recon',    xp: 9800,  xpMax: 13000, kills: 47,  deaths: 69,  kdr: 0.94, spm: 305, wins: 3,  matches: 8,  muted: false },
    { id: 'sultan',  name: 'Sultan Al-Rashidi',  tag: 'QASM', level: 9,  role: 'Sniper',   xp: 5400,  xpMax: 8000,  kills: 31,  deaths: 52,  spm: 268, wins: 2,  matches: 6,  muted: false },
    { id: 'ziyad',   name: 'Ziyad Al-Anazi',     tag: 'RIYD', level: 3,  role: 'Recruit',  xp: 1400,  xpMax: 3200,  kills: 12,  deaths: 34,  spm: 210, wins: 1,  matches: 4,  muted: false },
  ];

  const SECTOR = { NAJD: 'Najd', HEJZ: 'Hejaz', RIYD: 'Riyadh', EAST: 'Eastern', ASIR: 'Asir', QASM: 'Qassim' };
  const rankFor = (level) => {
    if (level >= 50) return { rank: 'Command Sergeant Major', chev: 5 };
    if (level >= 40) return { rank: 'First Sergeant', chev: 4 };
    if (level >= 30) return { rank: 'Master Sergeant', chev: 3 };
    if (level >= 20) return { rank: 'Sergeant First Class', chev: 2 };
    if (level >= 10) return { rank: 'Staff Sergeant', chev: 2 };
    return { rank: 'Sergeant', chev: 1 };
  };

  const soldiers = SOLDIER_SEED.map((s) => {
    const r = rankFor(s.level);
    return { ...s, rank: r.rank, chev: r.chev, division: SECTOR[s.tag] || s.tag };
  });

  const mapCities = [
    { id: 'riyadh',  name: 'Riyadh',  region: 'Najd',     x: 54, y: 47, capital: true,  pop: 955000, popShort: '955K', loyalty: 88, garrison: 1700, approval: 71, unrest: 20, governor: 'King Saud', note: 'Capital of the Kingdom' },
    { id: 'jeddah',  name: 'Jeddah',  region: 'Hejaz',    x: 31, y: 60, capital: false, pop: 160000, popShort: '160K', loyalty: 74, garrison: 900,  approval: 66, unrest: 24, governor: 'Gov. Al-Faisal', note: 'Gateway of the Red Sea' },
    { id: 'medina',  name: 'Medina',  region: 'Hejaz',    x: 38, y: 46, capital: false, pop: 130000, popShort: '130K', loyalty: 69, garrison: 700,  approval: 70, unrest: 18, governor: 'Gov. Al-Ansari', note: 'Holy city of the Hejaz' },
    { id: 'dammam',  name: 'Dammam',  region: 'Eastern',  x: 72, y: 44, capital: false, pop: 120000, popShort: '120K', loyalty: 72, garrison: 800,  approval: 68, unrest: 22, governor: 'Gov. Al-Jiluwi', note: 'Oil port on the Gulf' },
    { id: 'buraydah', name: 'Buraydah', region: 'Qassim', x: 49, y: 34, capital: false, pop: 85000,  popShort: '85K',  loyalty: 76, garrison: 400,  approval: 73, unrest: 16, governor: 'Gov. Al-Bassam', note: 'Heart of the Qassim' },
    { id: 'tabuk',   name: 'Tabuk',   region: 'Tabuk',    x: 28, y: 22, capital: false, pop: 62000,  popShort: '62K',  loyalty: 80, garrison: 500,  approval: 76, unrest: 12, governor: 'Gov. Al-Qahtani', note: 'Northern garrison' },
    { id: 'hail',    name: 'Hail',    region: 'Hail',     x: 40, y: 24, capital: false, pop: 55000,  popShort: '55K',  loyalty: 72, garrison: 350,  approval: 71, unrest: 19, governor: 'Gov. Al-Rashid', note: 'Desert crossroads' },
    { id: 'abha',    name: 'Abha',    region: 'Asir',     x: 40, y: 77, capital: false, pop: 70000,  popShort: '70K',  loyalty: 66, garrison: 500,  approval: 62, unrest: 27, governor: 'Gov. Al-Madi', note: 'Highlands of Asir' },
    { id: 'najran',  name: 'Najran',  region: 'Najran',   x: 52, y: 82, capital: false, pop: 40000,  popShort: '40K',  loyalty: 48, garrison: 300,  approval: 54, unrest: 47, governor: 'Gov. Al-Yami', note: 'Southern frontier' },
  ];

  const mapForeign = [
    { name: 'Cairo', x: 10, y: 40 }, { name: 'Amman', x: 16, y: 30 }, { name: 'Baghdad', x: 80, y: 30 },
    { name: 'Kuwait City', x: 76, y: 34 }, { name: 'Doha', x: 80, y: 54 }, { name: 'Sanaa', x: 52, y: 92 },
    { name: 'Mediterranean Sea', x: 24, y: 12 }, { name: 'Red Sea', x: 26, y: 66, sea: true }, { name: 'Arabian Gulf', x: 84, y: 44, sea: true },
  ];

  const decisions = [
    { id: 'rail',    title: 'Expand Riyadh–Dammam Railway', cat: 'Economic',       cost: 4.2, effect: 'Trade +6% · Approval +2', funded: false },
    { id: 'port',    title: 'Dredge Dammam Port Channel',   cat: 'Infrastructure', cost: 2.6, effect: 'Revenue +0.8M · Unrest −2', funded: false },
    { id: 'brigade', title: 'Raise the Third Infantry Brigade', cat: 'Military',   cost: 2.2, effect: '12,000 men · Readiness +4', funded: false },
  ];

  const companies = [
    { id: 'aramco',  name: 'Saudi Aramco',              sector: 'Energy',   est: 1933, revenue: 12.4, note: 'Oil & power', tag: 'State-owned' },
    { id: 'saudia',  name: 'Saudi Arabian Airlines',    sector: 'Transport', est: 1945, revenue: 3.1,  note: 'Air & rail',  tag: 'State-owned' },
    { id: 'cement',  name: 'Saudi Cement Company',      sector: 'Industry', est: 1955, revenue: 1.8,  note: 'Construction', tag: 'State-owned' },
  ];

  const sectors = [
    { id: 'energy',   name: 'Energy',         blurb: 'Oil & power' },
    { id: 'industry', name: 'Industry',       blurb: 'Factories & goods' },
    { id: 'agri',     name: 'Agriculture',    blurb: 'Farms & water' },
    { id: 'infra',    name: 'Infrastructure', blurb: 'Roads & rail' },
    { id: 'trade',    name: 'Trade',          blurb: 'Ports & merchants' },
    { id: 'finance',  name: 'Finance',        blurb: 'Banks & credit' },
  ];

  const scales = [
    { id: 'small',  name: 'Small',  cost: 3.0, output: 0.6, jobs: '+1.2K', unrest: -1 },
    { id: 'medium', name: 'Medium', cost: 6.0, output: 1.2, jobs: '+2.4K', unrest: -2 },
    { id: 'large',  name: 'Large',  cost: 9.0, output: 2.0, jobs: '+4.0K', unrest: -3 },
  ];

  const chats = [
    { id: 'world', name: 'World Council', initials: 'WC', role: '4 online', online: true, group: true, time: '21:40',
      preview: 'King Faisal II: The oil corridor must stay open.',
      messages: [
        { from: 'them', who: 'King Faisal II', initials: 'FII', time: '21:18', text: 'The council is called to order. The oil corridor must stay open.' },
        { from: 'them', who: 'Gamal Nasser', initials: 'GN', time: '21:26', text: 'Egypt supports a shared transit framework, provided the canal dues are fair.' },
        { from: 'them', who: 'Mohammad Reza', initials: 'MR', time: '21:31', text: "Kuwait's neutrality is useful to both of us." },
        { from: 'them', who: 'King Faisal II', initials: 'FII', time: '21:40', text: 'The oil corridor must stay open.' },
      ] },
    { id: 'nasser', name: 'Gamal Nasser', initials: 'GN', role: 'Egypt · Player · Online', online: true, time: '21:39',
      preview: 'Agreed in principle. Send the terms to Riyadh.',
      messages: [
        { from: 'them', who: 'Gamal Nasser', initials: 'GN', time: '21:34', text: 'The canal is open to Saudi shipping, as agreed.' },
        { from: 'me', who: 'You', initials: 'SA', time: '21:35', text: 'Good. We will keep the Suez route clear of Korolt patrols.' },
        { from: 'them', who: 'Gamal Nasser', initials: 'GN', time: '21:37', text: 'About the railway to Aqaba — Egypt can contribute 1.2M if the tariff is shared.' },
        { from: 'them', who: 'Gamal Nasser', initials: 'GN', time: '21:39', text: 'Agreed in principle. Send the terms to Riyadh.' },
      ] },
    { id: 'reza', name: 'Mohammad Reza', initials: 'MR', role: 'Iran · Player · Online', online: true, time: '21:22',
      preview: "Kuwait's neutrality is useful to both of us.",
      messages: [
        { from: 'them', who: 'Mohammad Reza', initials: 'MR', time: '21:20', text: 'The Gulf must remain open to trade.' },
        { from: 'me', who: 'You', initials: 'SA', time: '21:21', text: 'Agreed. Riyadh will not disturb the shipping lanes.' },
        { from: 'them', who: 'Mohammad Reza', initials: 'MR', time: '21:22', text: "Kuwait's neutrality is useful to both of us." },
      ] },
    { id: 'faisal', name: 'Faisal II', initials: 'FII', role: 'Iraq · Player · Online', online: true, time: '20:58',
      preview: 'Let us discuss the pipeline before the council meets.',
      messages: [
        { from: 'them', who: 'Faisal II', initials: 'FII', time: '20:55', text: 'Baghdad is ready to talk about the northern pipeline.' },
        { from: 'them', who: 'Faisal II', initials: 'FII', time: '20:58', text: 'Let us discuss the pipeline before the council meets.' },
      ] },
  ];

  const districts = [
    { id: 'olaya',    name: 'Al-Olaya',    kind: 'Business',      sub: 'North-East', pop: 48200, approval: 78, unrest: 16, baseCost: 1.2, budget: 'standard', x: 68, y: 31, w: 30, h: 26, tone: 'emerald' },
    { id: 'sinaiyah', name: 'Al-Sinaiyah', kind: 'Industrial',    sub: 'South',      pop: 36400, approval: 66, unrest: 28, baseCost: 0.9, budget: 'low',      x: 66, y: 72, w: 28, h: 24, tone: 'rust' },
    { id: 'batha',    name: 'Al-Batha',    kind: 'Souq & Trade',  sub: 'Centre',     pop: 52900, approval: 73, unrest: 18, baseCost: 1.0, budget: 'standard', x: 39, y: 50, w: 24, h: 26, tone: 'sand' },
    { id: 'malaz',    name: 'Al-Malaz',    kind: 'Residential',   sub: 'East',       pop: 41200, approval: 74, unrest: 15, baseCost: 1.1, budget: 'standard', x: 86, y: 55, w: 20, h: 26, tone: 'sage' },
    { id: 'hukm',     name: 'Al-Hukm',     kind: 'Government',    sub: 'West',       pop: 35680, approval: 69, unrest: 22, baseCost: 1.4, budget: 'high',     x: 16, y: 48, w: 20, h: 30, tone: 'forest' },
  ];

  const citizens = [
    { name: 'Fahad Al-Qahtani', job: 'Civil Engineer', district: 'Al-Olaya',   quote: 'The new road will cut my commute in half.', trust: 78, needs: 64, nearby: 6 },
    { name: 'Noura Al-Sudairi', job: 'Schoolteacher',  district: 'Al-Batha',   quote: 'Clean water first, then the new market.', trust: 71, needs: 82, nearby: 4 },
    { name: 'Saad Al-Dossary',  job: 'Machinist',      district: 'Al-Sinaiyah', quote: 'A steady wage keeps the workshop open.', trust: 64, needs: 76, nearby: 5 },
  ];

  const divisions = [
    { id: 'royal', name: '1st Royal Guard',     sector: 'Riyadh Sector',  troops: 8400, readiness: 88 },
    { id: 'najd',  name: '2nd Najd Brigade',    sector: 'Najd Sector',    troops: 7200, readiness: 70 },
    { id: 'hejaz', name: '3rd Hejaz Corps',     sector: 'Hejaz Sector',   troops: 5600, readiness: 60 },
    { id: 'east',  name: '4th Eastern Command', sector: 'Eastern Sector', troops: 3400, readiness: 50 },
  ];

  const provinces = [
    { id: 'riyadh',  name: 'Riyadh',           short: 'Riyadh',  gov: 'Fahad Al-Sudairi',      x: 54, y: 52, loyalty: 84, unrest: 10, garrison: 2400 },
    { id: 'qassim',  name: 'Qassim',           short: 'Qassim',  gov: 'Abdulrahman Al-Bassam', x: 43, y: 42, loyalty: 74, unrest: 18, garrison: 1100 },
    { id: 'eastern', name: 'Eastern Province', short: 'Eastern', gov: 'Saud Al-Jiluwi',        x: 68, y: 49, loyalty: 68, unrest: 24, garrison: 1600 },
    { id: 'hejaz',   name: 'Hejaz',            short: 'Hejaz',   gov: 'Abdullah Al-Faisal',    x: 29, y: 57, loyalty: 60, unrest: 33, garrison: 1400 },
    { id: 'asir',    name: 'Asir',             short: 'Asir',    gov: 'Turki Al-Madi',         x: 37, y: 70, loyalty: 64, unrest: 26, garrison: 900 },
    { id: 'tabuk',   name: 'Tabuk',            short: 'Tabuk',   gov: 'Khalid Al-Qahtani',     x: 24, y: 29, loyalty: 78, unrest: 14, garrison: 500 },
    { id: 'hail',    name: 'Hail',             short: 'Hail',    gov: 'Mishal Al-Rashid',      x: 35, y: 29, loyalty: 70, unrest: 20, garrison: 500 },
    { id: 'najran',  name: 'Najran',           short: 'Najran',  gov: 'Sultan Al-Yami',        x: 47, y: 78, loyalty: 38, unrest: 47, garrison: 300 },
  ];

  const factions = [
    { id: 'court',     name: 'Royal Court',     leader: 'Prince Faisal',   stance: 'Loyalist',       support: 38 },
    { id: 'merchants', name: 'Najd Merchants',  leader: 'Al-Rajhi Houses', stance: 'Pragmatist',     support: 24 },
    { id: 'sheikhs',   name: 'Tribal Sheikhs',  leader: 'Mutair & Ajman',  stance: 'Traditionalist', support: 19 },
    { id: 'notables',  name: 'Hijazi Notables', leader: 'Jeddah Council',  stance: 'Reformist',      support: 12 },
    { id: 'labor',     name: 'Labor Guilds',    leader: 'Oil Workers',     stance: 'Dissident',      support: 7 },
  ];

  const directives = [
    { id: 'grain',  name: 'Grain Subsidy',   blurb: 'Bread prices eased',     stability: 4, unrest: -3, treasury: -0.8, loyalty: 0 },
    { id: 'tribes', name: 'Tribal Council',  blurb: 'Sheikhs pledge support', stability: 3, unrest: -2, treasury: -0.3, loyalty: 1 },
    { id: 'oil',    name: 'Oil Concessions', blurb: 'Revenue for stability',  stability: 1, unrest: 2,  treasury: 1.6,  loyalty: 0 },
    { id: 'radio',  name: 'State Radio',     blurb: 'Royal voice nationwide', stability: 2, unrest: -1, treasury: -0.5, loyalty: 0 },
  ];

  const screens = [
    { id: 'home',      label: 'Home',      num: '01', kicker: 'Malines' },
    { id: 'welcome',   label: 'Welcome',   num: '02', kicker: 'Onboarding' },
    { id: 'map',       label: 'Map',       num: '03', kicker: 'Kingdom' },
    { id: 'companies', label: 'Companies', num: '04', kicker: 'Commerce' },
    { id: 'chat',      label: 'Chat',      num: '05', kicker: 'Comms' },
    { id: 'cities',    label: 'Cities',    num: '06', kicker: 'Riyadh' },
    { id: 'army',      label: 'Army',      num: '07', kicker: 'Defence' },
    { id: 'state',     label: 'State',     num: '08', kicker: 'Interior' },
  ];

  const meta = {
    game: 'Malines', tagline: 'A Game of Alternate History', quote: 'History is not a single line.',
    date: '14 March 1958', shortDate: '14 MAR 1958', time: '21:41',
    treasury: 48.2, stability: 68, unrest: 24, legitimacy: 82, manpower: 34.5, readiness: 71, troops: 24600,
    version: '0.1.0',
  };

  const esc = (s) => String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  const fmt = (n) => Math.round(n).toLocaleString('en-US');
  const signed = (n) => (!n ? '+0' : (n > 0 ? '+' : '−') + Math.abs(n));
  const signedMoney = (n) => (!n ? '0.0M' : (n > 0 ? '+' : '−') + Math.abs(n).toFixed(1) + 'M');
  const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));
  const clone = (o) => JSON.parse(JSON.stringify(o));

  window.M = {
    meta, screens, cities: mapCities, foreign: mapForeign, decisions, companies, sectors, scales, chats,
    districts, citizens, soldiers, divisions, provinces, factions, directives,
    esc, fmt, signed, signedMoney, clamp, clone,
    statusOf(unrest) {
      if (unrest >= 32) return { key: 'tense', label: 'Tense' };
      if (unrest >= 20) return { key: 'watch', label: 'Watch' };
      return { key: 'calm', label: 'Calm' };
    },
    nationalUnrest(provinces) {
      return Math.round(provinces.reduce((a, p) => a + p.unrest, 0) / provinces.length);
    },
    avgLoyalty(provinces) {
      return Math.round(provinces.reduce((a, p) => a + p.loyalty, 0) / provinces.length);
    },
    totalGarrison(provinces) {
      return provinces.reduce((a, p) => a + p.garrison, 0);
    },
  };
})();
