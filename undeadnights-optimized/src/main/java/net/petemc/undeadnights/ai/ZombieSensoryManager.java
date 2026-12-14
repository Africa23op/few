package net.petemc.undeadnights.ai;

import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.CampfireBlock;
import net.minecraft.block.CandleBlock;
import net.minecraft.block.TorchBlock;
import net.minecraft.block.WallTorchBlock;
import net.minecraft.entity.Entity;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.entity.player.PlayerEntity;
import net.minecraft.item.ItemStack;
import net.minecraft.particle.DustParticleEffect;
import net.minecraft.registry.Registries;
import net.minecraft.server.network.ServerPlayerEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.sound.SoundCategory;
import net.minecraft.sound.SoundEvents;
import net.minecraft.util.Identifier;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Box;
import net.minecraft.util.math.MathHelper;
import net.minecraft.util.math.Vec3d;
import net.minecraft.util.math.random.Random;
import net.minecraft.world.LightType;
import net.petemc.undeadnights.util.ModTags;

import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Lightweight, 20-TPS-safe sensory awareness system adapted from:
 * - ZombieAwareness (1.21.0 + CoroUtil 1.21.4) -> native 1.21.11 without EntityScent entity spam
 * - Totally Lit (1.21.11) -> extinguished torches/campfires/unlit held torches drop attraction immediately
 * - Cataclysm10 (1.21.4) -> fragile light snuffing (BREAK_LIGHT_SOURCES) & pack aggro (AGGRO_NEARBY)
 *
 * Strict target attraction range & priority hierarchy:
 *   1. LIGHT (default 52 blocks) > 2. BLOOD_SCENT (34 blocks) > 3. SOUND (24 blocks) > 4. PLAYER (16 blocks)
 */
public final class ZombieSensoryManager {

    public enum SenseKind {
        BLOOD_SCENT,
        SOUND
    }

    public static final class ScentSignal {
        public final BlockPos pos;
        public final SenseKind kind;
        public final int strength;
        public long expiresAtTick;

        public ScentSignal(BlockPos pos, SenseKind kind, int strength, long expiresAtTick) {
            this.pos = pos.toImmutable();
            this.kind = kind;
            this.strength = strength;
            this.expiresAtTick = expiresAtTick;
        }
    }

    public static final int LIGHT_RANGE = 52;
    public static final int MIN_ATTRACT_LIGHT = 7;
    public static final int BLOOD_SCENT_RANGE = 34;
    public static final int SOUND_RANGE = 24;
    public static final int PLAYER_NIGHT_SIGHT_RANGE = 16;
    public static final int DAY_AMBUSH_RANGE = 5;

    private static final int BLOOD_TTL_TICKS = 30 * 20;
    private static final int SOUND_TTL_TICKS = 14 * 20;
    private static final int MAX_SIGNALS = 256;
    private static final DustParticleEffect BLOOD_PARTICLE = new DustParticleEffect(0xA61010, 0.9F);

    private static final Map<BlockPos, ScentSignal> ACTIVE_SIGNALS = new ConcurrentHashMap<>();
    private static final Map<Long, Integer> MOB_LOCKED_LIGHT_LEVEL = new ConcurrentHashMap<>();
    private static final Map<Long, BlockPos> MOB_LOCKED_LIGHT_POS = new ConcurrentHashMap<>();

    private ZombieSensoryManager() {}

    public static void recordBloodScent(ServerWorld world, BlockPos pos, int strength) {
        if (world.isClient()) return;
        BlockPos quantized = quantize(pos);
        long now = world.getTime();
        putSignal(quantized, SenseKind.BLOOD_SCENT, MathHelper.clamp(strength, 20, 100), now + BLOOD_TTL_TICKS);
        world.spawnParticles(BLOOD_PARTICLE, pos.getX() + 0.5, pos.getY() + 0.35, pos.getZ() + 0.5, 3, 0.25, 0.15, 0.25, 0.01);
    }

    public static void recordSoundNoise(ServerWorld world, BlockPos pos, int strength) {
        if (world.isClient()) return;
        BlockPos quantized = quantize(pos);
        long now = world.getTime();
        putSignal(quantized, SenseKind.SOUND, MathHelper.clamp(strength, 15, 100), now + SOUND_TTL_TICKS);
    }

