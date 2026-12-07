package dev.ftb.app.migration.migrations;

import dev.ftb.app.migration.Migration;
import dev.ftb.app.services.Services;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import java.nio.file.Files;
import java.nio.file.Path;

/**
 * The frontend used to mark the first launch with an empty {@code bin/.first-launch} file. It now stores that in the
 * key value storage instead, so carry the old marker over and existing users aren't treated as new.
 */
public class MigrateFirstLaunchMarker implements Migration {
    private static final Logger LOGGER = LoggerFactory.getLogger(MigrateFirstLaunchMarker.class);
    
    private static final String FIRST_LAUNCHED_KEY = "firstLaunched";

    @Override
    public String id() {
        return "migrate_first_launch_marker";
    }

    @Override
    public boolean migrate(Services services) {
        if (Files.notExists(markerFile(services))) {
            return true; // New install, or never got past the first launch
        }

        var storage = services.storage().keyValue();
        if (storage.get(FIRST_LAUNCHED_KEY) != null) {
            return true;
        }

        if (!storage.put(FIRST_LAUNCHED_KEY, "true")) {
            return false; // Retried next launch
        }

        LOGGER.info("Migrated first launch marker to key value storage");
        return true;
    }

    @Override
    public void cleanup(Services services) {
        try {
            Files.deleteIfExists(markerFile(services));
        } catch (Exception e) {
            LOGGER.warn("Failed to delete old first launch marker", e);
        }
    }

    private static Path markerFile(Services services) {
        return services.paths().binDir().resolve(".first-launch");
    }
}
