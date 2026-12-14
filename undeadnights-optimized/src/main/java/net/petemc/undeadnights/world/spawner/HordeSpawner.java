package net.petemc.undeadnights.world.spawner;

import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.World;
import net.minecraft.world.spawner.SpecialSpawner;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.util.math.Box;
import net.petemc.undeadnights.UndeadNights;
import net.petemc.undeadnights.ai.CooperativeBreakManager;
import net.petemc.undeadnights.ai.RageAndThrowController;
import net.petemc.undeadnights.ai.ZombieSensoryManager;
import net.petemc.undeadnights.command.SpawnHordeCommand;
import net.petemc.undeadnights.config.HordeConfig;
import net.petemc.undeadnights.config.MainConfig;
import net.petemc.undeadnights.effect.ModEffects;
import net.petemc.undeadnights.util.ModTags;
import net.petemc.undeadnights.util.RandomExtention;
import net.petemc.undeadnights.util.SpawnLocationFinder;
import net.petemc.undeadnights.util.SpawnProcess;

import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentHashMap;

public class HordeSpawner implements SpecialSpawner {
    public static boolean invalidHordeMobEntry = false;
    public static int hordeIdFromHordesConfig = 1;

    public Map<UUID, HordeSpawnTask> hordeSpawningPerPlayer = new ConcurrentHashMap<>();

    public static int bossHordeTime;

    public enum SpawnHordeResult {
        DONE,
        NOT_DONE_YET,
        FAILED;
    }

    public static class HordeSpawnTask {
        public CompletableFuture<SpawnHordeResult> futureResult;
        public int tries = 0;

        public HordeSpawnTask(CompletableFuture<SpawnHordeResult> futureResult, int tries) {
            this.futureResult = futureResult;
            this.tries = tries;
        }
    }

    public SpawnHordeResult spawnHorde(ServerWorld level, ServerPlayerEntity player, RandomExtention randomSource) {
        if (MainConfig.getEnableAsynchronousHordeSpawning()) {
            if (!hordeSpawningPerPlayer.containsKey(player.getUuid())) {
                hordeSpawningPerPlayer.put(player.getUuid(),
                        new HordeSpawnTask(SpawnProcess.asynchronousHordeSpawner(level, player, randomSource), 10));
                if (MainConfig.getPrintDebugMessages()) {
                    player.sendMessage(Text.literal("[DEBUG] Finding horde spawn location (queued)...").formatted(Formatting.DARK_AQUA));
                    UndeadNights.LOGGER.info("Scheduled horde spawning calculation for player {} at {}", player.getName().getString(), player.getBlockPos());
                }
            }
            HordeSpawnTask existingHordeSpawnTask = hordeSpawningPerPlayer.get(player.getUuid());
            CompletableFuture<SpawnHordeResult> existingFutureSpawnHorde = existingHordeSpawnTask != null ? existingHordeSpawnTask.futureResult : null;
            if (existingFutureSpawnHorde != null && existingFutureSpawnHorde.isDone()) {
                SpawnHordeResult result = SpawnHordeResult.FAILED;
                try {
                    result = existingFutureSpawnHorde.get();
                } catch (Exception e) {
                    UndeadNights.LOGGER.warn("Spawning horde for player {} failed!", player.getName().getString());
                }
                if (result == SpawnHordeResult.DONE) {
                    hordeSpawningPerPlayer.remove(player.getUuid());
                    return result;
                }
                if (existingHordeSpawnTask.tries > 0) {
                    existingHordeSpawnTask.tries--;
                    return SpawnHordeResult.NOT_DONE_YET;
                } else {
                    hordeSpawningPerPlayer.remove(player.getUuid());
                    return SpawnHordeResult.FAILED;
                }
            }
        } else {
            return SpawnProcess.synchronousHordeSpawner(level, player, randomSource);
        }
        return SpawnHordeResult.NOT_DONE_YET;
    }

