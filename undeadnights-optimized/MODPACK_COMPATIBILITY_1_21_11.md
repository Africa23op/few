# Аудит совместимости и адаптации модов из репозитория под Fabric 1.21.11

Проверены все 6 `.jar` модов из вашего репозитория `Africa23op/tyergwerth`:

| Мод (`.jar`) | Целевая версия в `fabric.mod.json` | Статус на `1.21.11` | Что сделано и что делать |
| --- | --- | --- | --- |
| **`UndeadNights-2.1.4-Fabric-mc1.21.11.jar`** | `~1.21.11` (Java 21) | **Совместим (основа)** | Переписан и расширен патчами `undeadnights-optimized/` (20 TPS, сценарий Блоков 1–3, HUD, сенсоры). |
| **`totally_lit-1.2.1-1.21.11.jar`** | `1.21.11` (Loader `>=0.19.0`, `owo-lib >=0.13.0`) | **Совместим (нужен `owo-lib`)** | Обязательно добавьте в `mods/` библиотеку **`owo-lib` (`>= 0.13.0`)** и **Fabric Loader `>= 0.19.0`**. В `ZombieSensoryManager` встроена мгновенная реакция на погасшие факелы `totally_lit:unlit_*`, костры и факел в руках. |
| **`gei_craft-1.0.0-mc1.21.11 (3).jar`** | `>=1.21` (0 миксинов) | **Совместим** | Конфликтов нет. `GearAndLadderHelper` дополнен проверкой `DataComponentTypes.TOOL` / `WEAPON`, чтобы зомби могли подбирать и использовать кастомные предметы. |
| **`coroutil-fabric-1.21.4-1.3.8.jar`** | `~1.21.4` (вшит `fabric-api 0.111.0+1.21.4`) | **НЕ совместим с `1.21.11`** | **Убрать из папки `mods/` на `1.21.11`** — тянет зависимости и миксины `1.21.4`. |
| **`zombieawareness-fabric-1.21.0-1.13.2.jar`** | `1.21.x` (собран под `1.21.0` + требует `coroutil`) | **НЕ совместим с `1.21.11`** | **Убрать из папки `mods/`** — его миксины (`MixinExplosion`, `MixinLivingEntity`, `MixinServerLevel_playSeededSound`) под `1.21.0` и требуют `coroutil`. Все нужные механики (свет, кровь, звуки копания/дверей/сундуков/нотных блоков/взрывов) нативно перенесены в `ZombieSensoryManager` + `ModpackCompatibilityHooks` без `EntityScent`-сущностей. |
| **`cataclysm10-1.0.0 (6).jar`** | `~1.21.4` (`MinecraftClientMixin`, `KeyboardInputMixin`) | **НЕ совместим с `1.21.11`** | **Убрать из папки `mods/`** (при запуске на `1.21.11` упадёт загрузчик). Полезные хардкор-механики из него (**тушение факелов зомби**, **усиленное кровотечение при спринте**, **цепное агро ближайших зомби**) адаптированы в `ZombieSensoryManager` и `PlayerSweepAndBloodMixin`. |

## Почему нельзя просто «поменять цифру версии» в `.jar` от `1.21.0`/`1.21.4`

В Minecraft `1.21.2–1.21.11` изменились внутренние сигнатуры классов Mojang/Yarn (например, `LivingEntity#damage(ServerWorld, DamageSource, float)`, `ServerWorld#createExplosion`, `EntityType#create(..., SpawnReason)` и клиентский HUD `HudElementRegistry`). Простая правка `fabric.mod.json` в `coroutil`, `zombieawareness` или `cataclysm10` приведёт к `MixinApplyError` / `NoSuchMethodError` при старте игры. Чтобы скомпилировать их заново, нужен исходный Gradle-проект и локальная Java 21 — а для вашей сборки на **1.21.11** вся нужная логика уже перенесена в чистый исходный код патчей `UndeadNights`.