    private static void putSignal(BlockPos quantized, SenseKind kind, int strength, long expiresAt) {
        if (ACTIVE_SIGNALS.size() >= MAX_SIGNALS) {
            Iterator<BlockPos> it = ACTIVE_SIGNALS.keySet().iterator();
            if (it.hasNext()) {
                ACTIVE_SIGNALS.remove(it.next());
            }
        }
        ACTIVE_SIGNALS.compute(quantized, (k, existing) -> {
            if (existing == null || existing.kind != SenseKind.BLOOD_SCENT || kind == SenseKind.BLOOD_SCENT) {
                return new ScentSignal(quantized, kind, strength, expiresAt);
            }
            existing.expiresAtTick = Math.max(existing.expiresAtTick, expiresAt);
            return existing;
        });
    }

    public static void cleanupExpired(long worldTick) {
        if ((worldTick % 40L) != 0L || ACTIVE_SIGNALS.isEmpty()) {
            return;
        }
        ACTIVE_SIGNALS.entrySet().removeIf(entry -> entry.getValue().expiresAtTick <= worldTick);
    }

    /**
     * Evaluates sensory priorities for a zombie every ~15 ticks (staggered by entity ID).
     * Automatically drops Totally-Lit extinguished light sources and switches to brighter lights.
     */
    public static void tickZombieSenses(MobEntity mob, ServerWorld world) {
        if (world.isClient() || ((mob.getId() + world.getTime()) % 15L) != 0L) {
            return;
        }

        // Daytime stealth: stay hidden & silent unless player walks into close ambush range
        if (world.isDay()) {
            MOB_LOCKED_LIGHT_LEVEL.remove((long) mob.getId());
            MOB_LOCKED_LIGHT_POS.remove((long) mob.getId());
            ServerPlayerEntity closePlayer = findNearestVisiblePlayer(mob, world, DAY_AMBUSH_RANGE);
            if (closePlayer != null) {
                mob.setTarget(closePlayer);
                alertNearbyHorde(world, mob, closePlayer);
            } else if (mob.getTarget() != null && mob.squaredDistanceTo(mob.getTarget()) > (DAY_AMBUSH_RANGE * DAY_AMBUSH_RANGE * 2.0)) {
                mob.setTarget(null);
            }
            return;
        }

        long mobKey = mob.getId();

        // Totally Lit compatibility: if currently locked light went out (rain/timer/broken), drop lock immediately
        BlockPos lockedPos = MOB_LOCKED_LIGHT_POS.get(mobKey);
        if (lockedPos != null) {
            if (!world.isChunkLoaded(lockedPos) || world.getLightLevel(LightType.BLOCK, lockedPos) < MIN_ATTRACT_LIGHT) {
                MOB_LOCKED_LIGHT_POS.remove(mobKey);
                MOB_LOCKED_LIGHT_LEVEL.remove(mobKey);
                if (mob.getTarget() == null) {
                    mob.getNavigation().stop();
                }
            }
        }

        // Adapted from Cataclysm10 (BREAK_LIGHT_SOURCES): snuff nearby fragile torches/candles (ignores Totally Lit glowstone)
        if (((mob.getId() + world.getTime()) % 60L) == 0L) {
            tryExtinguishNearbyLight(mob, world);
        }

        // 1A. Dynamic handheld torch/lantern carried by player (Totally Lit aware: unlit_* items don't attract)
        ServerPlayerEntity litTorchPlayer = findNearestLitTorchCarrier(mob, world, LIGHT_RANGE);
        if (litTorchPlayer != null && mob.canSee(litTorchPlayer)) {
            MOB_LOCKED_LIGHT_LEVEL.put(mobKey, 14);
            MOB_LOCKED_LIGHT_POS.put(mobKey, litTorchPlayer.getBlockPos());
            mob.getNavigation().startMovingTo(litTorchPlayer, 1.08D);
            return;
        }

        // 1B. Placed world light blocks (brightest wins; extinguished Totally Lit blocks ignored naturally)
        BlockPos bestLightPos = findBrightestLightProbe(mob, world);
        if (bestLightPos != null) {
            int lightLevel = world.getLightLevel(LightType.BLOCK, bestLightPos);
            int prevLight = MOB_LOCKED_LIGHT_LEVEL.getOrDefault(mobKey, 0);
            if (lightLevel > prevLight || mob.getNavigation().isIdle() || !MOB_LOCKED_LIGHT_POS.containsKey(mobKey)) {
                MOB_LOCKED_LIGHT_LEVEL.put(mobKey, lightLevel);
                MOB_LOCKED_LIGHT_POS.put(mobKey, bestLightPos.toImmutable());
                mob.getNavigation().startMovingTo(bestLightPos.getX() + 0.5, bestLightPos.getY(), bestLightPos.getZ() + 0.5, 1.05D);
                return;
            }
        }

        // 2. BLOOD SCENT & 3. SOUND (Blood prioritized over Sound)
        BlockPos scentTarget = findBestSignalPos(mob.getBlockPos(), SenseKind.BLOOD_SCENT, BLOOD_SCENT_RANGE, world.getTime());
        if (scentTarget == null) {
            scentTarget = findBestSignalPos(mob.getBlockPos(), SenseKind.SOUND, SOUND_RANGE, world.getTime());
        }
        if (scentTarget != null && mob.getTarget() == null) {
            mob.getNavigation().startMovingTo(scentTarget.getX() + 0.5, scentTarget.getY(), scentTarget.getZ() + 0.5, 1.0D);
            return;
        }

        // 4. DIRECT PLAYER SIGHT (closest range; zombies have poor dark vision)
        if (mob.getTarget() == null) {
            ServerPlayerEntity seenPlayer = findNearestVisiblePlayer(mob, world, PLAYER_NIGHT_SIGHT_RANGE);
            if (seenPlayer != null) {
                mob.setTarget(seenPlayer);
                alertNearbyHorde(world, mob, seenPlayer);
            }
        }
    }

