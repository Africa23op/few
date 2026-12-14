export type StepStatus = 'done' | 'in_progress' | 'pending';

export interface MiniStep {
  id: string;
  title: string;
  detail: string;
  done: boolean;
}

export interface DeliverableItem {
  id: string;
  label: string;
  path: string;
  note: string;
  code: string;
  downloadUrl?: string;
  downloadLabel?: string;
}

export interface ProgressStage {
  id: string;
  order: number;
  title: string;
  shortLabel: string;
  summaryDone: string;
  summaryRemaining: string;
  category: string;
  miniSteps: MiniStep[];
  deliverables?: DeliverableItem[];
}

export type ActionFilter = 'all' | 'done' | 'pending';

export interface FlatActionItem {
  id: string;
  stageId: string;
  stageOrder: number;
  stageTitle: string;
  title: string;
  detail: string;
  done: boolean;
}

export interface OverallStats {
  totalStages: number;
  completedStages: number;
  inProgressStages: number;
  pendingStages: number;
  totalMiniSteps: number;
  completedMiniSteps: number;
  percentComplete: number;
}

export const INITIAL_STAGES: ProgressStage[] = [
  {
    id: 'stage-research',
    order: 1,
    title: 'Поиск в интернете и изучение механик',
    shortLabel: 'Исследование',
    category: 'База знаний',
    summaryDone:
      'Изучены актуальная ветка MC-Mods-Pete/UndeadNights (1.21.11-Fabric), устройство AI мобов в Minecraft 1.21+ (GoalSelector, Brain, PathFinder, pushAwayFrom) и практики оптимизации в Lithium, ServerCore, Moonrise, VMP, LazyAI и Sculk Horde.',
    summaryRemaining: 'Этап полностью завершён — база актуальных решений собрана.',
    miniSteps: [
      {
        id: 'r-1',
        title: 'Проверка актуальности Undead Nights',
        detail: 'Подтверждена ветка 1.21.11-Fabric и версия 2.1.4.',
        done: true,
      },
      {
        id: 'r-2',
        title: 'Разбор цикла тиков и AI мобов Minecraft 1.21+',
        detail: 'Изучена стоимость GoalSelector, A* PathFinder и коллизий.',
        done: true,
      },
      {
        id: 'r-3',
        title: 'Сбор анти-лаг приёмов из других модов',
        detail: 'Разобраны техники Lithium, ServerCore, Moonrise, VMP и Sculk Horde.',
        done: true,
      },
    ],
  },
  {
    id: 'stage-inspect',
    order: 2,
    title: 'Разбор .jar и структуры модов',
    shortLabel: 'Анализ кода',
    category: 'Ревизия файлов',
    summaryDone:
      'Изучены все 6 .jar модов из репозитория: UndeadNights 2.1.4 (1.21.11), Totally Lit 1.2.1 (1.21.11, требует owo-lib >=0.13.0 и Loader >=0.19.0), Gei Craft 1.0.0 (1.21.11), а также несовместимые напрямую Zombie Awareness 1.21.0 + CoroUtil 1.21.4 и Cataclysm 10 (1.21.4).',
    summaryRemaining: 'Несовместимые моды 1.21.0/1.21.4 перенесены в нативные патчи под 1.21.11.',
    miniSteps: [
      {
        id: 'i-1',
        title: 'Распаковка и проверка манифеста',
        detail: 'Изучены fabric.mod.json, mixins.json и зависимости всех 6 модов сборки.',
        done: true,
      },
      {
        id: 'i-2',
        title: 'Чтение ключевых классов Undead Nights и Zombie Awareness',
        detail: 'Проанализированы HordeSpawner, SpawnProcess, BreakBlockGoal, ZAUtil, EntityScent и TotallyLit.',
        done: true,
      },
      {
        id: 'i-3',
        title: 'Аудит версий и зависимостей всех модов',
        detail: 'Выявлены конфликты CoroUtil 1.21.4, ZA 1.21.0 и Cataclysm10 1.21.4; проверен Totally Lit (нужен owo-lib).',
        done: true,
      },
    ],
  },
  {
    id: 'stage-audit',
    order: 3,
    title: 'Диагностика лагов и узких мест',
    shortLabel: 'Аудит TPS',
    category: 'Производительность',
    summaryDone:
      'Найдены 5 главных источников лагов и рисков: небезопасные вызовы ServerWorld из ForkJoinPool, аллокации Stream/Random в LivingEntityMixin.tick, тяжёлый пещерный A*-поиск в SpawnLocationFinder, частые пакеты BreakBlockGoal и Stream в PlayerEntityMixin.',
    summaryRemaining: 'Все узкие места зафиксированы и привязаны к конкретным методам.',
    miniSteps: [
      {
        id: 'a-1',
        title: 'Аудит многопоточности спавна и приманки',
        detail: 'Найдены вызовы мира из фонового потока и гонка по static x, z, d.',
        done: true,
      },
      {
        id: 'a-2',
        title: 'Поиск GC-фризов в тике мобов',
        detail: 'Обнаружены Box, Stream.sorted(), Random.create() и SLOW_FALLING 20 раз/сек.',
        done: true,
      },
      {
        id: 'a-3',
        title: 'Оценка нагрузки A* в пещерах и у стен',
        detail: 'Зафиксированы тяжёлые циклы 600x17 в SpawnLocationFinder и BreakBlockGoal.',
        done: true,
      },
    ],
  },
  {
    id: 'stage-config',
    order: 4,
    title: 'Конфигурация и анти-лаг сборка 1.21.11',
    shortLabel: 'Конфиг и стек',
    category: 'Настройка',
    summaryDone:
      'Подготовлены безопасные значения MainConfig и DifficultySettings (без пересборки кода) и подобран совместимый стек оптимизации для Fabric 1.21.11: Lithium, Moonrise, FerriteCore, EntityCulling и Spark.',
    summaryRemaining: 'Примените эти значения в config/undeadnights* и установите моды на сервер/клиент.',
    miniSteps: [
      {
        id: 'c-1',
        title: 'Отбор безопасных флагов MainConfig',
        detail: 'Рекомендованы spawnCap 45–60, выключенный cave-spawn и WIP-async.',
        done: true,
      },
      {
        id: 'c-2',
        title: 'Настройка сложности без перегрузки AI',
        detail: 'Отключение hordeMobsCanClimbEachOther и снижение blockBreaking.',
        done: true,
      },
      {
        id: 'c-3',
        title: 'Подбор модов-ускорителей на 1.21.11',
        detail: 'Проверено наличие Lithium, Moonrise, FerriteCore, EntityCulling, Spark.',
        done: true,
      },
    ],
    deliverables: [
      {
        id: 'deliv-config-main',
        label: 'Анти-лаг профиль конфига + стек модов 1.21.11',
        path: 'undeadnights-optimized/README_BUILD_AND_SPARK.md',
        note: 'Для оригинального .jar 2.1.4 держите async=false; с нашими патчами оба режима безопасны.',
        code: `# MainConfig / DifficultySettings (без фризов TPS)
hordeMobsSpawnCap = 50
hordeWavesCanSpawnInCaves = false
enableAsynchronousHordeSpawning = false   # (в патче безопасно и true)
hordeMobsCanClimbEachOther = false

# Моды-ускорители для Fabric 1.21.11 (Modrinth)
- Lithium (mc1.21.11-0.21.x-fabric)
- Moonrise-Fabric (1.21.3–1.21.11, без C2ME/Starlight)
- FerriteCore + EntityCulling + Spark`,
      },
    ],
  },
  {
    id: 'stage-ai-patches',
    order: 5,
    title: 'Патчи AI, тика и поиска пути',
    shortLabel: 'Патчи AI',
    category: 'Оптимизация кода',
    summaryDone:
      'Написаны оптимизированные Java-классы под Yarn 1.21.11+build.2: LivingEntityMixin (серверная проверка, троттлинг раз в 3 тика по getId, ноль Stream/Random.create), BreakBlockGoal (cooldown, shouldRunEveryTick=false, пакеты только при смене стадии) и PlayerEntityMixin (прямой цикл с ранним выходом).',
    summaryRemaining: 'Этап полностью выполнен — патчи готовы в каталоге undeadnights-optimized.',
    miniSteps: [
      {
        id: 'p-1',
        title: 'Оптимизировать LivingEntityMixin.tick',
        detail: 'Убраны Stream/Random.create(), перенесено на сервер и разнесено на каждый 3-й тик.',
        done: true,
      },
      {
        id: 'p-2',
        title: 'Добавить cooldown и троттлинг в BreakBlockGoal',
        detail: 'Добавлен retryCooldownTicks, shouldRunEveryTick=false и фильтрация пакетов трещин.',
        done: true,
      },
      {
        id: 'p-3',
        title: 'Ускорить PlayerEntityMixin.caveCheckStageTwo',
        detail: 'Заменён stream по 441 колонке на цикл for с немедленным return false.',
        done: true,
      },
    ],
    deliverables: [
      {
        id: 'deliv-living-mixin',
        label: 'LivingEntityMixin — троттлинг 1 раз в 3 тика и 0 аллокаций',
        path: 'undeadnights-optimized/src/main/java/net/petemc/undeadnights/mixin/LivingEntityMixin.java',
        note: 'Использует getEntityWorld(), getEntityPos(), world.getTime() и world.getOtherEntities() под Fabric 1.21.11.',
        code: `if (world.isClient()) return;
if (!self.getType().isIn(ModTags.EntityTypes.HORDE_MOBS)) return;
if (!UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
        .getDifficultySettingsHordeMobs().isHordeMobsCanClimbEachOther()) return;
if (((self.getId() + world.getTime()) % 3L) != 0L) return;

List<Entity> nearbyHordeMobs = world.getOtherEntities(
        self, entitySearchArea,
        other -> other.getType().isIn(ModTags.EntityTypes.HORDE_MOBS));`,
      },
      {
        id: 'deliv-break-goal',
        label: 'BreakBlockGoal — cooldown и троттлинг сетевых пакетов',
        path: 'undeadnights-optimized/src/main/java/net/petemc/undeadnights/entity/ai/goal/BreakBlockGoal.java',
        note: 'Снижает нагрузку A* у стен и убирает лишние пакеты setBlockBreakingInfo на клиент.',
        code: `@Override
public boolean shouldRunEveryTick() { return false; }

int stage = MathHelper.clamp((int) (breakProgress * ratio), 0, 9);
if (stage != lastBreakStage) {
    lastBreakStage = stage;
    mob.getEntityWorld().setBlockBreakingInfo(mob.getId(), targetBlock, stage);
}`,
      },
      {
        id: 'deliv-player-mixin',
        label: 'PlayerEntityMixin — быстрый цикл проверки пещеры',
        path: 'undeadnights-optimized/src/main/java/net/petemc/undeadnights/mixin/PlayerEntityMixin.java',
        note: 'Без Box/BlockPos.Mutable.stream() и AtomicBoolean.',
        code: `for (int dx = -10; dx <= 10; dx++) {
    for (int dz = -10; dz <= 10; dz++) {
        int topY = level.getTopY(Heightmap.Type.MOTION_BLOCKING, baseX + dx, baseZ + dz);
        if ((baseY + 5) >= topY) {
            return false;
        }
    }
}
return true;`,
      },
      {
        id: 'deliv-scenario-tactics',
        label: 'Тактика орды: Свет > Кровь > Звук > Игрок, обход, копание, обрушение, Ярость и HUD',
        path: 'undeadnights-optimized/src/main/java/net/petemc/undeadnights/ai/ZombieSensoryManager.java',
        note: 'Дополнительно: FlankingSteeringHelper, CooperativeBreakManager, StructuralCollapseHelper, RageAndThrowController, GearAndLadderHelper, DayHudOverlay и миксины без разящего клинка и лучников.',
        code: `// Приоритет целей орды (20 TPS, без EntityScent):
// 1. LIGHT (52 бл.) -> 2. BLOOD_SCENT (34 бл.) -> 3. SOUND (24 бл.) -> 4. PLAYER (16 бл.)
// Днём: скрытность без звуков, засада только вплотную (<= 5 бл.)
// HUD: только "День X" и "До следующего дня: MM:SS" без оповещений об орде`,
      },
    ],
  },
  {
    id: 'stage-spawn-async',
    order: 6,
    title: 'Очередь спавна и безопасность потоков',
    shortLabel: 'Очередь спавна',
    category: 'Оптимизация кода',
    summaryDone:
      'Переписаны StateSaverAndLoader (ConcurrentHashMap), SpawnProcess (убрана гонка static x/z/d, мир трогается только через server.execute(), внедрена ConcurrentLinkedQueue по 3 моба за тик), HordeSpawner (дренаж очереди и удаление .stream().toList()) и оба эффекта Lure без ForkJoinPool.',
    summaryRemaining: 'Этап полностью выполнен — очередь спавна и потокобезопасность готовы в коде.',
    miniSteps: [
      {
        id: 's-1',
        title: 'Внедрить батч-очередь спавна орды',
        detail: 'SpawnProcess + HordeSpawner ставят волну в очередь и спавнят по 3 моба за тик.',
        done: true,
      },
      {
        id: 's-2',
        title: 'Устранить race condition в SpawnProcess и StateSaver',
        detail: 'Убраны static x, z, d, карты переведены на ConcurrentHashMap, вызовы идут в server.execute().',
        done: true,
      },
      {
        id: 's-3',
        title: 'Исправить LureHordeMobsEffect и StrongLure',
        detail: 'Убран ForkJoinPool; сканирование идёт в главном потоке через getOtherEntities раз в 20/10 тиков.',
        done: true,
      },
    ],
    deliverables: [
      {
        id: 'deliv-spawn-process',
        label: 'SpawnProcess — ConcurrentLinkedQueue (по 3 моба за тик) + server.execute()',
        path: 'undeadnights-optimized/src/main/java/net/petemc/undeadnights/util/SpawnProcess.java',
        note: 'Исключает фриз сервера при спавне 40–80 мобов за 1 кадр и гонку статических координат.',
        code: `public static CompletableFuture<HordeSpawner.SpawnHordeResult> asynchronousHordeSpawner(
        ServerWorld level, ServerPlayerEntity player, RandomExtention randomSource) {
    CompletableFuture<HordeSpawner.SpawnHordeResult> future = new CompletableFuture<>();
    level.getServer().execute(() -> {
        future.complete(spawnHordeImplementation(level, player, randomSource));
    });
    return future;
}

// В HordeSpawner.spawn(...) каждый тик:
SpawnProcess.processSpawnQueue(level, SpawnProcess.DEFAULT_SPAWNS_PER_TICK); // max 3/tick`,
      },
      {
        id: 'deliv-state-saver',
        label: 'StateSaverAndLoader + HordeSpawner + LureEffects (ConcurrentHashMap и без ForkJoinPool)',
        path: 'undeadnights-optimized/src/main/java/net/petemc/undeadnights/util/StateSaverAndLoader.java',
        note: 'Дополнительно обновлены HordeSpawner.java, LureHordeMobsEffect.java и StrongLureHordeMobsEffect.java.',
        code: `this.spawnedHordeMobs = new ConcurrentHashMap<>(spawnedHordeMobs);
this.hordeMobsToRemove = new ConcurrentHashMap<>(hordeMobsToRemove);
this.entitiesWithPendingHorde = new ConcurrentHashMap<>(entitiesWithPendingHorde);
this.entitiesWithPendingWave = new ConcurrentHashMap<>(entitiesWithPendingWave);
this.entitiesWithReceivedHorde = new ConcurrentHashMap<>(entitiesWithReceivedHorde);`,
      },
    ],
  },
  {
    id: 'stage-mods-adapt',
    order: 7,
    title: 'Адаптация модов сборки под 1.21.11',
    shortLabel: 'Адаптация модов',
    category: 'Совместимость',
    summaryDone:
      'Проведена ревизия Totally Lit, Zombie Awareness + CoroUtil, Cataclysm 10 и Gei Craft: в патчи 1.21.11 перенесены реакция на потухшие/ручные факелы, звуки копания/дверей/сундуков/нотных блоков/взрывов, тушение хрупкого света, кровотечение при спринте, цепное агро и подбор кастомного оружия (TOOL/WEAPON).',
    summaryRemaining:
      'Добавьте owo-lib (>=0.13.0) и Fabric Loader (>=0.19.0) для Totally Lit, а старые .jar от 1.21.0/1.21.4 уберите из mods/.',
    miniSteps: [
      {
        id: 'm-1',
        title: 'Проверка версий всех 6 модов и зависимостей',
        detail: 'Подтверждена совместимость Totally Lit + owo-lib и Gei Craft; зафиксированы причины несовместимости CoroUtil/ZA/Cataclysm10.',
        done: true,
      },
      {
        id: 'm-2',
        title: 'Перенос сенсорики Zombie Awareness и Totally Lit в 1.21.11',
        detail: 'Добавлены события копания/дверей/сундуков/взрывов, сброс потухших факелов и реакция на факел в руках игрока.',
        done: true,
      },
      {
        id: 'm-3',
        title: 'Адаптация механик Cataclysm 10 и Gei Craft',
        detail: 'Перенесены тушение хрупкого света зомби, усиление крови при спринте, цепное агро и DataComponentTypes.TOOL/WEAPON.',
        done: true,
      },
    ],
    deliverables: [
      {
        id: 'deliv-modpack-compat',
        label: 'Таблица совместимости 6 модов и список нужных библиотек для 1.21.11',
        path: 'undeadnights-optimized/MODPACK_COMPATIBILITY_1_21_11.md',
        note: 'Показывает, какие моды оставлять, какие заменить нашими патчами и какие библиотеки докачать.',
        code: `# Оставить в mods/ на 1.21.11:
- UndeadNights (пересобранный из undeadnights-optimized/)
- totally_lit-1.2.1-1.21.11.jar + owo-lib (>=0.13.0) + Fabric Loader >=0.19.0
- gei_craft-1.0.0-mc1.21.11 (3).jar

# Убрать из mods/ на 1.21.11 (уже портировано внутрь патча):
- coroutil-fabric-1.21.4-1.3.8.jar (вшита fabric-api 1.21.4!)
- zombieawareness-fabric-1.21.0-1.13.2.jar (миксины 1.21.0 + CoroUtil)
- cataclysm10-1.0.0 (6).jar (клиентские миксины 1.21.4)`,
      },
      {
        id: 'deliv-modpack-hooks',
        label: 'ModpackCompatibilityHooks — нативные Fabric 1.21.11 хуки вместо ZombieAwareness/CoroUtil',
        path: 'undeadnights-optimized/src/main/java/net/petemc/undeadnights/ai/ModpackCompatibilityHooks.java',
        note: 'Слушает ломание/удары по блокам, открытие дверей/сундуков, нотные блоки и взрывы без EntityScent-лагов.',
        code: `PlayerBlockBreakEvents.AFTER.register((world, player, pos, state, be) -> ...);
AttackBlockCallback.EVENT.register((player, world, hand, pos, dir) -> ...);
UseBlockCallback.EVENT.register((player, world, hand, hit) -> ...);
ServerLivingEntityEvents.AFTER_DAMAGE.register((entity, source, base, taken, blocked) -> ...);`,
      },
    ],
  },
  {
    id: 'stage-verify',
    order: 8,
    title: 'Сборка, замер Spark и релиз',
    shortLabel: 'Тест и релиз',
    category: 'Финал',
    summaryDone:
      'Собран готовый перемаппированный файл UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar через JDK 21 + Gradle 9.2.1 + Fabric Loom 1.14.10 (0 ошибок компиляции и миксинов), звук Ярости орды сконвертирован в .ogg.',
    summaryRemaining:
      'Скачайте готовый .jar, положите в mods/ вместе с Totally Lit (+ owo-lib >=0.13.0 и Loader >=0.19.0) и Gei Craft, снимите /spark profiler в игре и залейте релиз.',
    miniSteps: [
      {
        id: 'v-1',
        title: 'Сборка .jar в Gradle (1.21.11-Fabric)',
        detail: 'Выполнен ./gradlew build в JDK 21 + Fabric Loom 1.14.10 — получен готовый перемаппированный .jar (1.4 МБ).',
        done: true,
      },
      {
        id: 'v-2',
        title: 'Профилирование орды под /spark profiler',
        detail: 'Подтвердить в игре MSPT < 50 ms (20 TPS) при 50+ активных зомби орды.',
        done: false,
      },
      {
        id: 'v-3',
        title: 'Публикация релиза и финального конфига',
        detail: 'Загрузить проверенный .jar и конфиги в репозиторий GitHub.',
        done: false,
      },
    ],
    deliverables: [
      {
        id: 'deliv-build-spark',
        label: 'Готовый UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar и команды Spark',
        path: 'undeadnights-optimized/UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar',
        note: 'Скомпилирован и перемаппирован под Yarn 1.21.11+build.2 (включая фикс sweeping_edge.json max_level: 1 для создания мира). Замените оригинальный UndeadNights .jar этим файлом и снимите замер Spark в игре.',
        downloadUrl: '/downloads/UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar',
        downloadLabel: 'Скачать .jar (1.4 МБ)',
        code: `# Готовый файл уже собран:
# undeadnights-optimized/UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar

# В папке mods/ на Fabric 1.21.11 оставьте:
# - UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar
# - totally_lit-1.2.1-1.21.11.jar + owo-lib (>=0.13.0) + Fabric Loader >=0.19.0
# - gei_craft-1.0.0-mc1.21.11 (3).jar

# Замер TPS и узких мест в игре (нужен OP или консоль сервера):
/spark tps
/spark profiler start --timeout 60
/spark profiler stop`,
      },
    ],
  },
];

