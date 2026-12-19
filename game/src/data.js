// THERMAL LEDGER — campaign data. An engineless glider, a rival, a fading patient.
// Altitude is the only money you have: thermals pay it in, every dive spends it.

export const RIVAL = { name: 'MARA VOSS', callsign: 'SABLE', craft: 'SABLE-2', color: '#ff5d73' };
export const PILOT = { name: 'YOU', callsign: 'LEDGER', craft: 'TL-07 “MOTH”' };

export const SORTIES = [
  { name: 'First Lift', from: 'Vela Ridge', to: 'Salt Pan Clinic', rings: 6, dist: 5.2, par: 75,
    patient: 'TOMAS', ailment: 'broken leg, stable', decay: 0.16, rivalKt: 46, wind: 2, dusk: 0.15,
    bonus: ['Thread all 6 rings', 'Touch down under 1.5 m/s', 'Beat Sable home'],
    stages: ['Catch the ridge thermal', 'Thread 6 rings', 'Land on the salt pan'] },
  { name: 'Salt Pan Crossing', from: 'Salt Pan Clinic', to: 'Oro Wells', rings: 8, dist: 6.8, par: 70,
    patient: 'INES', ailment: 'fever 39.8°C', decay: 0.2, rivalKt: 49, wind: 4, dusk: 0.25,
    bonus: ['Never drop below 400 ft', 'Chain ×4 or better', 'Beat Sable home'],
    stages: ['Cross the white pan', 'Thread 8 rings', 'Land at Oro Wells'] },
  { name: 'Canyon Clinic', from: 'Oro Wells', to: 'Canyon Clinic', rings: 9, dist: 7.6, par: 75,
    patient: 'OLD PETR', ailment: 'heart, irregular', decay: 0.24, rivalKt: 51, wind: 5, dusk: 0.35,
    bonus: ['Thread all 9 rings', 'No decision refused', 'Beat Sable home'],
    stages: ['Drop into the canyon', 'Thread 9 rings', 'Land on the clinic strip'] },
  { name: 'Dust Devil Alley', from: 'Canyon Clinic', to: 'Tres Hermanas', rings: 10, dist: 8.4, par: 90,
    patient: 'LUCIA', ailment: 'snakebite, serum aboard', decay: 0.28, rivalKt: 53, wind: 8, dusk: 0.45,
    bonus: ['Ride 3 thermals', 'Chain ×6 or better', 'Beat Sable home'],
    stages: ['Thread the dust devils', 'Thread 10 rings', 'Land at Tres Hermanas'] },
  { name: 'The Long Glide', from: 'Tres Hermanas', to: 'Alto Verde', rings: 10, dist: 10.2, par: 100,
    patient: 'MINA', ailment: 'asthma, oxygen low', decay: 0.3, rivalKt: 55, wind: 6, dusk: 0.55,
    bonus: ['Finish above 35% patient', 'Never stall', 'Beat Sable home'],
    stages: ['One thermal, then nothing', 'Thread 10 rings', 'Land at Alto Verde'] },
  { name: 'Ember Thermals', from: 'Alto Verde', to: 'Cinder Flats', rings: 11, dist: 9.4, par: 105,
    patient: 'JORGE', ailment: 'burns, dressing due', decay: 0.34, rivalKt: 57, wind: 7, dusk: 0.7,
    bonus: ['Thread all 11 rings', 'Chain ×8 or better', 'Beat Sable home'],
    stages: ['Ride the ember thermals', 'Thread 11 rings', 'Land on cinder'] },
  { name: 'Serum Run', from: 'Cinder Flats', to: 'Vela Ridge', rings: 12, dist: 10.8, par: 115,
    patient: 'NIA', ailment: 'sepsis, serum aboard', decay: 0.38, rivalKt: 59, wind: 9, dusk: 0.85,
    bonus: ['Finish above 30% patient', 'Touch down on the numbers', 'Beat Sable home'],
    stages: ['Climb out of the flats', 'Thread 12 rings', 'Land at Vela Ridge'] },
  { name: 'Last Light Home', from: 'Vela Ridge', to: 'Salt Pan Clinic', rings: 12, dist: 11.6, par: 120,
    patient: 'EVERYONE', ailment: 'the whole valley waits', decay: 0.42, rivalKt: 61, wind: 10, dusk: 1.0,
    bonus: ['Thread all 12 rings', 'Chain ×10 — ON RAILS', 'Beat Sable home'],
    stages: ['Last thermal of the day', 'Thread 12 rings', 'Land by lantern light'] },
];

export const REFITS = [
  { id: 'polish', name: 'Wax & Polish', desc: 'Slicker wing: sink −12% all sortie.', cost: 4, icon: '◐' },
  { id: 'light', name: 'Strip the Frame', desc: '−18 kg: thermals lift +25%, skid frailer.', cost: 6, icon: '◇' },
  { id: 'skid', name: 'Reinforced Skid', desc: 'Hard landings forgive: damage halved.', cost: 5, icon: '▬' },
  { id: 'vario', name: 'Singing Vario', desc: 'Thermal cores glow wider; chain decays slower.', cost: 3, icon: '♪' },
  { id: 'patch', name: 'Patch & Dope', desc: 'Repair all damage to 100%.', cost: 7, icon: '✚' },
  { id: 'ballast', name: 'Water Ballast', desc: 'Dives pay +20% speed; climbs cost more.', cost: 4, icon: '▼' },
  { id: 'radio', name: 'Clinic Relay', desc: 'Patient fades 20% slower — they talk her through it.', cost: 5, icon: '☎' },
  { id: 'tips', name: 'Winglets', desc: 'Bank turns bite: heading response +30%.', cost: 4, icon: '⌒' },
  { id: 'seat', name: 'Sprung Seat', desc: 'Stall warning earlier; touchdown graded kinder.', cost: 3, icon: '▭' },
  { id: 'flare', name: 'Flare Kit', desc: 'One free go-around: +300 ft, once per sortie.', cost: 6, icon: '✦' },
  { id: 'map', name: 'Sable’s Map', desc: 'Her line is drawn: rival bar shows her next thermal.', cost: 5, icon: '⌖' },
  { id: 'tea', name: 'Thermos & Resolve', desc: 'Decisions give +2 s to choose. Morale is a system.', cost: 2, icon: '☕' },
];

