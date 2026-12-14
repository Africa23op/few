export interface HordeMobEntry {
  id: string;
  mobId: string;
  spawnChance: number;
  countMin: number;
  countMax: number;
  mobTrackingRange: number;
  extraSpawnInfo: string;
  nbtTags: string;
}

export interface ZombieSensoryConfig {
  /** 1. Свет (макс. дальность, дальше всего) */
  lightDetectionRange: number;
  minLightLevelToAttract: number;
  switchToBrighterLight: boolean;
  /** 2. Запах крови (меньше света) */
  bloodScentRange: number;
  bloodTrailDurationSec: number;
  /** 3. Звук / шум (меньше запаха крови) */
  soundDetectionRange: number;
  /** 4. Сам игрок (ближе всего, зомби плохо видят в темноте) */
  playerSightRange: number;
  dayAmbushRange: number;
  /** Штрафы за скученность и за нахождение в поле зрения игрока */
  antiCongaPenaltyEnabled: boolean;
  avoidPlayerGazeFlanking: boolean;
  /** Хардкор-масштабирование от числа игроков */
  playerCountForEstimate: number;
  hardcoreDayNumber: number;
}

export interface HordeConfigState {
  hordeName: string;
  dimension: string;
  distanceMin: number;
  distanceMax: number;
  hordeMobsSpawnCap: number;
  hordeWavesCanSpawnInCaves: boolean;
  hordeWavesCanSpawnInWater: boolean;
  hordeNightsDisableSleeping: boolean;
  enableBlockBreaking: boolean;
  blockBreakingTier: number;
  maxHealthHordeZombies: number;
  maxHealthEliteZombies: number;
  maxHealthDemolitionZombies: number;
  mobs: HordeMobEntry[];
  sensory: ZombieSensoryConfig;
}

export interface HordePreset {
  id: string;
  name: string;
  description: string;
  config: HordeConfigState;
}

export const DEFAULT_SENSORY_CONFIG: ZombieSensoryConfig = {
  lightDetectionRange: 52,
  minLightLevelToAttract: 7,
  switchToBrighterLight: true,
  bloodScentRange: 34,
  bloodTrailDurationSec: 30,
  soundDetectionRange: 24,
  playerSightRange: 16,
  dayAmbushRange: 5,
  antiCongaPenaltyEnabled: true,
  avoidPlayerGazeFlanking: true,
  playerCountForEstimate: 3,
  hardcoreDayNumber: 3,
};

export const KNOWN_HORDE_MOBS = [
  { mobId: 'undeadnights:horde_zombie', label: 'Зомби орды (Horde Zombie)' },
  { mobId: 'undeadnights:elite_zombie', label: 'Элитный зомби (Elite Zombie)' },
  { mobId: 'undeadnights:demolition_zombie', label: 'Зомби-подрывник (Demolition Zombie)' },
  { mobId: 'minecraft:zombie', label: 'Ванильный зомби (Minecraft Zombie)' },
  { mobId: 'minecraft:husk', label: 'Кадавр (Husk)' },
  { mobId: 'minecraft:drowned', label: 'Утопленник (Drowned)' },
];

