package net.petemc.undeadnights.ai;

import net.minecraft.block.BlockState;
import net.minecraft.block.DoorBlock;
import net.minecraft.entity.mob.MobEntity;
import net.minecraft.registry.tag.BlockTags;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.MathHelper;

import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Shared multi-zombie block breaking & underground tunneling coordinator:
 * - Doors NEVER break from 1 lone zombie: requires >= 2 zombies pressing against the door;
 *   more attached zombies accelerate door breach speed.
 * - Underground digging: dirt breaks slower than player speed (0.38x), stone/hard blocks even
 *   slower (0.16x), and cooperative digging pools progress across all zombies hitting the block.
 */
public final class CooperativeBreakManager {

    private static final class SharedBreakEntry {
        float progress;
        long lastUpdatedTick;
        final Set<UUID> attackers = ConcurrentHashMap.newKeySet();
    }

    private static final Map<BlockPos, SharedBreakEntry> ACTIVE_BREAKS = new ConcurrentHashMap<>();
    private static final long STALE_TICKS = 40L;

    private CooperativeBreakManager() {}

    /**
     * Applies cooperative break progress for one zombie tick.
     * @return true if the block was destroyed on this contribution.
     */
    public static boolean contributeBreakProgress(
            ServerWorld world,
            MobEntity mob,
            BlockPos pos,
            BlockState state,
            float baseStep
    ) {
        BlockPos key = pos.toImmutable();
        long now = world.getTime();

        SharedBreakEntry entry = ACTIVE_BREAKS.computeIfAbsent(key, k -> new SharedBreakEntry());
        if (now - entry.lastUpdatedTick > STALE_TICKS) {
            entry.progress = 0.0F;
            entry.attackers.clear();
        }
        entry.lastUpdatedTick = now;
        entry.attackers.add(mob.getUuid());

        int attackerCount = entry.attackers.size();

        // Doors only break when >= 2 zombies push/press together
        if (state.getBlock() instanceof DoorBlock && attackerCount < 2) {
            world.setBlockBreakingInfo(mob.getId(), key, 0);
            return false;
        }

        float hardness = Math.max(0.2F, state.getBlock().getHardness());
        float materialSpeedFactor;
        if (state.isIn(BlockTags.SHOVEL_MINEABLE)) {
            materialSpeedFactor = 0.38F; // Dirt/sand slower than player
        } else if (state.isIn(BlockTags.PICKAXE_MINEABLE) || hardness >= 1.5F) {
            materialSpeedFactor = 0.16F; // Stone/hard blocks much slower than player
        } else {
            materialSpeedFactor = 0.55F;
        }

        // Cooperative speed bonus for multiple zombies piling onto the same block
        float coopMultiplier = 1.0F + Math.min(3.5F, (attackerCount - 1) * 0.45F);
        float requiredWork = Math.max(1.0F, hardness * 2.5F);
        entry.progress += baseStep * materialSpeedFactor * coopMultiplier;

        if (entry.progress >= requiredWork) {
            ACTIVE_BREAKS.remove(key);
            world.setBlockBreakingInfo(mob.getId(), key, -1);
            world.breakBlock(key, true);
            ZombieSensoryManager.recordSoundNoise(world, key, 75);
            return true;
        }

        int stage = MathHelper.clamp((int) ((entry.progress / requiredWork) * 10.0F), 0, 9);
        world.setBlockBreakingInfo(mob.getId(), key, stage);
        return false;
    }

    /**
     * Cave horde readiness threshold: requires at least 60%–70% of spawned horde gathered
     * before launching the synchronized tunnel breach toward underground players.
     */
    public static boolean isCaveHordeGathered(int gatheredNearAnchor, int expectedWaveSize) {
        if (expectedWaveSize <= 0) return true;
        return ((double) gatheredNearAnchor / (double) expectedWaveSize) >= 0.65D;
    }

    public static void cleanupStale(long worldTick) {
        if ((worldTick % 100L) != 0L || ACTIVE_BREAKS.isEmpty()) return;
        ACTIVE_BREAKS.entrySet().removeIf(e -> (worldTick - e.getValue().lastUpdatedTick) > STALE_TICKS * 2L);
    }
}
