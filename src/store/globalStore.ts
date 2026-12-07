import { defineStore } from 'pinia';
import {ImagePreview, PackProvider} from "@/core/types/appTypes.ts";

type GlobalStore = {
  createInstanceVisible: boolean;
  onboardingVisible: boolean;
  imagePreview: ImagePreview | null;
  modpackPreview: {
    provider: PackProvider,
    id: number;
    // For previews opened somewhere that handles installing itself, like onboarding's pack picker
    hideInstall?: boolean;
  } | null;
}

export const useGlobalStore = defineStore("global", {
  state: (): GlobalStore => {
    return {
      createInstanceVisible: false,
      onboardingVisible: false,
      imagePreview: null,
      modpackPreview: null
    }
  },

  actions: {
    updateCreateInstanceVisibility(visible: boolean) {
      this.createInstanceVisible = visible;
    },
    setOnboardingVisible(visible: boolean) {
      this.onboardingVisible = visible;
    },
    openImagePreview(image: ImagePreview) {
      this.imagePreview = image;
    },
    closeImagePreview() {
      this.imagePreview = null;
    },
    openModpackPreview(id: number, provider: PackProvider, options: { hideInstall?: boolean } = {}) {
      this.modpackPreview = { provider, id, ...options };
    },
    closeModpackPreview() {
      this.modpackPreview = null;
    },
  }
})