export const HORDE_PRESETS: HordePreset[] = [
  {
    id: 'balanced-20tps',
    name: 'Классическая ночная орда (20 TPS)',
    description: 'Сбалансированная волна на 18–26 зомби с элитными, подрывником и приоритетом Свет > Кровь > Звук > Игрок.',
    config: {
      hordeName: 'Night Siege (20 TPS)',
      dimension: 'minecraft:overworld',
      distanceMin: 55,
      distanceMax: 75,
      hordeMobsSpawnCap: 55,
      hordeWavesCanSpawnInCaves: false,
      hordeWavesCanSpawnInWater: false,
      hordeNightsDisableSleeping: true,
      enableBlockBreaking: true,
      blockBreakingTier: 1,
      maxHealthHordeZombies: 40,
      maxHealthEliteZombies: 50,
      maxHealthDemolitionZombies: 40,
      sensory: { ...DEFAULT_SENSORY_CONFIG },
      mobs: [
        {
          id: 'm-1',
          mobId: 'undeadnights:horde_zombie',
          spawnChance: 100,
          countMin: 14,
          countMax: 20,
          mobTrackingRange: 72,
          extraSpawnInfo: 'none',
          nbtTags: '',
        },
        {
          id: 'm-2',
          mobId: 'undeadnights:elite_zombie',
          spawnChance: 80,
          countMin: 2,
          countMax: 4,
          mobTrackingRange: 80,
          extraSpawnInfo: 'none',
          nbtTags: '',
        },
        {
          id: 'm-3',
          mobId: 'undeadnights:demolition_zombie',
          spawnChance: 65,
          countMin: 1,
          countMax: 2,
          mobTrackingRange: 72,
          extraSpawnInfo: 'tnt:3',
          nbtTags: '',
        },
      ],
    },
  },
  {
    id: 'base-breach',
    name: 'Штурм базы с проломом стен',
    description: 'Кооперативный штурм дверей, обход с флангов и усиленные подрывники (TNT x4).',
    config: {
      hordeName: 'Base Breach Horde',
      dimension: 'minecraft:overworld',
      distanceMin: 48,
      distanceMax: 68,
      hordeMobsSpawnCap: 60,
      hordeWavesCanSpawnInCaves: false,
      hordeWavesCanSpawnInWater: false,
      hordeNightsDisableSleeping: true,
      enableBlockBreaking: true,
      blockBreakingTier: 2,
      maxHealthHordeZombies: 45,
      maxHealthEliteZombies: 65,
      maxHealthDemolitionZombies: 45,
      sensory: {
        ...DEFAULT_SENSORY_CONFIG,
        lightDetectionRange: 60,
        bloodScentRange: 38,
        soundDetectionRange: 28,
        playerSightRange: 18,
      },
      mobs: [
        {
          id: 'm-1',
          mobId: 'undeadnights:horde_zombie',
          spawnChance: 100,
          countMin: 16,
          countMax: 24,
          mobTrackingRange: 80,
          extraSpawnInfo: 'none',
          nbtTags: '',
        },
        {
          id: 'm-2',
          mobId: 'undeadnights:elite_zombie',
          spawnChance: 100,
          countMin: 4,
          countMax: 6,
          mobTrackingRange: 96,
          extraSpawnInfo: 'none',
          nbtTags: '',
        },
        {
          id: 'm-3',
          mobId: 'undeadnights:demolition_zombie',
          spawnChance: 90,
          countMin: 2,
          countMax: 4,
          mobTrackingRange: 80,
          extraSpawnInfo: 'tnt:4',
          nbtTags: '',
        },
      ],
    },
  },
  {
    id: 'massive-wave',
    name: 'Хардкор с друзьями (до 75 мобов)',
    description: 'Режим под команду 3–5 игроков с очередью спавна по 3 моба/тик и обрушением опор.',
    config: {
      hordeName: 'Hardcore Coop Wave',
      dimension: 'minecraft:overworld',
      distanceMin: 60,
      distanceMax: 85,
      hordeMobsSpawnCap: 75,
      hordeWavesCanSpawnInCaves: false,
      hordeWavesCanSpawnInWater: false,
      hordeNightsDisableSleeping: true,
      enableBlockBreaking: true,
      blockBreakingTier: 2,
      maxHealthHordeZombies: 45,
      maxHealthEliteZombies: 65,
      maxHealthDemolitionZombies: 45,
      sensory: {
        ...DEFAULT_SENSORY_CONFIG,
        lightDetectionRange: 64,
        bloodScentRange: 40,
        soundDetectionRange: 28,
        playerSightRange: 18,
        playerCountForEstimate: 4,
        hardcoreDayNumber: 6,
      },
      mobs: [
        {
          id: 'm-1',
          mobId: 'undeadnights:horde_zombie',
          spawnChance: 100,
          countMin: 32,
          countMax: 44,
          mobTrackingRange: 96,
          extraSpawnInfo: 'none',
          nbtTags: '',
        },
        {
          id: 'm-2',
          mobId: 'undeadnights:elite_zombie',
          spawnChance: 100,
          countMin: 5,
          countMax: 8,
          mobTrackingRange: 96,
          extraSpawnInfo: 'none',
          nbtTags: '',
        },
        {
          id: 'm-3',
          mobId: 'undeadnights:demolition_zombie',
          spawnChance: 85,
          countMin: 3,
          countMax: 5,
          mobTrackingRange: 96,
          extraSpawnInfo: 'tnt:5',
          nbtTags: '',
        },
      ],
    },
  },
];

export interface HordeSummaryMetrics {
  minWaveCount: number;
  maxWaveCount: number;
  recommendedHardcoreHordeSize: number;
  spawnTicksEstimate: number;
  sensoryHierarchyValid: boolean;
  riskWarnings: string[];
}

