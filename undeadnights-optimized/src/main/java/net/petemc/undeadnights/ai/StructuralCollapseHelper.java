package net.petemc.undeadnights.ai;

import net.minecraft.block.BlockState;
import net.minecraft.block.Blocks;
import net.minecraft.entity.FallingBlockEntity;
import net.minecraft.registry.tag.BlockTags;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.math.BlockPos;
import net.minecraft.util.math.Direction;

import java.util.ArrayDeque;
import java.util.HashSet;
import java.util.Queue;
import java.util.Set;

/**
 * Event-driven bounded BFS structural collapse triggered ONLY when a Brute/Mutant breaks
 * a load-bearing pillar or wall block.
 * - Capped at MAX_SEARCH_BLOCKS = 220 to guarantee 20 TPS (never scans whole chunks).
 * - Weak blocks (planks, logs, wool, glass, dirt) break directly on collapse.
 * - Stone/brick clusters up to MAX_FALLING_ENTITIES collapse downwards like gravel.
 */
public final class StructuralCollapseHelper {

    private static final int MAX_SEARCH_BLOCKS = 220;
    private static final int MAX_FALLING_ENTITIES = 24;
    private static final Direction[] CHECK_DIRS = {
            Direction.UP, Direction.NORTH, Direction.SOUTH, Direction.EAST, Direction.WEST
    };

    private StructuralCollapseHelper() {}

    public static void onLoadBearingBlockBroken(ServerWorld world, BlockPos brokenPos) {
        if (world.isClient()) return;

        BlockPos start = brokenPos.up();
        if (isAirOrFluid(world, start)) {
            return;
        }

        // Bounded flood-fill to test if cluster above still reaches a grounded foundation
        Set<BlockPos> visited = new HashSet<>();
        Queue<BlockPos> queue = new ArrayDeque<>();
        queue.add(start.toImmutable());
        visited.add(start.toImmutable());

        boolean hasGroundSupport = false;
        while (!queue.isEmpty() && visited.size() < MAX_SEARCH_BLOCKS) {
            BlockPos current = queue.poll();
            BlockPos below = current.down();

            // Anchored to solid ground outside the broken column
            if (!below.equals(brokenPos) && !visited.contains(below) && isSolidSupport(world, below)) {
                hasGroundSupport = true;
                break;
            }

            for (Direction dir : CHECK_DIRS) {
                BlockPos next = current.offset(dir).toImmutable();
                if (visited.contains(next) || isAirOrFluid(world, next)) {
                    continue;
                }
                visited.add(next);
                queue.add(next);
                if (visited.size() >= MAX_SEARCH_BLOCKS) {
                    // Structure is too massive/far from edges -> consider supported
                    hasGroundSupport = true;
                    break;
                }
            }
        }

        if (hasGroundSupport || visited.isEmpty()) {
            return;
        }

        int fallingSpawned = 0;
        for (BlockPos pos : visited) {
            BlockState state = world.getBlockState(pos);
            if (state.isAir() || state.getBlock().getHardness() < 0) continue;

            if (isFragileMaterial(state)) {
                // Wood planks, wool, glass, dirt shatter on collapse
                world.breakBlock(pos, true);
            } else if (fallingSpawned < MAX_FALLING_ENTITIES) {
                FallingBlockEntity.spawnFromBlock(world, pos, state);
                fallingSpawned++;
            } else {
                world.breakBlock(pos, true);
            }
        }
    }

    private static boolean isFragileMaterial(BlockState state) {
        return state.isIn(BlockTags.PLANKS)
                || state.isIn(BlockTags.LOGS)
                || state.isIn(BlockTags.WOOL)
                || state.isIn(BlockTags.DIRT)
                || state.isOf(Blocks.GLASS)
                || state.isOf(Blocks.GLASS_PANE);
    }

    private static boolean isAirOrFluid(ServerWorld world, BlockPos pos) {
        BlockState state = world.getBlockState(pos);
        return state.isAir() || !state.getFluidState().isEmpty();
    }

    private static boolean isSolidSupport(ServerWorld world, BlockPos pos) {
        BlockState state = world.getBlockState(pos);
        return !state.isAir() && state.getFluidState().isEmpty() && state.isSolidBlock(world, pos);
    }
}
