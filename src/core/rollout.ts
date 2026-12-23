import { constants, storageKeys } from '@/core/constants.ts';
import { createLogger } from '@/core/logger.ts';
import { sendMessage } from '@/core/websockets/websocketsApi.ts';
import {fnv1a} from "@/utils";
import {retrying} from "@/utils/helpers/asyncHelpers.ts";

const logger = createLogger("rollout.ts");

export type RolloutFlag = "adsDynamicSlot";
type FlagsResponse = Partial<Record<RolloutFlag, number>>;

// Only set once a request succeeds, so a failure gets tried again next time
let cachedFlags: FlagsResponse | null = null;

async function loadFlags(): Promise<FlagsResponse> {
  const res = await fetch(`${constants.metaApi}/app/flags`, { signal: AbortSignal.timeout(5_000) });
  if (!res.ok) {
    throw new Error(`Rollout flags request returned ${res.status}`);
  }

  return await res.json() ?? {};
}

export function rolloutBucket(flag: RolloutFlag, installId: string) {
  return fnv1a(`${flag}:${installId}`) % 100;
}

export async function isInRollout(flag: RolloutFlag): Promise<boolean> {
  try {
    cachedFlags ??= await retrying(loadFlags);

    const percentage = cachedFlags[flag] ?? 0;
    if (percentage <= 0) {
      return false;
    }

    if (percentage >= 100) {
      return true;
    }

    const { response: installId } = await sendMessage("storage.get", { key: storageKeys.installId });
    if (!installId) {
      logger.warn(`No install ID available, leaving rollout '${flag}' off`);
      return false;
    }

    const inRollout = rolloutBucket(flag, installId) < percentage;
    logger.info(`Rollout '${flag}' at ${percentage}%, this install is ${inRollout ? "in" : "out"}`);
    return inRollout;
  } catch (e) {
    logger.warn(`Failed to work out rollout '${flag}', leaving it off`, e);
    return false;
  }
}