/**
 * Diminishing-returns hardcore multiplayer scaling:
 * - Player 1 = 1.0x, Player 2 = +0.65x, Player 3 = +0.45x, Player 4+ = +0.25x each
 * - Scales gently with day number (+12% per night, capped at +120%)
 * - Hard-capped by hordeMobsSpawnCap to preserve 20 TPS
 */
export function computeHardcoreRecommendedHordeSize(
  players: number,
  dayNumber: number,
  spawnCap: number
): number {
  const safePlayers = Math.max(1, Math.min(16, Math.round(players)));
  const safeDay = Math.max(1, Math.round(dayNumber));

  let playerMultiplier = 1.0;
  if (safePlayers >= 2) playerMultiplier += 0.65;
  if (safePlayers >= 3) playerMultiplier += 0.45;
  if (safePlayers >= 4) playerMultiplier += (safePlayers - 3) * 0.25;

  const basePerSoloNight = 18;
  const dayGrowth = 1 + Math.min(1.2, (safeDay - 1) * 0.12);
  const rawCount = Math.round(basePerSoloNight * playerMultiplier * dayGrowth);

  return Math.max(8, Math.min(Math.max(10, spawnCap), rawCount));
}

export function isSensoryHierarchyValid(sensory: ZombieSensoryConfig): boolean {
  return (
    sensory.lightDetectionRange > sensory.bloodScentRange &&
    sensory.bloodScentRange > sensory.soundDetectionRange &&
    sensory.soundDetectionRange > sensory.playerSightRange
  );
}

export function normalizeSensoryHierarchy(sensory: ZombieSensoryConfig): ZombieSensoryConfig {
  const playerSight = Math.max(6, Math.min(48, Math.round(sensory.playerSightRange)));
  const sound = Math.max(playerSight + 4, Math.min(64, Math.round(sensory.soundDetectionRange)));
  const blood = Math.max(sound + 4, Math.min(96, Math.round(sensory.bloodScentRange)));
  const light = Math.max(blood + 6, Math.min(128, Math.round(sensory.lightDetectionRange)));

  return {
    ...sensory,
    lightDetectionRange: light,
    bloodScentRange: blood,
    soundDetectionRange: sound,
    playerSightRange: playerSight,
  };
}

export function computeHordeMetrics(config: HordeConfigState): HordeSummaryMetrics {
  let minWaveCount = 0;
  let maxWaveCount = 0;

  for (const mob of config.mobs) {
    const safeMin = Math.max(0, mob.countMin);
    const safeMax = Math.max(safeMin, mob.countMax);
    if (mob.spawnChance >= 100) {
      minWaveCount += safeMin;
    }
    if (mob.spawnChance > 0) {
      maxWaveCount += safeMax;
    }
  }

  const sensory = config.sensory ?? DEFAULT_SENSORY_CONFIG;
  const sensoryHierarchyValid = isSensoryHierarchyValid(sensory);
  const recommendedHardcoreHordeSize = computeHardcoreRecommendedHordeSize(
    sensory.playerCountForEstimate,
    sensory.hardcoreDayNumber,
    config.hordeMobsSpawnCap
  );

  const cappedMax = Math.min(maxWaveCount, config.hordeMobsSpawnCap);
  const spawnTicksEstimate = Math.ceil(cappedMax / 3);
  const riskWarnings: string[] = [];

  if (!sensoryHierarchyValid) {
    riskWarnings.push(
      'Нарушен порядок дальностей: должно быть строго Свет > Запах крови > Звук > Игрок. Нажмите «Выровнять порядок».'
    );
  }
  if (sensory.bloodScentRange > 96 || sensory.lightDetectionRange > 128) {
    riskWarnings.push(
      'Слишком большой радиус чувств (>100 блоков) создаст лишнюю нагрузку — оптимально 45–64 блока для света и 30–40 для крови.'
    );
  }
  if (config.hordeWavesCanSpawnInCaves) {
    riskWarnings.push(
      'Включён спавн в пещерах (hordeWavesCanSpawnInCaves=true): возможны просадки TPS из-за A*-поиска путей на 600 шагов.'
    );
  }
  if (config.hordeMobsSpawnCap > 80) {
    riskWarnings.push(
      `Лимит hordeMobsSpawnCap (${config.hordeMobsSpawnCap}) выше рекомендуемых 50–75: при длинной осаде возможна нагрузка на AI и коллизии.`
    );
  }
  if (config.distanceMin >= config.distanceMax) {
    riskWarnings.push('distanceMin должен быть меньше distanceMax для корректного выбора радиуса спавна.');
  }
  if (config.mobs.length === 0) {
    riskWarnings.push('Добавьте хотя бы один тип зомби в состав орды.');
  }

  return {
    minWaveCount,
    maxWaveCount,
    recommendedHardcoreHordeSize,
    spawnTicksEstimate,
    sensoryHierarchyValid,
    riskWarnings,
  };
}

