import {defineStore} from "pinia";
import {z} from "zod";
import {constants} from "@/core/constants.ts";

export const rolloutOverrides = ['flag', 'on', 'off'] as const;
export type RolloutOverridesKeys = typeof rolloutOverrides[number];

const storeValidator = z.object({
  ads: z.object({
    enabled: z.boolean().default(true),
    dynamicSlot: z.enum(rolloutOverrides).default('flag')
  }),
})

type DevState = z.infer<typeof storeValidator>

const createDefaults = (): DevState => ({
  ads: {
    enabled: true,
    dynamicSlot: 'flag'
  }
});

export const useDevStore = defineStore("dev", {
  state: (): DevState => {
    if (constants.isProduction) {
      return createDefaults();
    }
    
    try {
      const item = localStorage.getItem("ftb:dev");
      if (item !== null) {
        const valid = storeValidator.safeParse(JSON.parse(item));
        if (!valid.error) {
          return valid.data;
        }
      }
    } catch (e) {
      console.log(e)
    }
    
    return createDefaults();
  },
  actions: {}
});

export function devStoreSubscribe() {
  // Always save to store.
  const store = useDevStore();
  
  store.$subscribe((mutation, state) => {
    if (constants.isProduction) {
      return;
    }
    
    if (mutation.storeId !== "dev") {
      return;
    }

    const valid = storeValidator.safeParse(state);
    if (!valid.error) {
      localStorage.setItem('ftb:dev', JSON.stringify(valid.data))
    }
  })
}