    private static ServerPlayerEntity findNearestLitTorchCarrier(MobEntity mob, ServerWorld world, int range) {
        double bestDistSq = (double) range * range;
        ServerPlayerEntity best = null;
        for (ServerPlayerEntity player : world.getPlayers()) {
            if (!player.isAlive() || player.isCreative() || player.isSpectator()) continue;
            if (!isHoldingLitLightSource(player)) continue;
            double dSq = mob.squaredDistanceTo(player);
            if (dSq <= bestDistSq) {
                bestDistSq = dSq;
                best = player;
            }
        }
        return best;
    }

    public static boolean isHoldingLitLightSource(PlayerEntity player) {
        return isLitItemStack(player.getMainHandStack()) || isLitItemStack(player.getOffHandStack());
    }

    private static boolean isLitItemStack(ItemStack stack) {
        if (stack.isEmpty()) return false;
        Identifier id = Registries.ITEM.getId(stack.getItem());
        String path = id.getPath();
        // Totally Lit unlit_* items do NOT attract zombies
        if (path.contains("unlit")) {
            return false;
        }
        return path.equals("torch")
                || path.equals("soul_torch")
                || path.equals("copper_torch")
                || path.equals("glowstone_torch")
                || path.equals("lantern")
                || path.equals("soul_lantern")
                || path.equals("glowstone_lantern")
                || path.equals("jack_o_lantern")
                || path.equals("glowstone")
                || path.equals("sea_lantern")
                || path.equals("shroomlight");
    }

    private static void tryExtinguishNearbyLight(MobEntity mob, ServerWorld world) {
        if (mob.getRandom().nextFloat() > 0.25F) {
            return;
        }
        BlockPos base = mob.getBlockPos();
        for (int dy = 0; dy <= 1; dy++) {
            for (int dx = -1; dx <= 1; dx++) {
                for (int dz = -1; dz <= 1; dz++) {
                    BlockPos pos = base.add(dx, dy, dz);
                    BlockState state = world.getBlockState(pos);
                    Block block = state.getBlock();
                    Identifier id = Registries.BLOCK.getId(block);
                    // Preserve eternal glowstone torches/lanterns from Totally Lit
                    if (id.getPath().contains("glowstone") || id.getPath().contains("unlit")) {
                        continue;
                    }
                    if (block instanceof TorchBlock || block instanceof WallTorchBlock || block instanceof CandleBlock) {
                        world.breakBlock(pos, true, mob);
                        world.playSound(null, pos, SoundEvents.BLOCK_FIRE_EXTINGUISH, SoundCategory.HOSTILE, 0.7F, 1.1F);
                        return;
                    }
                    if (block instanceof CampfireBlock && state.get(CampfireBlock.LIT)) {
                        world.setBlockState(pos, state.with(CampfireBlock.LIT, false));
                        world.playSound(null, pos, SoundEvents.BLOCK_FIRE_EXTINGUISH, SoundCategory.HOSTILE, 0.7F, 1.0F);
                        return;
                    }
                }
            }
        }
    }

    /**
     * Adapted from Cataclysm10 (AGGRO_NEARBY): alert idle nearby horde zombies when one spots a target.
     */
    public static void alertNearbyHorde(ServerWorld world, MobEntity spotter, ServerPlayerEntity target) {
        if ((world.getTime() % 20L) != 0L) return;
        Box alertBox = spotter.getBoundingBox().expand(18.0D, 6.0D, 18.0D);
        List<Entity> allies = world.getOtherEntities(
                spotter,
                alertBox,
                e -> e instanceof MobEntity otherMob && otherMob.getTarget() == null && e.getType().isIn(ModTags.EntityTypes.HORDE_MOBS)
        );
        int limit = Math.min(6, allies.size());
        for (int i = 0; i < limit; i++) {
            ((MobEntity) allies.get(i)).setTarget(target);
        }
    }

