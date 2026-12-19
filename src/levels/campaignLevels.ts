import type { BubbleColor, ChallengeDefinition, LevelDefinition } from '../types/game';
import { findFloatingBubbles, parseLevelLayout } from '../engine/hexGrid';

const WORLD_1_NAMES: Array<[string, string]> = [
  ['First Orbit', 'İlk Yörünge'],
  ['Dewdrop Canopy', 'Çiğ Kubbesi'],
  ['Emerald Bridge', 'Zümrüt Köprü'],
  ['Fern Spiral', 'Eğrelti Sarmalı'],
  ['Prism Gate', 'Prizma Kapısı'],
  ['Canopy Twin', 'İkiz Gölgelik'],
  ['Glow Moss', 'Parlak Yosun'],
  ['Orbital Vine', 'Yörünge Sarmaşığı'],
  ['Ricochet Glade', 'Sekme Açıklığı'],
  ['Solar Bud', 'Güneş Tomurcuğu'],
  ['Teal Atrium', 'Turkuaz Avlu'],
  ['Vortex Petal', 'Girdap Yaprağı'],
  ['Starlight Pond', 'Yıldız Göleti'],
  ['Nova Seed', 'Nova Tohumu'],
  ['Jade Lattice', 'Yeşim Kafes'],
  ['Moonleaf Arch', 'Ay Yaprağı Kemeri'],
  ['Cascade Basin', 'Şelale Havzası'],
  ['Bio-Dome Alpha', 'Biyo-Kubbe Alfa'],
  ['Canopy Crown', 'Orman Tacı'],
  ['Sanctuary Core', 'Bahçe Çekirdeği'],
];

const WORLD_2_NAMES: Array<[string, string]> = [
  ['Astral Shard', 'Astral Parça'],
  ['Amethyst Vault', 'Ametist Mahzen'],
  ['Refraction Ring', 'Kırılma Halkası'],
  ['Quartz Pillar', 'Kuvars Sütun'],
  ['Mirror Nexus', 'Ayna Kavşağı'],
  ['Sapphire Bastion', 'Safir Burç'],
  ['Diamond Echo', 'Elmas Yankı'],
  ['Frost Prism', 'Buz Prizması'],
  ['Stellar Geode', 'Yıldız Jeodu'],
  ['Luminous Rift', 'Parlak Yarık'],
  ['Crystalline Gate', 'Kristal Kapı'],
  ['Opal Cascade', 'Opal Şelalesi'],
  ['Arcane Cluster', 'Gizem Kümesi'],
  ['Zero-G Spire', 'Sıfır-G Kulesi'],
  ['Nebula Crown', 'Nebula Tacı'],
  ['Glass Labyrinth', 'Cam Labirent'],
  ['Prism Citadel', 'Prizma Kalesi'],
  ['Astral Keystone', 'Astral Kilit Taşı'],
  ['Starlight Lattice', 'Yıldız Kafesi'],
  ['Galaxy Heart', 'Galaksi Kalbi'],
];

const WORLD_3_NAMES: Array<[string, string]> = [
  ['Magma Rim', 'Magma Kenarı'],
  ['Obsidian Shield', 'Obsidyen Kalkan'],
  ['Ember Arch', 'Köz Kemeri'],
  ['Basalt Twin', 'Bazalt İkiz'],
  ['Caldera Surge', 'Kaldera Dalgası'],
  ['Cinder Vault', 'Kül Mahzeni'],
  ['Solar Anvil', 'Güneş Örsü'],
  ['Meteor Choke', 'Meteor Boğazı'],
  ['Pyroclast Ring', 'Piroklast Halkası'],
  ['Forge Nexus', 'Ocak Kavşağı'],
  ['Lava Bridge', 'Lav Köprüsü'],
  ['Ignis Bastion', 'Ateş Burcu'],
  ['Flare Corridor', 'Parlama Koridoru'],
  ['Crucible Core', 'Pota Çekirdeği'],
  ['Ash Horizon', 'Kül Ufku'],
  ['Titan Crater', 'Titan Krateri'],
  ['Inferno Spire', 'Cehennem Kulesi'],
  ['Supernova Gate', 'Süpernova Kapısı'],
  ['Molten Citadel', 'Erimiş Kale'],
  ['Omega Orbit', 'Omega Yörünge'],
];

