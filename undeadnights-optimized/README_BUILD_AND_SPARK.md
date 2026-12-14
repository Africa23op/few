# Undead Nights 2.1.4 (Fabric 1.21.11) — Оптимизированные патчи, сценарий и сборка

Этот каталог содержит готовые Java-патчи и ресурсы для мода **Undead Nights** (`MC-Mods-Pete/UndeadNights`, ветка `1.21.11-Fabric`, Yarn `1.21.11+build.2`, Java 21) со всеми механиками вашего 4-блочного сценария при сохранении **20 TPS**.

## Что оптимизировано (анти-лаг база)

1. **`mixin/LivingEntityMixin.java`** — серверный троттлинг (раз в 3 тика по `getId`), ноль `Stream`/`Random.create()`, защита от спама `SLOW_FALLING`, парирование щитом и превращение сгоревших на солнце зомби в безоружных скелетов.
2. **`entity/ai/goal/BreakBlockGoal.java`** — `retryCooldownTicks`, `shouldRunEveryTick = false`, совместное пробивание блоков (`CooperativeBreakManager`) и обрушение опор (`StructuralCollapseHelper`).
3. **`mixin/PlayerEntityMixin.java`** — быстрый цикл `caveCheckStageTwo` с ранним выходом без 441 аллокации `BlockPos.Mutable.stream()`.
4. **`effect/LureHordeMobsEffect.java` и `StrongLureHordeMobsEffect.java`** — убран `ForkJoinPool`, сканирование безопасно на главном потоке.
5. **`util/StateSaverAndLoader.java`, `SpawnProcess.java`, `world/spawner/HordeSpawner.java`** — `ConcurrentHashMap`, спавн по очереди `ConcurrentLinkedQueue` (по 3 моба за тик), проверка спавна позади игрока и отключение текстового спама об орде.

---

## Новые модули вашего сценария (Блоки 1, 2.2, 3, 2.1)

- **`ai/ZombieSensoryManager.java`** (порт механик *ZombieAwareness* `1.21.1` → `1.21.11-Fabric` без спавна `EntityScent`-сущностей):
  - Иерархия чувств: **Свет (52 бл.) > Запах крови (34 бл.) > Звук (24 бл.) > Игрок (16 бл.)**.
  - Реагирует на самый яркий свет (если факел/источник света погас — автоматически переключается на другой).
  - Днём зомби молчат и скрываются; атакуют только если игрок подходит вплотную (`<= 5` блоков).
  - Хардкор-формула размера орды от числа игроков с убывающей отдачей и случайной вариативностью волны.
- **`ai/FlankingSteeringHelper.java`** — штраф за ходьбу гуськом («паровозик») и штраф за нахождение в конусе взгляда игрока (зомби обходят с флангов без лишних пересчётов A*).
- **`ai/CooperativeBreakManager.java`** — двери ломаются только толпой (`>= 2` зомби у двери), земля и камень под землёй копаются медленнее игрока с общим прогрессом толпы.
- **`ai/StructuralCollapseHelper.java`** — ограниченный BFS (`MAX_SEARCH_BLOCKS = 220`) при ломании опоры Брутом/Элитником: дерево/стекло рушится сразу, камень осыпается вниз.
- **`ai/RageAndThrowController.java` + `mixin/CreeperThrowMixin.java`** — накопление «Ярости орды» при блокировании пути -> поочерёдные крики у нескольких зомби (`HORDE_SCREAM`) + волна подкреплений; баллистический бросок криперов Брутами (взрыв при касании стены/пола).
- **`ai/GearAndLadderHelper.java`** — подъём по лестницам, подбор кирок (быстрее копают), мечей/топоров (сильнее бьют) и щитов (шанс парировать удар).
- **Спецправила миксинов и датапака**:
  - `mixin/SkeletonNoBowMixin.java` — отключает луки у скелетов (безоружный ближний бой).
  - `mixin/ZombieConversionMixin.java` — 100% превращение жителей в зомби-жителей на любой сложности.
  - `mixin/PlayerSweepAndBloodMixin.java` + `data/minecraft/enchantment/sweeping_edge.json` — убирает «Разящий клинок» (Sweeping Edge) и создаёт след крови при ранении игрока (`< 60% HP`).
  - `client/DayHudOverlay.java` + `UndeadNightsClient.java` — минимальный HUD в левом верхнем углу: **только «День X» и «До дня: MM:SS»**, никаких сообщений о приближении орды.

---

## Звук «Ярости орды» (конвертация в .ogg)

Загруженный вами аудиофайл `public/assets/aistudio/call-of-duty-zombie-yell-meme-sound-effect_ddca29ba.mp3` нужно сконвертировать в `.ogg` (Vorbis) и положить как `src/main/resources/assets/undeadnights/sounds/horde_scream.ogg`:

```bash
mkdir -p src/main/resources/assets/undeadnights/sounds
ffmpeg -y -i public/assets/aistudio/call-of-duty-zombie-yell-meme-sound-effect_ddca29ba.mp3 \
  -c:a libvorbis -q:a 5 src/main/resources/assets/undeadnights/sounds/horde_scream.ogg
```

## Готовый `.jar` (уже скомпилирован под Fabric 1.21.11)

Собранный и перемаппированный мод под **JDK 21 + Gradle 9.2.1 + Fabric Loom 1.14.10** уже лежит по пути:
- `undeadnights-optimized/UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar`
- `/downloads/UndeadNights-2.1.4-Fabric-mc1.21.11-patched.jar` (кнопка скачивания на вкладке **Линия прогресса → Этап 8**)

Если понадобится пересобрать вручную после правок:
```bash
git clone -b 1.21.11-Fabric https://github.com/MC-Mods-Pete/UndeadNights.git
cd UndeadNights
# Скопируйте всю папку src/ из undeadnights-optimized/src/ поверх src/ проекта
./gradlew build
```

Готовый мод появится в `build/libs/UndeadNights-*.jar` (не `-sources.jar`).

## Рекомендуемые моды для сборки Fabric 1.21.11 + проверка Spark

- **Lithium** (`mc1.21.11-0.21.x-fabric`)
- **Moonrise-Fabric** (`1.21.3–1.21.11`, без C2ME/Starlight)
- **FerriteCore** + **EntityCulling** + **Spark**

В игре с правами OP проверьте производительность во время ночной осады:
```text
/spark tps
/spark profiler start --timeout 60
/spark profiler stop
```
Убедитесь, что `MSPT < 50 ms` (стабильные `20 TPS`).
