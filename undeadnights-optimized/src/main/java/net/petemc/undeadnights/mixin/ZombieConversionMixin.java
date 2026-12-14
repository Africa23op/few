package net.petemc.undeadnights.mixin;

import net.minecraft.entity.mob.ZombieEntity;
import net.minecraft.server.world.ServerWorld;
import net.minecraft.world.Difficulty;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Redirect;

/**
 * Block 2.2 rule: guarantees 100% Villager -> Zombie Villager conversion on any difficulty
 * by making vanilla's infectVillager check treat difficulty as HARD during onKilledOther.
 */
@Mixin(ZombieEntity.class)
public class ZombieConversionMixin {

    @Redirect(
            method = "onKilledOther",
            at = @At(
                    value = "INVOKE",
                    target = "Lnet/minecraft/server/world/ServerWorld;getDifficulty()Lnet/minecraft/world/Difficulty;"
            )
    )
    private Difficulty undeadnights_forceFullVillagerConversion(ServerWorld world) {
        return Difficulty.HARD;
    }
}