const WORLD_4_NAMES: Array<[string, string]> = [
  ['Glacial Horizon', 'Buzul Ufku'],
  ['Frostbite Vault', 'Donma Mahzeni'],
  ['Sub-Zero Arch', 'Sıfır Altı Kemeri'],
  ['Cryo Lattice', 'Kriyo Kafesi'],
  ['Aurora Prism', 'Aurora Prizması'],
  ['Permafrost Gate', 'Buzul Kapısı'],
  ['Diamond Hail', 'Elmas Dolu'],
  ['Polar Vortex', 'Kutup Girdabı'],
  ['Absolute Zero', 'Mutlak Sıfır'],
  ['Boreal Bastion', 'Kuzey Burcu'],
  ['Icebound Nexus', 'Buz Kavşağı'],
  ['Shivering Spire', 'Titreyen Kule'],
  ['Shatter Shelf', 'Kırılma Rafı'],
  ['Arctic Labyrinth', 'Arktik Labirent'],
  ['Glacier Crown', 'Buzul Tacı'],
  ['Cryo Catalyst', 'Kriyo Katalizör'],
  ['Nitrogen Surge', 'Azot Dalgası'],
  ['Whiteout Ridge', 'Tipi Sırtı'],
  ['Frozen Citadel', 'Donmuş Kale'],
  ['Cryo Core', 'Kriyo Çekirdeği'],
];

const WORLD_5_NAMES: Array<[string, string]> = [
  ['Event Horizon', 'Olay Ufku'],
  ['Photon Shear', 'Foton Kayması'],
  ['Singularity Gate', 'Tekillik Kapısı'],
  ['Quasar Forge', 'Kuasar Ocağı'],
  ['Gravity Well', 'Yerçekimi Kuyusu'],
  ['Tachyon Drift', 'Takyon Akıntısı'],
  ['Dark Matter Vault', 'Karanlık Madde Mahzeni'],
  ['Entangled Ring', 'Dolanık Halka'],
  ['Warp Labyrinth', 'Büküm Labirenti'],
  ['Hypernova Bridge', 'Hipernova Köprüsü'],
  ['Continuum Crown', 'Süreklilik Tacı'],
  ['Void Bastion', 'Hiçlik Burcu'],
  ['Relativity Rift', 'Görelilik Yarığı'],
  ['Neutron Anvil', 'Nötron Örsü'],
  ['Pulsar Citadel', 'Pulsar Kalesi'],
  ['Paradox Spire', 'Paradoks Kulesi'],
  ['Eclipse Nexus', 'Tutulma Kavşağı'],
  ['Aether Crucible', 'Eter Potası'],
  ['Celestial Apex', 'Kozmik Zirve'],
  ['Infinite Singularity', 'Sonsuz Tekillik'],
];

const ALL_COLORS: BubbleColor[] = ['ruby', 'cyan', 'emerald', 'amber', 'violet', 'pearl'];
const COLOR_CODES: Record<BubbleColor, string> = {
  ruby: 'R',
  cyan: 'C',
  emerald: 'E',
  amber: 'A',
  violet: 'V',
  pearl: 'P',
};

function seededPick<T>(arr: T[], seed: number): T {
  const idx = Math.abs(Math.floor(Math.sin(seed * 9301 + 49297) * 233280)) % arr.length;
  return arr[idx];
}

type PatternKind =
  | 'arch'
  | 'diamond'
  | 'pillars'
  | 'chevron'
  | 'honeycomb'
  | 'fortress'
  | 'bowtie'
  | 'crown';