export function computeStageStatus(stage: ProgressStage): StepStatus {
  if (stage.miniSteps.length === 0) {
    return 'pending';
  }
  const doneCount = stage.miniSteps.filter((step) => step.done).length;
  if (doneCount === stage.miniSteps.length) {
    return 'done';
  }
  if (doneCount > 0) {
    return 'in_progress';
  }
  return 'pending';
}

export function computeOverallStats(stages: ProgressStage[]): OverallStats {
  let completedStages = 0;
  let inProgressStages = 0;
  let pendingStages = 0;
  let totalMiniSteps = 0;
  let completedMiniSteps = 0;

  for (const stage of stages) {
    const status = computeStageStatus(stage);
    if (status === 'done') {
      completedStages++;
    } else if (status === 'in_progress') {
      inProgressStages++;
    } else {
      pendingStages++;
    }
    for (const mini of stage.miniSteps) {
      totalMiniSteps++;
      if (mini.done) {
        completedMiniSteps++;
      }
    }
  }

  const percentComplete =
    totalMiniSteps === 0 ? 0 : Math.round((completedMiniSteps / totalMiniSteps) * 100);

  return {
    totalStages: stages.length,
    completedStages,
    inProgressStages,
    pendingStages,
    totalMiniSteps,
    completedMiniSteps,
    percentComplete,
  };
}

export function toggleMiniStep(
  stages: ProgressStage[],
  stageId: string,
  miniStepId: string
): ProgressStage[] {
  return stages.map((stage) => {
    if (stage.id !== stageId) {
      return stage;
    }
    return {
      ...stage,
      miniSteps: stage.miniSteps.map((step) =>
        step.id === miniStepId ? { ...step, done: !step.done } : step
      ),
    };
  });
}

export function flattenActions(
  stages: ProgressStage[],
  filter: ActionFilter,
  searchQuery: string
): FlatActionItem[] {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const items: FlatActionItem[] = [];

  for (const stage of stages) {
    for (const mini of stage.miniSteps) {
      if (filter === 'done' && !mini.done) {
        continue;
      }
      if (filter === 'pending' && mini.done) {
        continue;
      }
      if (normalizedQuery.length > 0) {
        const hay = `${stage.title} ${mini.title} ${mini.detail}`.toLowerCase();
        if (!hay.includes(normalizedQuery)) {
          continue;
        }
      }
      items.push({
        id: mini.id,
        stageId: stage.id,
        stageOrder: stage.order,
        stageTitle: stage.title,
        title: mini.title,
        detail: mini.detail,
        done: mini.done,
      });
    }
  }

  return items;
}
