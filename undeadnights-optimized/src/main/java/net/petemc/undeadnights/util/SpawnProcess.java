package net.petemc.undeadnights.util;

import com.mojang.brigadier.exceptions.CommandSyntaxException;
import net.minecraft.entity.Entity;
import net.minecraft.entity.EntityType;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.SpawnReason;
import net.minecraft.entity.ai.goal.ActiveTargetGoal;
import net.minecraft.entity.ai.goal.SwimGoal;
import net.minecraft.entity.attribute.EntityAttributeModifier;
import net.minecraft.entity.attribute.EntityAttributes;
import net.minecraft.entity.effect.StatusEffectInstance;
import net.minecraft.entity.effect.StatusEffects;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.entity.mob.Monster;
import net.minecraft.entity.mob.ZombieEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.nbt.NbtCompound;
import net.minecraft.nbt.StringNbtReader;
import net.minecraft.registry.Registries;
import net.minecraft.registry.RegistryKey;
import net.minecraft.server.MinecraftServer;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.text.Text;
import net.minecraft.util.Formatting;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;
import net.minecraft.world.Heightmap;
import net.minecraft.world.LocalDifficulty;
import net.minecraft.world.World;
import net.petemc.undeadnights.UndeadNights;
import net.petemc.undeadnights.ai.ZombieSensoryManager;
import net.petemc.undeadnights.casts.UndeadNightsExtendedPlayer;
import net.petemc.undeadnights.config.HordeConfig;
import net.petemc.undeadnights.config.MainConfig;
import net.petemc.undeadnights.entity.DemolitionZombieEntity;
import net.petemc.undeadnights.entity.HordeZombieEntity;
import net.petemc.undeadnights.entity.ModEntities;
import net.petemc.undeadnights.entity.ai.goal.BreakBlockGoal;
import net.petemc.undeadnights.sound.UndeadNightsSounds;
import net.petemc.undeadnights.world.spawner.HordeSpawner;

import java.util.List;
import java.util.Objects;
import java.util.Queue;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ConcurrentLinkedQueue;

public class SpawnProcess {
    public static boolean invalidHordeMobEntry = false;
    public static int hordeIdFromHordesConfig = 1;

    private static final int MAX_QUEUE_SIZE = 512;
    public static final int DEFAULT_SPAWNS_PER_TICK = 3;

    private record QueuedMobSpawn(
            RegistryKey<World> worldKey,
            BlockPos anchorPos,
            UUID playerUuid,
            HordeConfig.MobSpawnData mobSpawnData
    ) {}

    private static final Queue<QueuedMobSpawn> SPAWN_QUEUE = new ConcurrentLinkedQueue<>();

    /**
     * Thread-safe main-thread scheduling: avoids touching ServerWorld, chunks, or entities
     * from ForkJoinPool worker threads while keeping the CompletableFuture contract intact.
     */
    public static CompletableFuture<HordeSpawner.SpawnHordeResult> asynchronousHordeSpawner(
            ServerWorld level,
            ServerPlayerEntity player,
            RandomExtention randomSource
    ) {
        CompletableFuture<HordeSpawner.SpawnHordeResult> future = new CompletableFuture<>();
        MinecraftServer server = level.getServer();
        server.execute(() -> {
            try {
                if (!player.isAlive() || player.isRemoved()) {
                    future.complete(HordeSpawner.SpawnHordeResult.FAILED);
                    return;
                }
                future.complete(spawnHordeImplementation(level, player, randomSource));
            } catch (Exception e) {
                UndeadNights.LOGGER.warn("Scheduled horde spawn failed for player {}", player.getName().getString(), e);
                future.complete(HordeSpawner.SpawnHordeResult.FAILED);
            }
        });
        return future;
    }

    public static HordeSpawner.SpawnHordeResult synchronousHordeSpawner(
            ServerWorld level,
            ServerPlayerEntity player,
            RandomExtention randomSource
    ) {
        return spawnHordeImplementation(level, player, randomSource);
    }