function generateLevelLayout(levelNum: number, worldId: number): {
  layout: string[];
  colors: BubbleColor[];
  shots: number;
} {
  const indexInWorld = (levelNum - 1) % 20;
  const colorCount =
    levelNum <= 4 ? 3 : levelNum <= 16 ? 4 : levelNum <= 38 ? 5 : 6;

  // Rotate starting color offset per level so each level feels distinct
  const colors: BubbleColor[] = [];
  for (let i = 0; i < colorCount; i++) {
    colors.push(ALL_COLORS[(i + Math.floor(levelNum / 3)) % ALL_COLORS.length]);
  }

  const patterns: PatternKind[] = [
    'arch',
    'diamond',
    'pillars',
    'chevron',
    'honeycomb',
    'fortress',
    'bowtie',
    'crown',
  ];
  const pattern = patterns[(levelNum - 1) % patterns.length];
  const maxRowsCap = worldId <= 3 ? 10 : worldId === 4 ? 11 : 12;
  const numRows = Math.min(maxRowsCap, 5 + Math.floor(indexInWorld / 4) + (worldId - 1));

  const layout: string[] = [];
  let bubbleCount = 0;

  for (let r = 0; r < numRows; r++) {
    const maxCols = r % 2 === 0 ? 11 : 10;
    let rowStr = '';

    for (let c = 0; c < maxCols; c++) {
      const center = (maxCols - 1) / 2;
      const distCenter = Math.abs(c - center);
      let active = true;

      if (pattern === 'arch') {
        active = r < 2 || distCenter >= 2.2 - r * 0.15;
      } else if (pattern === 'diamond') {
        active = distCenter <= 1.5 + Math.min(r, numRows - 1 - r) * 1.1;
      } else if (pattern === 'pillars') {
        active = c % 4 !== 2 || r === 0;
      } else if (pattern === 'chevron') {
        active = Math.abs(distCenter - r * 0.65) <= 2.3 || r === 0;
      } else if (pattern === 'honeycomb') {
        active = !(r >= 2 && r <= numRows - 2 && (c + r) % 4 === 0);
      } else if (pattern === 'fortress') {
        active = r <= 1 || distCenter >= 1.5 || r === numRows - 1;
      } else if (pattern === 'bowtie') {
        active = distCenter >= Math.max(0, 2.5 - Math.abs(r - numRows / 2));
      } else if (pattern === 'crown') {
        active = r === 0 || (c % 2 === 0 && r < numRows - 1) || r === numRows - 1;
      }

      if (!active) {
        rowStr += '.';
        continue;
      }

      // World 1-3: generous 2x2 bands; World 4-5: tighter interleaved tactical clusters
      const bandSeed =
        worldId <= 3
          ? levelNum * 31 + Math.floor(r / 2) * 7 + Math.floor(c / 2) * 13
          : worldId === 4
            ? levelNum * 37 + Math.floor(r / 2) * 11 + Math.floor((c + (r % 2)) / 2) * 17
            : levelNum * 43 + r * 9 + Math.floor((c + r) / 2) * 19;
      const colChoice = seededPick(colors, bandSeed);
      let ch = COLOR_CODES[colChoice];

      // World 2+ escalates Crystal armored bubbles (lowercase)
      const crystalMod = worldId === 2 ? 7 : worldId === 3 ? 6 : worldId === 4 ? 5 : 4;
      const minCrystalRow = worldId >= 5 ? 1 : 2;
      if (
        worldId >= 2 &&
        r >= minCrystalRow &&
        r <= numRows - 2 &&
        (c + r * (worldId >= 4 ? 2 : 1) + levelNum) % crystalMod === 0
      ) {
        ch = ch.toLowerCase();
      }

      // World 3+ introduces escalating Stone meteor formations (never sealing row 0)
      if (worldId === 3) {
        if (
          r >= 2 &&
          r < numRows - 1 &&
          (c === 2 || c === maxCols - 3) &&
          (r + levelNum) % 3 === 0
        ) {
          ch = 'S';
        }
      } else if (worldId === 4) {
        if (
          r >= 2 &&
          r < numRows - 1 &&
          ((c === 2 || c === maxCols - 3) && (r + levelNum) % 3 === 0 ||
            (r === Math.floor(numRows / 2) && (c === 4 || c === maxCols - 5) && levelNum % 2 === 0))
        ) {
          ch = 'S';
        }
      } else if (worldId === 5) {
        if (
          r >= 2 &&
          r < numRows - 1 &&
          (((c === 1 || c === maxCols - 2) && (r + levelNum) % 3 === 1) ||
            ((c === 3 || c === maxCols - 4) && (r + levelNum) % 3 === 0))
        ) {
          ch = 'S';
        }
      }

      // Sprinkle occasional board Nova/Lightning bonus orbs in mid-game levels
      if (
        levelNum >= 6 &&
        r === Math.floor(numRows / 2) &&
        c === Math.floor(maxCols / 2) &&
        levelNum % 4 === 0
      ) {
        ch = levelNum % 8 === 0 ? 'L' : 'N';
      }

      rowStr += ch;
      if (ch !== 'S') bubbleCount++;
    }
    layout.push(rowStr);
  }

  // Prune any unanchored floating cells so levels always start structurally connected
  const parsed = parseLevelLayout(layout);
  const floating = findFloatingBubbles(parsed);
  if (floating.length > 0) {
    const gridChars = layout.map((row) => row.split(''));
    for (const f of floating) {
      if (gridChars[f.row]?.[f.col] && gridChars[f.row][f.col] !== '.') {
        if (gridChars[f.row][f.col] !== 'S') bubbleCount--;
        gridChars[f.row][f.col] = '.';
      }
    }
    for (let r = 0; r < layout.length; r++) {
      layout[r] = gridChars[r].join('');
    }
  }

  // Scale shot budget proportionally tighter as Worlds advance (while keeping levels fair & solvable)
  const worldShotMultiplier = [0.49, 0.45, 0.41, 0.37, 0.34][worldId - 1] ?? 0.38;
  const baseBuffer = Math.max(7, 11 - worldId);
  const shots = Math.max(
    16,
    Math.min(40, Math.round(bubbleCount * worldShotMultiplier) + baseBuffer),
  );

  return { layout, colors, shots };
}

