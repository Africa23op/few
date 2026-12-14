package net.petemc.undeadnights.ai;

import net.fabricmc.fabric.api.entity.event.v1.ServerLivingEntityEvents;
import net.fabricmc.fabric.api.event.player.AttackBlockCallback;
import net.fabricmc.fabric.api.event.player.PlayerBlockBreakEvents;
import net.fabricmc.fabric.api.event.player.UseBlockCallback;
import net.minecraft.block.BarrelBlock;
import net.minecraft.block.Block;
import net.minecraft.block.BlockState;
import net.minecraft.block.ChestBlock;
import net.minecraft.block.DoorBlock;
import net.minecraft.block.FenceGateBlock;
import net.minecraft.block.NoteBlock;
import net.minecraft.block.TrapdoorBlock;
import net.minecraft.registry.tag.DamageTypeTags;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.util.ActionResult;

/**
 * Replaces incompatible 1.21.0 / 1.21.4 ZombieAwareness + CoroUtil + Cataclysm10 hooks
 * with native Fabric 1.21.11 event listeners (0 fragile mixins):
 * - PlayerBlockBreakEvents.AFTER -> mining/breaking block sound attraction
 * - AttackBlockCallback -> periodic rhythmic hitting sound while digging
 * - UseBlockCallback -> doors, trapdoors, chests, note blocks attract zombies
 * - ServerLivingEntityEvents.AFTER_DAMAGE -> explosion shockwave sound & blood drip
 */
public final class ModpackCompatibilityHooks {

    private ModpackCompatibilityHooks() {}

    public static void register() {
        // Adapted from ZombieAwareness MixinServerPlayerGameMode (block break)
        PlayerBlockBreakEvents.AFTER.register((world, player, pos, state, blockEntity) -> {
            if (!world.isClient() && world instanceof ServerWorld serverWorld && !player.isCreative()) {
                float hardness = state.getHardness(world, pos);
                int strength = hardness >= 1.5F ? 78 : 52;
                ZombieSensoryManager.recordSoundNoise(serverWorld, pos, strength);
            }
        });

        // Adapted from ZombieAwareness ZAConfigGeneral.blockHittingEvent_OddsTo1
        AttackBlockCallback.EVENT.register((player, world, hand, pos, direction) -> {
            if (!world.isClient() && world instanceof ServerWorld serverWorld && !player.isCreative()) {
                if (world.getRandom().nextInt(4) == 0) {
                    ZombieSensoryManager.recordSoundNoise(serverWorld, pos, 36);
                }
            }
            return ActionResult.PASS;
        });

        // Adapted from ZombieAwareness MixinNoteBlock / MixinPlaySound for loud interactables
        UseBlockCallback.EVENT.register((player, world, hand, hitResult) -> {
            if (!world.isClient() && world instanceof ServerWorld serverWorld && !player.isSpectator()) {
                BlockState state = world.getBlockState(hitResult.getBlockPos());
                Block block = state.getBlock();
                if (block instanceof DoorBlock
                        || block instanceof TrapdoorBlock
                        || block instanceof FenceGateBlock
                        || block instanceof ChestBlock
                        || block instanceof BarrelBlock
                        || block instanceof NoteBlock) {
                    int strength = block instanceof NoteBlock ? 85 : 58;
                    ZombieSensoryManager.recordSoundNoise(serverWorld, hitResult.getBlockPos(), strength);
                }
            }
            return ActionResult.PASS;
        });

        // Adapted from ZombieAwareness MixinExplosion + blood trail reinforcement
        ServerLivingEntityEvents.AFTER_DAMAGE.register((entity, source, baseDamageTaken, damageTaken, blocked) -> {
            if (entity.getEntityWorld() instanceof ServerWorld serverWorld && damageTaken > 0.5F) {
                if (source.isIn(DamageTypeTags.IS_EXPLOSION)) {
                    ZombieSensoryManager.recordSoundNoise(serverWorld, entity.getBlockPos(), 100);
                }
            }
        });
    }
}