    private static boolean enqueueHordeMob(
            ServerWorld level,
            BlockPos anchorPos,
            ServerPlayerEntity player,
            HordeConfig.MobSpawnData mobSpawnData
    ) {
        if (SPAWN_QUEUE.size() >= MAX_QUEUE_SIZE) {
            return false;
        }
        int projectedCount = UndeadNights.globalSpawnCounter + SPAWN_QUEUE.size();
        if (projectedCount >= MainConfig.getHordeMobsSpawnCap()) {
            return false;
        }
        SPAWN_QUEUE.add(new QueuedMobSpawn(
                level.getRegistryKey(),
                anchorPos.toImmutable(),
                player.getUuid(),
                mobSpawnData
        ));
        return true;
    }

    /**
     * Drains up to {@code maxPerTick} queued horde mobs on the server main thread
     * so large waves spread across ticks instead of stalling one tick.
     */
    public static int processSpawnQueue(ServerWorld level, int maxPerTick) {
        if (level.isClient() || SPAWN_QUEUE.isEmpty() || maxPerTick <= 0) {
            return 0;
        }

        int processed = 0;
        int checked = 0;
        int initialSize = SPAWN_QUEUE.size();
        RandomExtention randomSource = new RandomExtention();
        MinecraftServer server = level.getServer();
        RegistryKey<World> currentWorldKey = level.getRegistryKey();

        while (processed < maxPerTick && checked < initialSize) {
            QueuedMobSpawn entry = SPAWN_QUEUE.poll();
            if (entry == null) {
                break;
            }
            checked++;

            if (!entry.worldKey.equals(currentWorldKey)) {
                SPAWN_QUEUE.add(entry);
                continue;
            }

            if (UndeadNights.globalSpawnCounter >= MainConfig.getHordeMobsSpawnCap()) {
                continue;
            }

            ServerPlayerEntity player = server.getPlayerManager().getPlayer(entry.playerUuid);
            if (player == null || !player.isAlive() || player.getEntityWorld() != level) {
                continue;
            }

            spawnHordeMob(level, randomSource, entry.anchorPos, player, entry.mobSpawnData);
            processed++;
        }

        return processed;
    }