    private static BlockPos findBrightestLightProbe(MobEntity mob, ServerWorld world) {
        Random random = mob.getRandom();
        BlockPos origin = mob.getBlockPos();
        BlockPos bestPos = null;
        int bestLight = MIN_ATTRACT_LIGHT - 1;

        // 5 lightweight chunk-loaded probes per check (zero full-radius scans)
        for (int i = 0; i < 5; i++) {
            int dx = random.nextBetween(-LIGHT_RANGE, LIGHT_RANGE);
            int dy = random.nextBetween(-10, 12);
            int dz = random.nextBetween(-LIGHT_RANGE, LIGHT_RANGE);
            BlockPos probe = origin.add(dx, dy, dz);
            if (!world.isChunkLoaded(probe)) continue;

            int blockLight = world.getLightLevel(LightType.BLOCK, probe);
            if (blockLight > bestLight) {
                bestLight = blockLight;
                bestPos = probe;
            }
        }
        return bestPos;
    }

    private static BlockPos findBestSignalPos(BlockPos mobPos, SenseKind kind, int maxRange, long now) {
        double maxDistSq = (double) maxRange * maxRange;
        double bestScore = -1.0;
        BlockPos bestPos = null;

        for (ScentSignal sig : ACTIVE_SIGNALS.values()) {
            if (sig.kind != kind || sig.expiresAtTick <= now) continue;
            double distSq = mobPos.getSquaredDistance(sig.pos);
            if (distSq > maxDistSq || distSq < 9.0) continue;
            double score = sig.strength / (1.0 + Math.sqrt(distSq));
            if (score > bestScore) {
                bestScore = score;
                bestPos = sig.pos;
            }
        }
        return bestPos;
    }

    private static ServerPlayerEntity findNearestVisiblePlayer(MobEntity mob, ServerWorld world, int range) {
        double bestDistSq = (double) range * range;
        ServerPlayerEntity best = null;
        for (ServerPlayerEntity player : world.getPlayers()) {
            if (!player.isAlive() || player.isCreative() || player.isSpectator()) continue;
            double dSq = mob.squaredDistanceTo(player);
            if (dSq <= bestDistSq && mob.canSee(player)) {
                bestDistSq = dSq;
                best = player;
            }
        }
        return best;
    }

    /**
     * Checks whether a candidate spawn location is behind the player's look vector and far enough away.
     */
    public static boolean isBehindAndHiddenFromPlayers(ServerWorld world, BlockPos candidatePos, double minDistance) {
        Vec3d spawnVec = Vec3d.ofBottomCenter(candidatePos);
        double minDistSq = minDistance * minDistance;
        for (ServerPlayerEntity player : world.getPlayers()) {
            if (!player.isAlive() || player.isSpectator()) continue;
            Vec3d toCandidate = spawnVec.subtract(player.getEntityPos());
            if (toCandidate.lengthSquared() < minDistSq) {
                return false;
            }
            Vec3d look = player.getRotationVector().normalize();
            double dot = look.dotProduct(toCandidate.normalize());
            if (dot > 0.35D) {
                return false;
            }
        }
        return true;
    }

    public static int computeHardcoreHordeSize(int playerCount, int dayNumber, int globalSpawnCap, Random random) {
        int safePlayers = Math.max(1, playerCount);
        double multiplier = 1.0;
        if (safePlayers >= 2) multiplier += 0.65;
        if (safePlayers >= 3) multiplier += 0.45;
        if (safePlayers >= 4) multiplier += (safePlayers - 3) * 0.25;

        double dayGrowth = 1.0 + Math.min(1.2, Math.max(0, dayNumber - 1) * 0.12);
        double nightVariance = 0.65 + (random.nextDouble() * 0.60);
        int size = (int) Math.round(18.0 * multiplier * dayGrowth * nightVariance);
        return MathHelper.clamp(size, 8, Math.max(12, globalSpawnCap));
    }

    private static BlockPos quantize(BlockPos pos) {
        return new BlockPos((pos.getX() >> 2) << 2, (pos.getY() >> 1) << 1, (pos.getZ() >> 2) << 2);
    }

    public static void clearMobState(Entity entity) {
        long id = entity.getId();
        MOB_LOCKED_LIGHT_LEVEL.remove(id);
        MOB_LOCKED_LIGHT_POS.remove(id);
    }
}