export const FEATS = [
  'First Thermal', 'Ring Threader', 'Chain ×4', 'Chain ×6', 'Chain ×8', 'ON RAILS ×10',
  'Greased It', 'On the Numbers', 'Beat Sable', 'Photo Finish', 'Patient Above 50%',
  'No Stall', 'Canyon Runner', 'Dust Dancer', 'Long Glide', 'Ember Rider',
  'Serum Delivered', 'Last Light', 'All Rings', 'Bingo Altitude Survived',
  'Go-Around', 'Dead-Stick Hero', 'Thermal Banker', 'Speed Merchant',
  'Gentle Hands', 'Rival’s Respect', 'Clinic Favourite', 'Eight Sorties',
  'The Ledger Balances', 'Everyone Home',
];

export const RADIO = {
  start: [
    ['TOWER', 'Ledger, wind light, thermals over the pan. Sable just launched.'],
    ['SABLE', 'Morning, Ledger. Try to keep up this time.'],
    ['CLINIC', 'We can see your wing from the roof. Come home.'],
  ],
  ring: [
    ['SABLE', 'Clean ring. Annoying.'],
    ['TOWER', 'Ring counted, Ledger.'],
    ['SABLE', 'I taught you that line, you know.'],
  ],
  miss: [
    ['SABLE', 'Wide. The sky is big, Ledger — aim smaller.'],
    ['TOWER', 'Ring missed. Plenty of sky left.'],
  ],
  thermal: [
    ['VARIO', 'Lift! Core is singing.'],
    ['SABLE', 'Nice thermal. Shame it is mine now.'],
    ['CLINIC', 'That climb — we felt it down here.'],
  ],
  rivalAhead: [
    ['SABLE', 'Check your bar, Ledger. That gap has my name on it.'],
    ['SABLE', 'Altitude is money and you are overdrawn.'],
  ],
  patientLow: [
    ['CLINIC', 'She is fading, Ledger. Whatever you have left — spend it.'],
    ['CLINIC', 'Pulse thready. Please hurry.'],
  ],
  final: [
    ['TOWER', 'Strip is lit, wind calm. Bring her home.'],
    ['SABLE', 'Final approach. No pressure.'],
  ],
};

export const DECISIONS = [
  { id: 'corner', title: 'SABLE CUTS THE CORNER',
    body: 'She dives through the notch. Follow her line, or hold your thermal?',
    options: [
      { label: 'Cut the notch', effect: '−180 ft · gain 0.4 nm · wing strain +8%', fx: { alt: -180, gain: 0.4, dmg: ['wing', 8] } },
      { label: 'Hold the thermal', effect: '+260 ft · patient −4% · Sable gains', fx: { alt: 260, patient: -4, rivalGain: 0.3 } },
    ] },
  { id: 'bingo', title: 'BINGO ALTITUDE',
    body: 'The ledger is nearly empty. Dive for speed, or milk the last lift?',
    options: [
      { label: 'Dive for the strip', effect: '+14 kt · −240 ft · arrive 20 s sooner', fx: { alt: -240, speed: 14, patient: 3 } },
      { label: 'Milk the lift', effect: '+320 ft · patient −5% · chain kept', fx: { alt: 320, patient: -5, chainKeep: true } },
    ] },
  { id: 'cargo', title: 'SERUM OR SPEED',
    body: 'The crate shifts. Lash it down slow, or fly it loose and fast?',
    options: [
      { label: 'Lash it down', effect: '−6 kt · patient +4% · skid strain +5%', fx: { speed: -6, patient: 4, dmg: ['skid', 5] } },
      { label: 'Fly it loose', effect: '+8 kt · canopy strain +10%', fx: { speed: 8, dmg: ['canopy', 10] } },
    ] },
  { id: 'shadow', title: 'HER SHADOW',
    body: 'Sable slides above you, stealing your thermal. Break left or climb through her wake?',
    options: [
      { label: 'Break left', effect: '−120 ft · fresh lift · chain −1', fx: { alt: -120, thermal: 2.2, chain: -1 } },
      { label: 'Climb her wake', effect: '+200 ft · wing strain +12%', fx: { alt: 200, dmg: ['wing', 12] } },
    ] },
];

export const MULT_TIERS = [
  { at: 0, mult: 1, name: 'STEADY' }, { at: 2, mult: 2, name: 'SMOOTH' },
  { at: 4, mult: 3, name: 'RIDING THE LIFT' }, { at: 6, mult: 4, name: 'THERMAL RICH' },
  { at: 8, mult: 6, name: 'SKY LEDGER' }, { at: 10, mult: 8, name: 'ON RAILS' },
];
