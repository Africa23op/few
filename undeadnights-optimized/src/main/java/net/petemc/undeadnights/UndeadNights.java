package net.petemc.undeadnights;

import net.fabricmc.api.ModInitializer;
import net.fabricmc.fabric.api.object.builder.v1.entity.FabricDefaultAttributeRegistry;
import net.petemc.undeadnights.ai.ModpackCompatibilityHooks;
import net.petemc.undeadnights.command.ModCommands;
import net.petemc.undeadnights.config.HordeConfig;
import net.petemc.undeadnights.config.MainConfig;
import net.petemc.undeadnights.config.difficulty.DifficultyConfig;
import net.petemc.undeadnights.config.difficulty.DifficultyConfigLoader;
import net.petemc.undeadnights.effect.ModEffects;
import net.petemc.undeadnights.entity.DemolitionZombieEntity;
import net.petemc.undeadnights.entity.EliteZombieEntity;
import net.petemc.undeadnights.entity.HordeZombieEntity;
import net.petemc.undeadnights.entity.ModEntities;
import net.petemc.undeadnights.event.ModEntitySleepEvents;
import net.petemc.undeadnights.event.ModServerEntityEvents;
import net.petemc.undeadnights.event.ModServerLifecycleEvents;
import net.petemc.undeadnights.item.ModCreativeModeTabs;
import net.petemc.undeadnights.item.ModItems;
import net.petemc.undeadnights.potion.ModPotions;
import net.petemc.undeadnights.sound.UndeadNightsSounds;
import net.petemc.undeadnights.util.StateSaverAndLoader;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

public class UndeadNights implements ModInitializer {
    public static final String MOD_ID = "undeadnights";
    public static final String MOD_NAME = "Undead Nights";
    public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);
    public static int globalSpawnCounter = 0;
    public static StateSaverAndLoader serverState = null;
    public static DifficultyConfig difficultyConfig = null;
    public static boolean automaticDifficultyProgressionActive = false;

    @Override
    public void onInitialize() {
        LOGGER.info("Initializing the {} Mod (1.21.11 Tactical & Anti-Lag Edition)", MOD_NAME);
        MainConfig.loadConfig();
        HordeConfig.loadConfig();
        DifficultyConfigLoader.loadConfig();
        ModItems.registerItems();
        ModServerEntityEvents.registerEvents();
        ModServerLifecycleEvents.registerEvents();
        ModEntitySleepEvents.registerEvents();
        ModpackCompatibilityHooks.register();
        ModCommands.registerCommands();
        UndeadNightsSounds.registerSounds();
        ModEffects.registerEffects();
        ModEntities.initModEntities();
        ModPotions.registerPotions();
        ModCreativeModeTabs.registerItemGroups();

        FabricDefaultAttributeRegistry.register(ModEntities.HORDE_ZOMBIE, HordeZombieEntity.createAttributes());
        FabricDefaultAttributeRegistry.register(ModEntities.DEMOLITION_ZOMBIE, DemolitionZombieEntity.createAttributes());
        FabricDefaultAttributeRegistry.register(ModEntities.ELITE_ZOMBIE, EliteZombieEntity.createAttributes());
    }
}
