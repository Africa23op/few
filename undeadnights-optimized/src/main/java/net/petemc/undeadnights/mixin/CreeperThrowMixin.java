package net.petemc.undeadnights.mixin;

import net.minecraft.entity.mob.CreeperEntity;
import net.petemc.undeadnights.ai.RageAndThrowController;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

/**
 * Triggers immediate ignition when a creeper thrown by a Brute hits a wall or roof.
 */
@Mixin(CreeperEntity.class)
public class CreeperThrowMixin {

    @Inject(method = "tick", at = @At("TAIL"))
    private void undeadnights_tickBallisticImpact(CallbackInfo ci) {
        CreeperEntity self = (CreeperEntity) (Object) this;
        if (!self.getEntityWorld().isClient()) {
            RageAndThrowController.tickThrownCreeperImpact(self);
        }
    }
}