export const CAMPAIGN_LEVELS: LevelDefinition[] = Array.from({ length: 100 }, (_, idx) => {
  const id = idx + 1;
  const worldId = Math.min(5, Math.ceil(id / 20));
  const worldIdx = (id - 1) % 20;
  const [name, nameTr] =
    worldId === 1
      ? WORLD_1_NAMES[worldIdx]
      : worldId === 2
        ? WORLD_2_NAMES[worldIdx]
        : worldId === 3
          ? WORLD_3_NAMES[worldIdx]
          : worldId === 4
            ? WORLD_4_NAMES[worldIdx]
            : WORLD_5_NAMES[worldIdx];

  const { layout, colors, shots } = generateLevelLayout(id, worldId);

  // Handcrafted welcoming opening levels 1 & 2
  if (id === 1) {
    return {
      id: 1,
      worldId: 1,
      name,
      nameTr,
      shots: 22,
      colors: ['ruby', 'cyan', 'emerald'],
      starThresholds: [600, 1300, 2100],
      hint: 'Aim at matching groups of 3+ and drop hanging clusters for big bonus cascades!',
      hintTr: '3+ aynı rengi eşleştir ve sarkan kümeleri düşürerek ekstra puan kazan!',
      layout: [
        'RRR.CCC.EEE',
        'RR.CCC.EEE',
        '.CCC.EEE.RR',
        '..EE.RRR.CC',
      ],
    };
  }

  if (id === 2) {
    return {
      id: 2,
      worldId: 1,
      name,
      nameTr,
      shots: 24,
      colors: ['ruby', 'cyan', 'emerald', 'amber'],
      starThresholds: [900, 1800, 2700],
      hint: 'Bounce shots off the side walls to reach behind corners.',
      hintTr: 'Köşelerin arkasına ulaşmak için yan duvarlardan sektirme atışları yap.',
      layout: [
        'AAA.RRR.CCC',
        'AA.RRR.CCC',
        'EEE.AAA.RR',
        '.CC.EEE.AA',
        '..R.CCC.EE',
      ],
    };
  }

  const baseScore = 850 + id * 52;
  return {
    id,
    worldId,
    name,
    nameTr,
    shots,
    colors,
    starThresholds: [
      baseScore,
      Math.round(baseScore * 1.75),
      Math.round(baseScore * 2.55),
    ],
    hint:
      id === 21
        ? 'Crystal bubbles require two hits—crack them first or shatter with a Power-Up!'
        : id === 41
          ? 'Stone meteors block matches! Cut the clusters holding them up or blast them with Nova.'
          : id === 61
            ? 'Welcome to Cryo Nebula! Armored clusters thicken and shot margins tighten—chain cascades.'
            : id === 81
              ? 'Quantum Singularity: Dual stone chokes guard all 6 prism colors. Bank shots & Power-Ups are key!'
              : undefined,
    hintTr:
      id === 21
        ? 'Kristal baloncuklar iki vuruş gerektirir—önce çatlat veya Güçlendirici ile kır!'
        : id === 41
          ? 'Taş meteorlar eşleşmeyi engeller! Onları tutan kümeleri kes veya Nova ile patlat.'
          : id === 61
            ? 'Kriyo Nebula’ya hoş geldin! Zırhlı kümeler yoğunlaşır—üstten bağlantıları keserek şelale başlat.'
            : id === 81
              ? 'Kuantum Tekillik: Çift taş bariyer tüm 6 rengi korur. Duvar sektirmeleri ve Güçlendiriciler şart!'
              : undefined,
    layout,
  };
});