    // Plan and enqueue a horde for the given player at a suitable location (no static x/z/d race)
    public static HordeSpawner.SpawnHordeResult spawnHordeImplementation(
            ServerWorld level,
            ServerPlayerEntity player,
            RandomExtention randomSource
    ) {
        int randomValue;
        int queuedCounter = 0;
        double x = 0;
        double z = 0;
        double d = 0;
        BlockPos possibleSpawnLocation;
        boolean foundHordeSpawnLocation;
        int maxChecks = 30;

        for (int i = 0; i < maxChecks; i++) {
            if (d == 0) {
                d = randomSource.nextIntBetweenInclusive(MainConfig.getDistanceMin(), MainConfig.getDistanceMax());
                x = randomSource.nextIntBetweenInclusive(0, (int) d);
                if (x == 0) {
                    z = d;
                } else {
                    z = Math.sqrt((d * d) - (x * x));
                    if (randomSource.nextBoolean()) {
                        x = x * -1;
                    }
                }
                if (randomSource.nextBoolean()) {
                    z = z * -1;
                }
            }

            boolean playerInCave = false;
            if (player instanceof UndeadNightsExtendedPlayer undeadNightsExtendedPlayer) {
                playerInCave = undeadNightsExtendedPlayer.undeadnights_isInCave();
            }

            possibleSpawnLocation = player.getBlockPos().add((int) x, 0, (int) z);

            if (MainConfig.getHordeWavesCanSpawnInCaves() && playerInCave) {
                possibleSpawnLocation = SpawnLocationFinder.findEndPositionUsingMinecraftPathfinding(
                        level,
                        player,
                        MainConfig.getCaveSpawnDistance(),
                        MainConfig.getHordeWavesCanSpawnInWater()
                );
                if (possibleSpawnLocation == null) {
                    if (MainConfig.getPrintDebugMessages()) {
                        UndeadNights.LOGGER.info("Cave horde spawn location calculation for player {} failed, trying again.", player.getName().getString());
                    }
                    d = 0;
                    continue;
                }
                if (MainConfig.getBlockLightLevelsInfluenceMonsterSpawns()) {
                    if (!SpawnLocationFinder.isDarkEnoughToSpawn(level, possibleSpawnLocation)) {
                        d = 0;
                        continue;
                    }
                }
                if (MainConfig.getPrintDebugMessages()) {
                    player.sendMessage(Text.literal("[DEBUG] Cave horde spawn location calculated.").formatted(Formatting.DARK_AQUA));
                    UndeadNights.LOGGER.info("Cave horde spawn location calculation for player {} is done, result: {}", player.getName().getString(), possibleSpawnLocation);
                }
                foundHordeSpawnLocation = true;
            } else {
                possibleSpawnLocation = new BlockPos(
                        possibleSpawnLocation.getX(),
                        level.getTopY(Heightmap.Type.MOTION_BLOCKING_NO_LEAVES, possibleSpawnLocation.getX(), possibleSpawnLocation.getZ()) - 1,
                        possibleSpawnLocation.getZ()
                );

                if (MainConfig.getPrintDebugMessages()) {
                    UndeadNights.LOGGER.info("Surface horde spawning check for player {} at position {}", player.getName().getString(), possibleSpawnLocation);
                }
                foundHordeSpawnLocation = SpawnLocationFinder.checkSpawnLocation(
                        level,
                        possibleSpawnLocation.getX(),
                        possibleSpawnLocation.getY() - 1,
                        possibleSpawnLocation.getZ()
                );
            }

            if (!foundHordeSpawnLocation || !ZombieSensoryManager.isBehindAndHiddenFromPlayers(level, possibleSpawnLocation, Math.max(24.0D, MainConfig.getDistanceMin() * 0.6D))) {
                if (MainConfig.getPrintDebugMessages()) {
                    UndeadNights.LOGGER.info("Horde spawn location check for player {} at position {} failed, trying again.", player.getName().getString(), possibleSpawnLocation);
                }
                d = 0;
                continue;
            }

            if (MainConfig.getPrintDebugMessages()) {
                UndeadNights.LOGGER.info("A possible Horde spawn location for player {} was found.", player.getName().getString());
            }

            boolean spawnCapReached = false;
            queuedCounter = 0;

            /*
             * Horde config variant 1
             */
            if (HordeConfig.getConfigVariant() == 1) {
                if (MainConfig.getPrintDebugMessages()) {
                    UndeadNights.LOGGER.info("Horde config variant 1 detected.");
                }
                int waveMobCounter = 0;
                int scaledHordeSize = (int) Math.round(
                        HordeConfig.getMaxWaveSize() * UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
                                .getDifficultySettingsHordes().getHordeSizeScaleFactor()
                );
                if (MainConfig.getPrintDebugMessages()) {
                    UndeadNights.LOGGER.info("Scaled horde size: {}", scaledHordeSize);
                }
                while (waveMobCounter < scaledHordeSize) {
                    if (!HordeConfig.getHordeMobs().isEmpty()) {
                        for (var mobSpawnData : HordeConfig.getHordeMobs()) {
                            if ((UndeadNights.globalSpawnCounter + SPAWN_QUEUE.size()) < MainConfig.getHordeMobsSpawnCap()) {
                                randomValue = randomSource.nextIntBetweenInclusive(1, 100);
                                HordeConfig.MobSpawnData chosenData = (randomValue > (100 - mobSpawnData.chance()))
                                        ? mobSpawnData
                                        : HordeConfig.getDefaultHordeMob();
                                if (enqueueHordeMob(level, possibleSpawnLocation, player, chosenData)) {
                                    queuedCounter++;
                                }
                                waveMobCounter++;
                                if (waveMobCounter >= scaledHordeSize) {
                                    d = 0;
                                    break;
                                }
                            } else {
                                waveMobCounter = scaledHordeSize;
                                spawnCapReached = true;
                                d = 0;
                                break;
                            }
                        }
                    } else {
                        if (enqueueHordeMob(level, possibleSpawnLocation, player, HordeConfig.getDefaultHordeMob())) {
                            queuedCounter++;
                        } else {
                            spawnCapReached = true;
                            break;
                        }
                        waveMobCounter++;
                    }
                }
            }

            /*
             * Horde config variant 2
             */
            if (HordeConfig.getConfigVariant() == 2) {
                if (MainConfig.getPrintDebugMessages()) {
                    UndeadNights.LOGGER.info("Horde config variant 2 detected.");
                }
                if (hordeIdFromHordesConfig == 0) {
                    UndeadNights.LOGGER.warn("Horde to spawn was set to 0, setting it to 1.");
                    hordeIdFromHordesConfig = 1;
                }
                int hordeIdToSpawn = hordeIdFromHordesConfig - 1;
                if (UndeadNights.serverState.isSpawnBossHorde()) {
                    if (MainConfig.getPrintDebugMessages()) {
                        UndeadNights.LOGGER.info("Boss horde spawn detected, spawning boss horde id {}.", UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getBossHordeId());
                    }
                    hordeIdToSpawn = UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getBossHordeId() - 1;
                    if (hordeIdToSpawn < 0) {
                        hordeIdToSpawn = 0;
                    }
                } else if (!UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getListOfPossibleHordes().isEmpty()) {
                    if (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getHordeSelectionMode().equalsIgnoreCase("sequential")) {
                        UndeadNights.serverState.setPossibleHordesIndex(UndeadNights.serverState.getPossibleHordesIndex() + 1);
                        if (UndeadNights.serverState.getPossibleHordesIndex() >= UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getListOfPossibleHordes().size()) {
                            UndeadNights.serverState.setPossibleHordesIndex(0);
                        }
                        hordeIdToSpawn = UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getListOfPossibleHordes().get(UndeadNights.serverState.getPossibleHordesIndex()) - 1;
                        if (MainConfig.getPrintDebugMessages()) {
                            UndeadNights.LOGGER.info("Horde selection mode: sequential, listOfPossibleHordes({}) = {} will be spawned", UndeadNights.serverState.getPossibleHordesIndex(), UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getListOfPossibleHordes().get(UndeadNights.serverState.getPossibleHordesIndex()));
                        }
                    } else if (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getHordeSelectionMode().equalsIgnoreCase("random")) {
                        int index = randomSource.nextIntBetweenInclusive(0, (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getListOfPossibleHordes().size() - 1));
                        hordeIdToSpawn = UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getListOfPossibleHordes().get(index) - 1;
                        if (MainConfig.getPrintDebugMessages()) {
                            UndeadNights.LOGGER.info("Horde selection mode: random, listOfPossibleHordes({}) = {} will be spawned", index, UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getListOfPossibleHordes().get(index));
                        }
                    }
                }

                if (hordeIdToSpawn >= HordeConfig.getHordes().size()) {
                    if (MainConfig.getPrintDebugMessages()) {
                        UndeadNights.LOGGER.error("Horde index {} from config is out of range, using default horde instead.", hordeIdToSpawn);
                    }
                    hordeIdToSpawn = hordeIdFromHordesConfig - 1;
                }

                if (MainConfig.getPrintDebugMessages()) {
                    UndeadNights.LOGGER.info("Spawning Horde \"{}\"", HordeConfig.getHordes().get(hordeIdToSpawn).hordeName());
                }
                List<HordeConfig.HordesData> hordes = HordeConfig.getHordes();
                for (var mobSpawnData : hordes.get(hordeIdToSpawn).hordeMobs()) {
                    int mobCount;
                    if (mobSpawnData.countMin() >= mobSpawnData.countMax()) {
                        mobCount = mobSpawnData.countMin();
                    } else {
                        mobCount = randomSource.nextInt(mobSpawnData.countMin(), mobSpawnData.countMax());
                        if (MainConfig.getPrintDebugMessages()) {
                            UndeadNights.LOGGER.info("Spawning {} {}", mobCount, mobSpawnData.mobId());
                        }
                    }
                    int scaledMobCount = (int) Math.round(mobCount * UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordes().getHordeSizeScaleFactor());
                    if (MainConfig.getPrintDebugMessages()) {
                        UndeadNights.LOGGER.info("Scaled mob count: {}", scaledMobCount);
                    }
                    for (int j = 0; j < scaledMobCount; j++) {
                        boolean spawnMob = true;
                        if ((UndeadNights.globalSpawnCounter + SPAWN_QUEUE.size()) >= MainConfig.getHordeMobsSpawnCap()) {
                            spawnCapReached = true;
                            break;
                        }
                        if (mobSpawnData.chance() != 100) {
                            randomValue = randomSource.nextIntBetweenInclusive(1, 100);
                            if (MainConfig.getPrintDebugMessages()) {
                                UndeadNights.LOGGER.info("Chance value for horde config (variant 2) found, chance value: {}, randomValue: {}", mobSpawnData.chance(), randomValue);
                            }
                            if (!(randomValue > (100 - mobSpawnData.chance()))) {
                                spawnMob = false;
                            }
                        }
                        if (spawnMob) {
                            if (enqueueHordeMob(level, possibleSpawnLocation, player, mobSpawnData)) {
                                queuedCounter++;
                            } else {
                                spawnCapReached = true;
                                break;
                            }
                        }
                    }
                    if ((UndeadNights.globalSpawnCounter + SPAWN_QUEUE.size()) >= MainConfig.getHordeMobsSpawnCap()) {
                        spawnCapReached = true;
                        break;
                    }
                }
            }

            d = 0;
            if (queuedCounter > 0) {
                // Block 3 rule: no "horde spawned/approaching" chat spam; Horde Rage triggers screams organically
                if (MainConfig.getPrintDebugMessages()) {
                    UndeadNights.LOGGER.info("Queued {} horde mobs for player {} (draining {} per tick).", queuedCounter, player.getName().getString(), DEFAULT_SPAWNS_PER_TICK);
                }
                return HordeSpawner.SpawnHordeResult.DONE;
            }

            if (spawnCapReached) {
                UndeadNights.LOGGER.info("Spawn cap reached, {} Horde Zombies are already loaded into this world.", MainConfig.getHordeMobsSpawnCap());
                return HordeSpawner.SpawnHordeResult.FAILED;
            }
        }

        if (queuedCounter == 0) {
            UndeadNights.LOGGER.info("Failed to spawn a horde.");
            return HordeSpawner.SpawnHordeResult.FAILED;
        }

        return HordeSpawner.SpawnHordeResult.DONE;
    }

