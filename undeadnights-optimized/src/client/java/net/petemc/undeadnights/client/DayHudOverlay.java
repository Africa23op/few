package net.petemc.undeadnights.client;

import net.fabricmc.fabric.api.client.rendering.v1.hud.HudElementRegistry;
import net.fabricmc.fabric.api.client.rendering.v1.hud.VanillaHudElements;
import net.minecraft.client.MinecraftClient;
import net.minecraft.client.gui.DrawContext;
import net.minecraft.client.render.RenderTickCounter;
import net.minecraft.util.Identifier;
import net.petemc.undeadnights.UndeadNights;

/**
 * Block 3 minimal top-left HUD:
 * Displays ONLY the elapsed survival day counter and the countdown until the next dawn.
 * Does NOT display any "horde incoming" or wave warnings anywhere on screen.
 */
public final class DayHudOverlay {

    private static final Identifier HUD_ID = Identifier.of(UndeadNights.MOD_ID, "day_timer_hud");

    private DayHudOverlay() {}

    public static void register() {
        HudElementRegistry.attachElementBefore(VanillaHudElements.CHAT, HUD_ID, DayHudOverlay::render);
    }

    private static void render(DrawContext context, RenderTickCounter tickCounter) {
        MinecraftClient client = MinecraftClient.getInstance();
        if (client.world == null || client.options.hudHidden) {
            return;
        }

        long timeOfDay = client.world.getTimeOfDay();
        long dayNumber = (timeOfDay / 24000L) + 1L;
        long ticksInDay = Math.floorMod(timeOfDay, 24000L);
        long ticksUntilNextDay = 24000L - ticksInDay;
        long realSecondsRemaining = Math.max(0L, ticksUntilNextDay / 20L);
        long minutes = realSecondsRemaining / 60L;
        long seconds = realSecondsRemaining % 60L;

        String dayLine = "День " + dayNumber;
        String timerLine = String.format("До дня: %02d:%02d", minutes, seconds);

        int x = 8;
        int y = 8;
        int boxWidth = Math.max(client.textRenderer.getWidth(dayLine), client.textRenderer.getWidth(timerLine)) + 12;

        context.fill(x - 4, y - 4, x + boxWidth, y + 24, 0x7A000000);
        context.drawText(client.textRenderer, dayLine, x, y, 0xFFFFFFFF, true);
        context.drawText(client.textRenderer, timerLine, x, y + 11, 0xFFCBD5E1, true);
    }
}
