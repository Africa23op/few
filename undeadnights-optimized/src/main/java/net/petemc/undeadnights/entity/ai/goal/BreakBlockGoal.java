package net.petemc.undeadnights.entity.ai.goal;

import net.minecraft.block.AirBlock;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.DoorBlock;
import net.minecraft.entity.Entity;
import net.minecraft.entity.LivingEntity;
import net.minecraft.entity.ai.goal.Goal;
import net.minecraft.entity.mob.ZombieEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.Hand;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;
import net.minecraft.util.math.MathHelper;
import net.minecraft.world.World;
import net.petemc.undeadnights.UndeadNights;
import net.petemc.undeadnights.ai.CooperativeBreakManager;
import net.petemc.undeadnights.ai.GearAndLadderHelper;
import net.petemc.undeadnights.ai.StructuralCollapseHelper;
import net.petemc.undeadnights.casts.BlockBreakingZombie;
import net.petemc.undeadnights.command.HordeMobsCommand;
import net.petemc.undeadnights.config.MainConfig;
import net.petemc.undeadnights.entity.EliteZombieEntity;
import net.petemc.undeadnights.entity.HordeZombieEntity;

public class BreakBlockGoal extends Goal {
    private final ZombieEntity mob;
    private final float breakProgressPerTick = 0.04f;
    private BlockPos targetBlock;
    private float scaledTargetDestroyTime;
    private float breakProgress;
    private float ratio;
    private int lastBreakStage = -1;
    private int retryCooldownTicks = 0;

    public BreakBlockGoal(ZombieEntity mob) {
        this.mob = mob;
    }

    public static float blockPosDistance(Entity entity, BlockPos pos) {
        if (pos == null) {
            return Float.MAX_VALUE;
        }
        return blockPosDistance(entity.getBlockPos(), pos);
    }

    public static float blockPosDistance(BlockPos pos1, BlockPos pos2) {
        float x = (pos1.getX() - pos2.getX());
        float y = (pos1.getY() - pos2.getY());
        float z = (pos1.getZ() - pos2.getZ());
        return MathHelper.sqrt(x * x + y * y + z * z);
    }

    @Override
    public boolean shouldRunEveryTick() {
        return false;
    }

    @Override
    public boolean shouldContinue() {
        return targetBlock != null
                && blockPosDistance(mob, targetBlock) <= 3.0f
                && !mob.getEntityWorld().getBlockState(targetBlock).isAir();
    }

    @Override
    public void start() {
        lastBreakStage = -1;
        setZombieBreakingState(true);
    }

    @Override
    public boolean canStop() {
        return false;
    }

    @Override
    public void tick() {
        if (targetBlock == null || !(mob.getEntityWorld() instanceof ServerWorld serverWorld)) {
            return;
        }
        BlockState currentState = serverWorld.getBlockState(targetBlock);
        if (currentState.isAir()) {
            targetBlock = null;
            return;
        }

        mob.swingHand(Hand.MAIN_HAND);
        float step = (breakProgressPerTick * 2.0f) * GearAndLadderHelper.getPickaxeMiningMultiplier(mob);
        boolean broken = CooperativeBreakManager.contributeBreakProgress(serverWorld, mob, targetBlock, currentState, step);
        if (broken) {
            if (GearAndLadderHelper.isBruteOrElite(mob)) {
                StructuralCollapseHelper.onLoadBearingBlockBroken(serverWorld, targetBlock);
            }
            targetBlock = null;
        }
    }

    @Override
    public void stop() {
        if (targetBlock != null) {
            mob.getEntityWorld().setBlockBreakingInfo(mob.getId(), targetBlock, -1);
        }
        breakProgress = 0;
        lastBreakStage = -1;
        targetBlock = null;
        scaledTargetDestroyTime = 0;
        retryCooldownTicks = 10 + (mob.getId() & 3);
        setZombieBreakingState(false);
        mob.getNavigation().recalculatePath();
    }

    private void setZombieBreakingState(boolean breaking) {
        if (this.mob instanceof HordeZombieEntity hordeZombie) {
            hordeZombie.setBreakingBlock(breaking);
        } else if (this.mob instanceof EliteZombieEntity eliteZombie) {
            eliteZombie.setBreakingBlock(breaking);
        } else if (this.mob instanceof BlockBreakingZombie zombie) {
            zombie.setBreakingBlock(breaking);
        }
    }

    @Override
    public boolean canStart() {
        if (!HordeMobsCommand.hordeZombiesCanBreakBlocks) {
            return false;
        }

        if (retryCooldownTicks > 0) {
            retryCooldownTicks--;
            return false;
        }

        LivingEntity targetEntity = mob.getTarget();
        if (targetEntity == null) {
            retryCooldownTicks = 10;
            return false;
        }

        if (!mob.getNavigation().isIdle()) {
            return false;
        }

        if (this.mob.getRandom().nextFloat() < 0.5F) {
            retryCooldownTicks = 6;
            return false;
        }

        final World world = mob.getEntityWorld();
        final Direction direction = mob.getHorizontalFacing();

        BlockPos blockPos = mob.getBlockPos().add(direction.getVector()).add(0, 1, 0);

        int yDistance = Math.abs(targetEntity.getBlockY() - mob.getBlockY());
        int yCheckModifier = yDistance > 2 ? (targetEntity.getBlockY() > mob.getY() ? 1 : -2) : -1;

        BlockState state = world.getBlockState(blockPos);
        Block block = state.getBlock();

        if (block instanceof AirBlock || block.canMobSpawnInside(state)) {
            blockPos = blockPos.add(0, yCheckModifier, 0);
            state = world.getBlockState(blockPos);
            block = state.getBlock();
            if (block instanceof AirBlock || block.canMobSpawnInside(state)) {
                retryCooldownTicks = 12 + (mob.getId() & 3);
                return false;
            }
        }

        float destroyTime = state.getBlock().getHardness();
        scaledTargetDestroyTime = destroyTime * 2.0f;
        if (MainConfig.getPrintDebugMessages()) {
            UndeadNights.LOGGER.info(
                    "Block: {} destroyTime: {} Stage: {}",
                    block,
                    destroyTime,
                    UndeadNights.difficultyConfig.getCurrentDifficultyLevel()
                            .getDifficultySettingsHordeMobs().getBlockBreakingTier()
            );
        }

        if (block instanceof DoorBlock && destroyTime == 3.0f) {
            targetBlock = blockPos;
            ratio = 10.0f / scaledTargetDestroyTime;
            return true;
        }

        if (scaledTargetDestroyTime < 0) {
            retryCooldownTicks = 20;
            return false;
        }
        if ((destroyTime > 0.6f) && (HordeMobsCommand.hordeZombiesBlockBreakingTier <= 1)) {
            retryCooldownTicks = 20;
            return false;
        }
        if ((destroyTime > 3.0f) && (HordeMobsCommand.hordeZombiesBlockBreakingTier == 2)) {
            retryCooldownTicks = 20;
            return false;
        }
        if ((destroyTime > 20.0f) && (HordeMobsCommand.hordeZombiesBlockBreakingTier == 3)) {
            retryCooldownTicks = 20;
            return false;
        }
        if (destroyTime > 75.0f) {
            retryCooldownTicks = 20;
            return false;
        }

        if (destroyTime >= 50.0f) {
            scaledTargetDestroyTime = 25.0f;
        }

        targetBlock = blockPos;
        ratio = 10.0f / scaledTargetDestroyTime;
        return true;
    }
}