export const CHALLENGE_LEVELS: ChallengeDefinition[] = [
  {
    id: 'challenge_precision',
    index: 1,
    worldId: 1,
    name: 'Precision Volley',
    nameTr: 'Hassas Yaylım',
    ruleSummary: '14 shots · Drop the twin arches cleanly',
    ruleSummaryTr: '14 atış · İkiz kemerleri tek hamlede düşür',
    unlockCampaignLevel: 1,
    shots: 14,
    colors: ['ruby', 'cyan', 'emerald', 'amber'],
    starThresholds: [1200, 2200, 3200],
    rewardCoins: 120,
    layout: [
      'RRR.CCC.EEE',
      'AA.RRR.CCC',
      'AAA...EEE..',
      '.CC...AAA..',
      '..EE..CCC..',
      '...RR.AAA..',
    ],
  },
  {
    id: 'challenge_chain',
    index: 2,
    worldId: 1,
    name: 'Nova Chain',
    nameTr: 'Nova Zinciri',
    ruleSummary: '12 shots · Detonate embedded Nova cores',
    ruleSummaryTr: '12 atış · Gömülü Nova çekirdeklerini patlat',
    unlockCampaignLevel: 5,
    shots: 12,
    colors: ['ruby', 'cyan', 'emerald', 'violet'],
    starThresholds: [1600, 2700, 3900],
    rewardCoins: 160,
    layout: [
      'RR.CC.EE.VV',
      'RN.CC.EN.VV',
      'RR.CC.EE.VV',
      '.CC.LL.VV.',
      '..EE.RR.CC',
    ],
  },
  {
    id: 'challenge_crystal',
    index: 3,
    worldId: 2,
    name: 'Crystal Siege',
    nameTr: 'Kristal Kuşatması',
    ruleSummary: '16 shots · Crack armored astral shields',
    ruleSummaryTr: '16 atış · Zırhlı kristal kalkanları kır',
    unlockCampaignLevel: 12,
    shots: 16,
    colors: ['cyan', 'violet', 'amber', 'ruby'],
    starThresholds: [1800, 3100, 4400],
    rewardCoins: 200,
    layout: [
      'CCC.VVV.AAA',
      'cc.vvv.aaa',
      'RRR.CCC.VV',
      '.rr.cc.vv.',
      '..AAA.RRR.',
    ],
  },
  {
    id: 'challenge_meteor',
    index: 4,
    worldId: 3,
    name: 'Meteor Labyrinth',
    nameTr: 'Meteor Labirenti',
    ruleSummary: '15 shots · Ricochet around stone blockers',
    ruleSummaryTr: '15 atış · Taş engellerin etrafından sektir',
    unlockCampaignLevel: 20,
    shots: 15,
    colors: ['amber', 'ruby', 'emerald', 'cyan', 'violet'],
    starThresholds: [2100, 3500, 4900],
    rewardCoins: 240,
    layout: [
      'AAA.RRR.EEE',
      'SS.CC.SS.VV',
      'EEE.AAA.RR',
      '.SS.VV.SS.',
      '..CCC.EEE.',
    ],
  },
  {
    id: 'challenge_blitz',
    index: 5,
    worldId: 2,
    name: 'Zero Waste Blitz',
    nameTr: 'Sıfır Hata Hızı',
    ruleSummary: '11 shots · Every single shot must connect',
    ruleSummaryTr: '11 atış · Her atış hedefi bulmalı',
    unlockCampaignLevel: 30,
    shots: 11,
    colors: ['ruby', 'cyan', 'emerald', 'pearl'],
    starThresholds: [2200, 3600, 5200],
    rewardCoins: 280,
    layout: [
      'PPP.RRR.CCC',
      'PP.RRR.CCC',
      'EEE.PPP.RR',
      '.CC.EEE.PP',
      '..RR.CC.EE',
    ],
  },
  {
    id: 'challenge_omega',
    index: 6,
    worldId: 3,
    name: 'Volcanic Core',
    nameTr: 'Volkan Çekirdeği',
    ruleSummary: '18 shots · Master all hazards at once',
    ruleSummaryTr: '18 atış · Tüm tehlikelere karşı ustalık testi',
    unlockCampaignLevel: 40,
    shots: 18,
    colors: ['ruby', 'cyan', 'emerald', 'amber', 'violet', 'pearl'],
    starThresholds: [2800, 4500, 6500],
    rewardCoins: 360,
    layout: [
      'RRR.CCC.AAA',
      'rr.L.vv.ee',
      'SSS.PPP.SSS',
      '.VV.NNN.AA',
      '..EE.CC.RR',
      '...PP.AA..',
    ],
  },
];

export function getLevelById(id: number): LevelDefinition {
  return CAMPAIGN_LEVELS.find((l) => l.id === id) ?? CAMPAIGN_LEVELS[0];
}

export function getChallengeById(id: string): ChallengeDefinition {
  return CHALLENGE_LEVELS.find((c) => c.id === id) ?? CHALLENGE_LEVELS[0];
}