    // Spawn a single horde mob at the given location (main server thread only)
    public static int spawnHordeMob(
            ServerWorld level,
            RandomExtention randomSource,
            BlockPos pos,
            PlayerEntity player,
            HordeConfig.MobSpawnData mobSpawnData
    ) {
        EntityType<?> entityType = Registries.ENTITY_TYPE.get(Identifier.of(mobSpawnData.mobId()));
        if (!mobSpawnData.mobId().contains(entityType.getUntranslatedName())) {
            invalidHordeMobEntry = true;
            UndeadNights.LOGGER.warn("Spawning entry {} from the config file failed! Spawning default horde zombie instead.", mobSpawnData.mobId());
        }

        NbtCompound nbtCompound = new NbtCompound();
        if (!Objects.equals(mobSpawnData.nbt(), "")) {
            try {
                nbtCompound = StringNbtReader.readCompound(mobSpawnData.nbt());
            } catch (CommandSyntaxException e) {
                UndeadNights.LOGGER.error("Parsing NBT-tags for {} failed!", mobSpawnData.mobId());
            }
        }

        if (!invalidHordeMobEntry) {
            nbtCompound.putString("id", mobSpawnData.mobId());
        } else {
            nbtCompound.putString("id", "undeadnights:horde_zombie");
        }

        boolean playerInCave = false;
        if (player instanceof UndeadNightsExtendedPlayer undeadNightsExtendedPlayer) {
            playerInCave = undeadNightsExtendedPlayer.undeadnights_isInCave();
        }

        if (MainConfig.getHordeWavesCanSpawnInCaves() && playerInCave) {
            if (MainConfig.getPrintDebugMessages()) {
                UndeadNights.LOGGER.info("Player {} is in cave, attempting to spawn horde mob in cave.", player.getName().getString());
            }
            pos = SpawnLocationFinder.findSpawnablePosition(level, pos, 8, 5);
        } else {
            if (MainConfig.getPrintDebugMessages()) {
                UndeadNights.LOGGER.info("Player {} is not in cave, attempting to spawn horde mob on surface.", player.getName().getString());
            }
            pos = SpawnLocationFinder.findNearbySurfaceSpawnPosition(level, pos, randomSource, playerInCave);
        }

        Double trackingRange = mobSpawnData.trackingRange() != 0.0
                ? mobSpawnData.trackingRange()
                : UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeMobs().getHordeMobsTrackingRange();
        BlockPos finalPos = pos;
        if (MainConfig.getPrintDebugMessages()) {
            UndeadNights.LOGGER.info("Spawning horde mob {} at position {}, {}, {} with TrackingRange: {}", mobSpawnData.mobId(), finalPos.getX(), finalPos.getY(), finalPos.getZ(), trackingRange);
        }

        Entity entity = EntityType.loadEntityWithPassengers(nbtCompound, level, SpawnReason.COMMAND, entityX -> {
            entityX.refreshPositionAndAngles(finalPos.getX(), finalPos.getY(), finalPos.getZ(), entityX.getYaw(), entityX.getPitch());
            return entityX;
        });

        if (entity == null) {
            UndeadNights.LOGGER.warn("Failed to instantiate horde mob entity for id {}", mobSpawnData.mobId());
            return -1;
        }

        if (entity instanceof Monster) {
            if (MainConfig.getBlockLightLevelsInfluenceMonsterSpawns()) {
                if (!SpawnLocationFinder.isDarkEnoughToSpawn(level, finalPos)) {
                    UndeadNights.LOGGER.info("Horde mob {} can't spawn here, it's not dark enough!", mobSpawnData.mobId());
                    return -1;
                }
            }
        }

        if (entity instanceof DemolitionZombieEntity demolitionZombie) {
            String str = mobSpawnData.extra();
            String[] strA = str.split(":");
            if (strA.length >= 2 && strA[0].equals("tnt")) {
                try {
                    int numberTnt = Integer.parseInt(strA[1]);
                    if (numberTnt > 64) {
                        numberTnt = 64;
                    }
                    demolitionZombie.setNumberTnt(numberTnt);
                } catch (Exception e) {
                    UndeadNights.LOGGER.warn("extraSpawnInfo for {} has non valid value, using default TNT stack size!", mobSpawnData.mobId());
                }
            } else if (!Objects.equals(str, "") && !Objects.equals(str, "none")) {
                UndeadNights.LOGGER.warn("extraSpawnInfo for {} could not be read, using default TNT stack size!", mobSpawnData.mobId());
            }
        }

        LocalDifficulty localDifficulty = level.getLocalDifficulty(player.getBlockPos());
        try {
            if (entity instanceof MobEntity mob) {
                mob.initialize(level, localDifficulty, SpawnReason.NATURAL, null);
                mob.setTarget(player);

                if (mobSpawnData.mobId().equals("minecraft:zombie")) {
                    mob.goalSelector.add(1, new SwimGoal(mob));
                    mob.goalSelector.add(1, new BreakBlockGoal((ZombieEntity) mob));
                }

                Objects.requireNonNull(mob.getAttributeInstance(EntityAttributes.FOLLOW_RANGE)).setBaseValue(trackingRange);

                if ((!mobSpawnData.mobId().equals("undeadnights:horde_zombie")) &&
                        (!mobSpawnData.mobId().equals("undeadnights:elite_zombie")) &&
                        (!mobSpawnData.mobId().equals("undeadnights:demolition_zombie"))) {
                    mob.targetSelector.add(1, new ActiveTargetGoal<>(mob, PlayerEntity.class, false, false));

                    int playerCount = 1;
                    if (!mob.getEntityWorld().isClient()) {
                        playerCount = mob.getEntityWorld().getPlayers().size();
                    }

                    if (UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeMobs().isUpdateAttributesOfThirdPartyMobs() ||
                            mobSpawnData.mobId().equals("minecraft:zombie")) {

                        Objects.requireNonNull(mob.getAttributeInstance(EntityAttributes.MAX_HEALTH))
                                .addPersistentModifier(new EntityAttributeModifier(Identifier.of(UndeadNights.MOD_ID, "mob_health_bonus"), UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeMobs().getHealthAttributeScaleFactor() - 1.0, EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL));

                        Objects.requireNonNull(mob.getAttributeInstance(EntityAttributes.MOVEMENT_SPEED))
                                .addPersistentModifier(new EntityAttributeModifier(Identifier.of(UndeadNights.MOD_ID, "mob_speed_bonus"), UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeMobs().getSpeedAttributeScaleFactor() - 1.0, EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL));

                        Objects.requireNonNull(mob.getAttributeInstance(EntityAttributes.ATTACK_DAMAGE))
                                .addPersistentModifier(new EntityAttributeModifier(Identifier.of(UndeadNights.MOD_ID, "mob_attack_damage_bonus"), UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeMobs().getDamageAttributeScaleFactor() - 1.0, EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL));

                        Objects.requireNonNull(mob.getAttributeInstance(EntityAttributes.ARMOR))
                                .addPersistentModifier(new EntityAttributeModifier(Identifier.of(UndeadNights.MOD_ID, "mob_armor_bonus"), UndeadNights.difficultyConfig.getCurrentDifficultyLevel().getDifficultySettingsHordeMobs().getArmorAttributeScaleFactor() - 1.0, EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL));
                    }

                    double healthScaleFactor = 0.0;
                    double damageScaleFactor = 0.0;
                    double speedScaleFactor = 0.0;
                    double armorScaleFactor = 0.0;

                    if (UndeadNights.difficultyConfig.getDynamicScaling().isDynamicScalingEnabled()) {
                        if (playerCount > 1) {
                            healthScaleFactor = UndeadNights.difficultyConfig.getDynamicScaling().getHealthScalePerPlayer() * (playerCount - 1);
                            speedScaleFactor = UndeadNights.difficultyConfig.getDynamicScaling().getSpeedScalePerPlayer() * (playerCount - 1);
                            damageScaleFactor = UndeadNights.difficultyConfig.getDynamicScaling().getDamageScalePerPlayer() * (playerCount - 1);
                            armorScaleFactor = UndeadNights.difficultyConfig.getDynamicScaling().getArmorScalePerPlayer() * (playerCount - 1);
                        }

                        healthScaleFactor = healthScaleFactor + UndeadNights.serverState.getCurrentHealthScale();
                        speedScaleFactor = speedScaleFactor + UndeadNights.serverState.getCurrentSpeedScale();
                        damageScaleFactor = damageScaleFactor + UndeadNights.serverState.getCurrentDayScaleCounter();
                        armorScaleFactor = armorScaleFactor + UndeadNights.serverState.getCurrentArmorScale();

                        if (healthScaleFactor > UndeadNights.difficultyConfig.getDynamicScaling().getMaxHealthScale()) {
                            healthScaleFactor = UndeadNights.difficultyConfig.getDynamicScaling().getMaxHealthScale();
                        }
                        if (speedScaleFactor > UndeadNights.difficultyConfig.getDynamicScaling().getMaxSpeedScale()) {
                            speedScaleFactor = UndeadNights.difficultyConfig.getDynamicScaling().getMaxSpeedScale();
                        }
                        if (damageScaleFactor > UndeadNights.difficultyConfig.getDynamicScaling().getMaxDamageScale()) {
                            damageScaleFactor = UndeadNights.difficultyConfig.getDynamicScaling().getMaxDamageScale();
                        }
                        if (armorScaleFactor > UndeadNights.difficultyConfig.getDynamicScaling().getMaxArmorScale()) {
                            armorScaleFactor = UndeadNights.difficultyConfig.getDynamicScaling().getMaxArmorScale();
                        }
                    }

                    boolean flag = (healthScaleFactor > 0.0) || (speedScaleFactor > 0.0) || (damageScaleFactor > 0.0) || (armorScaleFactor > 0.0);

                    if (flag) {
                        Objects.requireNonNull(mob.getAttributeInstance(EntityAttributes.MAX_HEALTH))
                                .addPersistentModifier(new EntityAttributeModifier(Identifier.of(UndeadNights.MOD_ID, "mob_difficulty_health_bonus"), healthScaleFactor, EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL));

                        Objects.requireNonNull(mob.getAttributeInstance(EntityAttributes.MOVEMENT_SPEED))
                                .addPersistentModifier(new EntityAttributeModifier(Identifier.of(UndeadNights.MOD_ID, "mob_difficulty_speed_bonus"), speedScaleFactor, EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL));

                        Objects.requireNonNull(mob.getAttributeInstance(EntityAttributes.ATTACK_DAMAGE))
                                .addPersistentModifier(new EntityAttributeModifier(Identifier.of(UndeadNights.MOD_ID, "mob_difficulty_attack_damage_bonus"), damageScaleFactor, EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL));

                        Objects.requireNonNull(mob.getAttributeInstance(EntityAttributes.ARMOR))
                                .addPersistentModifier(new EntityAttributeModifier(Identifier.of(UndeadNights.MOD_ID, "mob_difficulty_armor_bonus"), armorScaleFactor, EntityAttributeModifier.Operation.ADD_MULTIPLIED_TOTAL));

                        mob.setHealth(mob.getMaxHealth());
                    }
                }
            }

            UndeadNights.serverState.spawnedHordeMobs.put(entity.getUuid(), player.getUuid().toString());
            if (entity instanceof LivingEntity livingEntity) {
                if (MainConfig.getHordeWavesCanSpawnInCaves()) {
                    livingEntity.addStatusEffect(new StatusEffectInstance(StatusEffects.FIRE_RESISTANCE, 2 * 20, 1));
                    livingEntity.addStatusEffect(new StatusEffectInstance(StatusEffects.SLOW_FALLING, 2 * 20, 1));
                }
                if (MainConfig.getDebugMakeHordeMobsGlow()) {
                    livingEntity.addStatusEffect(new StatusEffectInstance(StatusEffects.GLOWING, 200 * 20, 1));
                }
            }
            level.spawnNewEntityAndPassengers(entity);
        } catch (Exception e) {
            invalidHordeMobEntry = true;
            UndeadNights.LOGGER.warn("Spawning entry {} from the config file failed! Spawning default horde zombie instead.", mobSpawnData.mobId());
            HordeZombieEntity hZombie = new HordeZombieEntity(ModEntities.HORDE_ZOMBIE, level);
            hZombie.setPos(pos.getX(), level.getTopY(Heightmap.Type.MOTION_BLOCKING_NO_LEAVES, pos.getX(), pos.getZ()), pos.getZ());
            if (MainConfig.getPersistentMobs()) {
                hZombie.setPersistent();
            }
            hZombie.initialize(level, localDifficulty, SpawnReason.NATURAL, null);
            hZombie.setTarget(player);
            UndeadNights.serverState.spawnedHordeMobs.put(hZombie.getUuid(), player.getUuid().toString());
            level.spawnEntity(hZombie);
        }
        return 0;
    }
}