    @Override
    public void spawn(ServerWorld level, boolean spawnMonsters) {
        if (level.isClient()) {
            return;
        }

        if (!MainConfig.getUndeadNightsEnabled()) {
            return;
        }

        if (!spawnMonsters && !MainConfig.getIgnoreDoMobSpawningGamerule()) {
            return;
        }

        if (!(level.getRegistryKey() == World.OVERWORLD)) {
            return;
        }

        if (UndeadNights.serverState == null) {
            return;
        }

        // Drain batched horde mob spawns every tick (max 3 per tick) to avoid frame/tick spikes
        SpawnProcess.processSpawnQueue(level, SpawnProcess.DEFAULT_SPAWNS_PER_TICK);
        ZombieSensoryManager.cleanupExpired(level.getTime());
        CooperativeBreakManager.cleanupStale(level.getTime());

        if ((level.getTime() % 20L) == 0L && level.isNight()) {
            int dayNum = (int) (level.getTimeOfDay() / 24000L) + 1;
            for (ServerPlayerEntity player : level.getPlayers(LivingEntity::isAlive)) {
                Box area = player.getBoundingBox().expand(32.0D);
                List<MobEntity> nearbyHordes = level.getEntitiesByClass(
                        MobEntity.class,
                        area,
                        m -> m.isAlive() && m.getType().isIn(ModTags.EntityTypes.HORDE_MOBS)
                );
                if (RageAndThrowController.tickHordeRage(level, player, nearbyHordes, dayNum)) {
                    UndeadNights.serverState.entitiesWithPendingHorde.put(player.getUuid(), player.getUuid().toString());
                    UndeadNights.serverState.entitiesWithReceivedHorde.remove(player.getUuid());
                }
            }
        }

        long normalizedTimeOfDay = level.getTimeOfDay() - ((level.getTimeOfDay() / 24000L) * 24000);
        if (UndeadNights.serverState.getPrevNormalizedTimeOfDay() == normalizedTimeOfDay) {
            return;
        }
        UndeadNights.serverState.setNightIsStarting((UndeadNights.serverState.getPrevNormalizedTimeOfDay() < 12000L) && (normalizedTimeOfDay >= 12000L));
        UndeadNights.serverState.setPrevNormalizedTimeOfDay(normalizedTimeOfDay);

        boolean itIsNight = normalizedTimeOfDay >= 12000 && normalizedTimeOfDay < 22500;
        boolean allDayLong = (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getAllDayLongHordeNights() && UndeadNights.serverState.getHordeNight() && (normalizedTimeOfDay >= 22500 || normalizedTimeOfDay < 11000));

        final RandomExtention randomSource = new RandomExtention();
        int randomValue = 0;

        boolean withinBossHordeTime = false;
        if (UndeadNights.serverState.getHordeNight()) {
            if (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getAllDayLongHordeNights()) {
                withinBossHordeTime = (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getBossHordeEnabled() &&
                        (normalizedTimeOfDay >= 9800 && normalizedTimeOfDay < 11000));
            } else {
                withinBossHordeTime = (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getBossHordeEnabled() &&
                        (normalizedTimeOfDay >= 21300 && normalizedTimeOfDay < 22500));
            }
            if ((withinBossHordeTime) && !UndeadNights.serverState.isSpawnBossHorde()) {
                if (bossHordeTime <= normalizedTimeOfDay) {
                    UndeadNights.serverState.setSpawnBossHorde(true);
                    List<ServerPlayerEntity> players = level.getPlayers(LivingEntity::isAlive);
                    if (!players.isEmpty()) {
                        Collections.shuffle(players);
                        randomValue = randomSource.nextInt(players.size());
                        ServerPlayerEntity player = players.get(randomValue);

                        UndeadNights.serverState.entitiesWithPendingHorde.put(player.getUuid(), player.getUuid().toString());
                        UndeadNights.serverState.entitiesWithPendingWave.put(player.getUuid(), player.getUuid().toString());
                        UndeadNights.serverState.entitiesWithReceivedHorde.remove(player.getUuid());
                        if (MainConfig.getPrintDebugMessages()) {
                            UndeadNights.LOGGER.info("Boss Horde Wave is spawning, NormalizedTimeOfDay: {}, BossHordeTime: {}", normalizedTimeOfDay, bossHordeTime);
                        }
                    }
                }
            }
        }

        // Process pending horde spawns per player without Stream allocations
        if (!UndeadNights.serverState.entitiesWithPendingHorde.isEmpty()) {
            for (UUID playerUuid : UndeadNights.serverState.entitiesWithPendingHorde.keySet()) {
                if (!UndeadNights.serverState.entitiesWithReceivedHorde.containsKey(playerUuid)) {
                    Entity entity = level.getEntity(playerUuid);
                    if (entity instanceof ServerPlayerEntity serverPlayer) {
                        if (MainConfig.getPrintDebugMessages()) {
                            UndeadNights.LOGGER.info("Processing pending horde spawn for player {}.", serverPlayer.getName().getString());
                        }
                        SpawnHordeResult result = spawnHorde(level, serverPlayer, randomSource);
                        if ((result == SpawnHordeResult.FAILED) || (result == SpawnHordeResult.DONE)) {
                            if (result == SpawnHordeResult.DONE && MainConfig.getPrintDebugMessages()) {
                                UndeadNights.LOGGER.info("Spawning horde for player {} succeeded.", serverPlayer.getName().getString());
                            }
                            UndeadNights.serverState.entitiesWithPendingHorde.remove(playerUuid);
                            UndeadNights.serverState.entitiesWithReceivedHorde.put(playerUuid, playerUuid.toString());
                            if (result == SpawnHordeResult.FAILED) {
                                UndeadNights.LOGGER.info("Spawning horde for player {} failed.", serverPlayer.getName().getString());
                                if (SpawnHordeCommand.spawnHordeByCommand) {
                                    serverPlayer.sendMessage(Text.translatable("message.undeadnights.command_spawn_horde_failed"));
                                    SpawnHordeCommand.spawnHordeByCommand = false;
                                }
                            }
                        }
                    }
                }
            }
        }

        // Clean up players that lost the Lure Horde effect without Stream allocations
        if (!UndeadNights.serverState.entitiesWithReceivedHorde.isEmpty()) {
            for (UUID playerUuid : UndeadNights.serverState.entitiesWithReceivedHorde.keySet()) {
                Entity entity = level.getEntity(playerUuid);
                if (entity instanceof ServerPlayerEntity serverPlayer) {
                    if (!serverPlayer.hasStatusEffect(ModEffects.LURE_HORDE) && !serverPlayer.hasStatusEffect(ModEffects.STRONG_LURE_HORDE)) {
                        UndeadNights.serverState.entitiesWithReceivedHorde.remove(playerUuid);
                    }
                }
            }
        }

        if (itIsNight || allDayLong) {
            UndeadNights.serverState.setPerformDifficultySwitchCheck(true);
            if (UndeadNights.serverState.getRespawnZombies() && UndeadNights.serverState.getHordeNight() &&
                    UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().isSpawnAdditionalWaves()) {
                if ((UndeadNights.serverState.getTickCounter() > 0) && !UndeadNights.serverState.isSpawnBossHorde()) {
                    UndeadNights.serverState.setTickCounter(UndeadNights.serverState.getTickCounter() - 1);
                    return;
                } else {
                    UndeadNights.serverState.setTickCounter(UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getCooldownBetweenWaves() * 20);
                }

                if (!UndeadNights.serverState.isSpawnBossHorde() && !withinBossHordeTime) {
                    randomValue = randomSource.nextIntBetweenInclusive(1, 100);
                    if (randomValue > (100 - UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getChanceForAdditionalWave())) {
                        if (MainConfig.getPrintDebugMessages()) {
                            UndeadNights.LOGGER.info("New Wave, randomValue was: {}", randomValue);
                        }
                        UndeadNights.serverState.setSpawnZombies(true);
                        UndeadNights.serverState.setRespawnZombies(false);
                    } else {
                        if (MainConfig.getPrintDebugMessages()) {
                            UndeadNights.LOGGER.info("RandomValue: {}", randomValue);
                        }
                        return;
                    }
                }
            }

            if ((UndeadNights.serverState.getNightIsStarting() && (UndeadNights.serverState.getDaysCounter() >= 1))) {
                if (UndeadNights.serverState.getGracePeriod() > 0) {
                    UndeadNights.serverState.setGracePeriod(UndeadNights.serverState.getGracePeriod() - 1);
                    if (UndeadNights.serverState.getGracePeriod() == 0) {
                        UndeadNights.serverState.setDaysCounter(1);
                    } else {
                        return;
                    }
                }
                UndeadNights.serverState.setDaysCounter(UndeadNights.serverState.getDaysCounter() - 1);
                if (MainConfig.getPrintDebugMessages()) {
                    UndeadNights.LOGGER.info("Night is coming, NormalizedTimeOfDay: {}, TimeOfDay: {}, DaysCounter: {}, GameTime: {}, GameTimeDays: {}", normalizedTimeOfDay, level.getTimeOfDay(), UndeadNights.serverState.getDaysCounter(), level.getTimeOfDay(), (level.getTimeOfDay() / 24000));
                }
            }

            if (UndeadNights.serverState.getDaysCounter() > 0 && !UndeadNights.serverState.getHordeNight() && !UndeadNights.serverState.isSpawnBossHorde()) {
                if (UndeadNights.serverState.getTryToSpawnRandomHorde()) {
                    if (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().isEnableRandomHordes() &&
                            (UndeadNights.globalSpawnCounter < MainConfig.getHordeMobsSpawnCap())) {
                        randomValue = randomSource.nextIntBetweenInclusive(1, 100);
                        if ((randomValue > (100 - UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getChanceForRandomHorde()))) {
                            for (ServerPlayerEntity player : level.getPlayers(LivingEntity::isAlive)) {
                                if (spawnHorde(level, player, randomSource) == SpawnHordeResult.FAILED) {
                                    break;
                                }
                                if (MainConfig.getPrintDebugMessages()) {
                                    UndeadNights.LOGGER.info("A random horde has spawned!");
                                }
                            }
                        }
                    }
                    UndeadNights.serverState.setTryToSpawnRandomHorde(false);
                }

                if ((MainConfig.getHordeZombiesSpawnNaturally() && (UndeadNights.globalSpawnCounter < MainConfig.getHordeMobsSpawnCap())) && !UndeadNights.serverState.isSpawnBossHorde()) {
                    if (UndeadNights.serverState.getTickCounter() > 0) {
                        UndeadNights.serverState.setTickCounter(UndeadNights.serverState.getTickCounter() - 1);
                        return;
                    } else {
                        UndeadNights.serverState.setTickCounter(5 * 20);
                    }
                    if (!(randomSource.nextFloat() < 0.03F)) {
                        return;
                    }
                    for (ServerPlayerEntity player : level.getPlayers(LivingEntity::isAlive)) {
                        BlockPos pos = SpawnLocationFinder.getBlockPosWithDistance(player.getBlockPos(), level, MainConfig.getDistanceMin(), MainConfig.getDistanceMax());
                        if (!SpawnLocationFinder.checkSpawnLocation(level, pos.getX(), pos.getY() - 1, pos.getZ())) {
                            return;
                        } else {
                            SpawnProcess.spawnHordeMob(level, randomSource, pos, player, new HordeConfig.MobSpawnData("undeadnights:horde_zombie", 100, 0, 0, UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeMobs().getHordeMobsTrackingRange(), "none", ""));
                            if (MainConfig.getPrintDebugMessages()) {
                                UndeadNights.LOGGER.info("A stray horde zombie spawned!");
                            }
                        }
                    }
                }
                return;
            }

            if (UndeadNights.serverState.getNightIsStarting()) {
                randomValue = randomSource.nextIntBetweenInclusive(1, 100);
                if (!(randomValue > (100 - UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getChanceForHordeNight()))) {
                    return;
                } else {
                    UndeadNights.serverState.setIsNaturalSpawningOk(true);
                    UndeadNights.serverState.setHordeNight(true);
                    UndeadNights.serverState.setSpawnZombies(true);
                    UndeadNights.serverState.setFirstWaveHasSpawned(false);
                    if (MainConfig.getPrintDebugMessages()) {
                        UndeadNights.LOGGER.info("The coming night is a Horde Night, HordeNight: {}", UndeadNights.serverState.getHordeNight());
                    }
                }
            }

            if (UndeadNights.serverState.getSpawnZombies() && UndeadNights.serverState.getHordeNight() && (normalizedTimeOfDay >= 12542 || allDayLong)) {
                if ((UndeadNights.serverState.getHordesCounter() != 0) && !UndeadNights.serverState.isSpawnBossHorde()) {
                    if ((UndeadNights.serverState.getHordesCounter() - 1) == 0) {
                        return;
                    }
                }

                if (UndeadNights.serverState.isSpawnBossHorde()) {
                    return;
                }

                int playerWithHordes = UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getNumberOfPlayersToGetHordePerHordeEvent();
                boolean allPlayersGetHordes = (playerWithHordes == 0);
                List<ServerPlayerEntity> players = level.getPlayers(LivingEntity::isAlive);
                Collections.shuffle(players);
                for (ServerPlayerEntity player : players) {
                    if (!allPlayersGetHordes) {
                        if (playerWithHordes == 0) {
                            break;
                        }
                        playerWithHordes--;
                    }
                    UndeadNights.serverState.entitiesWithPendingHorde.put(player.getUuid(), player.getUuid().toString());
                    UndeadNights.serverState.entitiesWithPendingWave.put(player.getUuid(), player.getUuid().toString());
                    UndeadNights.serverState.entitiesWithReceivedHorde.remove(player.getUuid());
                    UndeadNights.serverState.setFirstWaveHasSpawned(true);
                }
                UndeadNights.serverState.setHordesCounter(UndeadNights.serverState.getHordesCounter() - 1);

                if (!UndeadNights.serverState.getFirstWaveHasSpawned()) {
                    UndeadNights.serverState.setTickCounter(10 * 20);
                } else {
                    UndeadNights.serverState.setTickCounter(UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getCooldownBetweenWaves() * 20);
                    UndeadNights.serverState.setSpawnZombies(false);
                    UndeadNights.serverState.setRespawnZombies(true);
                    if (MainConfig.getPrintDebugMessages()) {
                        UndeadNights.LOGGER.info("Spawned waves for every player: DaysCounter: {} GlobalSpawnCounter: {} Spawn: {}, respawn: {}", UndeadNights.serverState.getDaysCounter(), UndeadNights.globalSpawnCounter, UndeadNights.serverState.getSpawnZombies(), UndeadNights.serverState.getRespawnZombies());
                    }
                }
                UndeadNights.serverState.setDaysCounter(UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getDaysBetweenHordeNights());
            }
        } else {
            UndeadNights.serverState.setSpawnBossHorde(false);
            if (UndeadNights.serverState.getHordeNight()) {
                for (ServerPlayerEntity player : level.getPlayers(LivingEntity::isAlive)) {
                    if (UndeadNights.serverState.entitiesWithPendingWave.containsKey(player.getUuid())) {
                        UndeadNights.serverState.entitiesWithPendingWave.remove(player.getUuid());
                        UndeadNights.serverState.entitiesWithPendingHorde.remove(player.getUuid());
                    }
                }
                UndeadNights.serverState.setDaysCounter(UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getDaysBetweenHordeNights());
                if (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getMaxHordesPerHordeNight() != 0) {
                    UndeadNights.serverState.setHordesCounter(UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getMaxHordesPerHordeNight() + 1);
                } else {
                    UndeadNights.serverState.setHordesCounter(0);
                }
                if (MainConfig.getPrintDebugMessages()) {
                    UndeadNights.LOGGER.info("The Night of the Undead is over, TimeOfDay: {} DaysCounter: {} GlobalSpawnCounter: {}", level.getTimeOfDay(), UndeadNights.serverState.getDaysCounter(), UndeadNights.globalSpawnCounter);
                }

                if (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeNights().getAllDayLongHordeNights()) {
                    randomValue = randomSource.nextIntBetweenInclusive(10000, 10500);
                } else {
                    randomValue = randomSource.nextIntBetweenInclusive(21500, 22000);
                }
                HordeSpawner.bossHordeTime = randomValue;
            }

            if ((normalizedTimeOfDay >= 11500) && !level.getPlayers(LivingEntity::isAlive).isEmpty() && UndeadNights.automaticDifficultyProgressionActive) {
                boolean flag = false;
                if (UndeadNights.serverState.isPerformDifficultySwitchCheck()) {
                    flag = UndeadNights.difficultyConfig.checkForDifficultyLevelSwitch((int) (level.getTimeOfDay() / 24000L) + 1, randomSource);
                    UndeadNights.serverState.setPerformDifficultySwitchCheck(false);
                }
                if ((flag || !UndeadNights.serverState.isFirstDifficultyLevelPrinted()) &&
                        (UndeadNights.difficultyConfig.getDifficultyLevels().size() > 1)) {
                    for (ServerPlayerEntity player : level.getPlayers(LivingEntity::isAlive)) {
                        player.sendMessage(Text.literal(UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultyName()).formatted(Formatting.YELLOW));
                    }
                    if (MainConfig.getPrintDebugMessages()) {
                        UndeadNights.LOGGER.info("Difficulty level set to {}", UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultyName());
                    }
                    UndeadNights.serverState.setPossibleHordesIndex(-1);
                    UndeadNights.serverState.setFirstDifficultyLevelPrinted(true);
                }
            }

            UndeadNights.serverState.setHordeNight(false);
            UndeadNights.serverState.setSpawnZombies(true);
            UndeadNights.serverState.setRespawnZombies(false);
            UndeadNights.serverState.setTryToSpawnRandomHorde(true);
        }
    }
}