/**
 * Generates exact config/undeadnights_horde_mobs_config.json (configVariant: 2)
 * compatible with UndeadNights 2.1.4 (1.21.11-Fabric).
 */
export function generateHordeMobsJson(config: HordeConfigState): string {
  const hordeEntries = config.mobs.map((mob) => ({
    mobId: mob.mobId.trim() || 'undeadnights:horde_zombie',
    spawnChance: Math.max(1, Math.min(100, Math.round(mob.spawnChance))),
    countMin: Math.max(1, Math.round(mob.countMin)),
    countMax: Math.max(Math.max(1, Math.round(mob.countMin)), Math.round(mob.countMax)),
    mobTrackingRange: Math.max(16, Math.round(mob.mobTrackingRange)),
    extraSpawnInfo: mob.extraSpawnInfo.trim() || 'none',
    nbtTags: mob.nbtTags.trim(),
  }));

  const payload = {
    configVariant: 2,
    defaultHordeId: 1,
    internalConfigVersion: 1,
    hordes: [
      {
        hordeName: config.hordeName.trim() || 'Custom Horde',
        dimension: config.dimension.trim() || 'minecraft:overworld',
        horde1: hordeEntries,
      },
    ],
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Generates key fields for config/undeadnights.json5 (MainConfig)
 * plus sensory awareness / hardcore multiplayer parameters.
 */
export function generateMainConfigSnippet(config: HordeConfigState): string {
  const sensory = config.sensory ?? DEFAULT_SENSORY_CONFIG;
  const payload = {
    undeadNightsEnabled: true,
    distanceMin: Math.max(16, Math.round(config.distanceMin)),
    distanceMax: Math.max(Math.max(20, Math.round(config.distanceMin) + 5), Math.round(config.distanceMax)),
    hordeMobsSpawnCap: Math.max(5, Math.round(config.hordeMobsSpawnCap)),
    hordeWavesCanSpawnInWater: config.hordeWavesCanSpawnInWater,
    hordeWavesCanSpawnOnTrees: false,
    hordeWavesCanSpawnInCaves: config.hordeWavesCanSpawnInCaves,
    hordeNightsDisableSleeping: config.hordeNightsDisableSleeping,
    maxHealthHordeZombies: config.maxHealthHordeZombies,
    maxHealthEliteZombies: config.maxHealthEliteZombies,
    maxHealthDemolitionZombies: config.maxHealthDemolitionZombies,
    enableAsynchronousHordeSpawning: false,
    sensoryAwareness: {
      priorityOrder: ['LIGHT', 'BLOOD_SCENT', 'SOUND', 'PLAYER'],
      lightDetectionRange: sensory.lightDetectionRange,
      minLightLevelToAttract: sensory.minLightLevelToAttract,
      switchToBrighterLight: sensory.switchToBrighterLight,
      bloodScentRange: sensory.bloodScentRange,
      bloodTrailDurationSec: sensory.bloodTrailDurationSec,
      soundDetectionRange: sensory.soundDetectionRange,
      playerSightRange: sensory.playerSightRange,
      dayAmbushRange: sensory.dayAmbushRange,
      antiCongaPenaltyEnabled: sensory.antiCongaPenaltyEnabled,
      avoidPlayerGazeFlanking: sensory.avoidPlayerGazeFlanking,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function generateInGameCommands(config: HordeConfigState): string {
  const commands = [
    '# Вызвать орду немедленно (рядом с игроками)',
    '/undeadnights spawn_horde',
    '',
    '# Проверить, что мод загрузил конфиг без ошибок',
    '/undeadnights horde_mobs print_config',
    '',
    config.enableBlockBreaking
      ? `/undeadnights horde_mobs block_breaking enable\n/undeadnights horde_mobs block_breaking set_tier ${Math.max(1, Math.min(4, Math.round(config.blockBreakingTier)))}`
      : '/undeadnights horde_mobs block_breaking disable',
    '',
    '# Очистить всех заспавненных мобов орды при необходимости',
    '/undeadnights horde_mobs remove_all',
  ];
  return commands.join('\n');
}
