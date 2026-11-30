<script setup lang="ts">
</script>

<template>
  <div class="ad-preview px-8">
    <div class="ad-preview-stage">
      <div class="ad-preview-window w-[600px] h-[290px] bg-dark-bg-gray rounded-t-lg border border-white/10 overflow-hidden flex flex-col">
        <div class="bg-black/20 w-full h-[24px] flex items-center justify-between pl-3 pr-1">
          <div class="w-12 h-1.5 bg-white/15 rounded-full"></div>
          <div class="flex items-center">
            <div class="mock-window-button"><span class="mock-minimise" /></div>
            <div class="mock-window-button"><span class="mock-maximise" /></div>
            <div class="mock-window-button"><span class="mock-close" /></div>
          </div>
        </div>
        <div class="flex flex-1 min-h-0">
          <div class="w-[40px] bg-dark-bg-gray-lighter flex flex-col items-center gap-2.5 py-3">
            <div v-for="i in 5" :key="i" class="w-5 h-5 rounded-md" :class="i === 1 ? 'bg-blue-400/70' : 'bg-white/10'"></div>
            <div class="mt-auto w-5 h-5 rounded-full bg-white/15"></div>
          </div>
          <div class="mock-grid flex-1 grid grid-cols-4 auto-rows-[52px] p-4 gap-4 overflow-hidden">
            <div v-for="i in 16" :key="i" class="bg-white/10 rounded"></div>
          </div>
          <div class="mock-ad-column w-[200px] bg-black overflow-hidden flex flex-col gap-6 p-4 pb-0">
            <div class="mock-ad h-[100px] rounded-lg"><span class="mock-ad-tag">Ad</span></div>
            <div class="mock-ad mock-ad-late flex-1 rounded-t-lg"><span class="mock-ad-tag">Ad</span></div>
          </div>
        </div>
      </div>
    </div>
    <div class="ad-preview-line" />
    <div class="ad-preview-glow" />
  </div>
</template>

<style lang="scss" scoped>
.ad-preview {
  position: relative;
}
.ad-preview-stage {
  overflow-x: visible;
  overflow-y: clip;
  padding-top: 50px;
  margin-top: -50px;
  perspective: 1200px;
  pointer-events: none;
}

.ad-preview-window {
  position: relative;
  transform-origin: bottom center;
  transform: rotateX(6deg);
  box-shadow:
    0 -14px 40px -8px rgb(0 0 0 / .6),
    0 0 0 1px rgb(0 0 0 / .4),
    inset 0 1px 0 rgb(255 255 255 / .08);
  animation: ad-preview-rise .9s cubic-bezier(.2, .8, .2, 1) both;

  &::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: linear-gradient(to top, rgb(96 165 250 / .14), transparent 35%);
  }
}

.ad-preview-line {
  --slot-gradient: linear-gradient(to right, transparent, rgb(96 165 250 / .35) 20%, rgb(191 219 254 / .75) 50%, rgb(96 165 250 / .35) 80%, transparent);

  position: absolute;
  bottom: 0;
  left: -20%;
  right: -20%;
  height: 1px;
  background: var(--slot-gradient);

  &::after {
    content: '';
    position: absolute;
    inset: -2px 10%;
    background: var(--slot-gradient);
    filter: blur(4px);
    opacity: .8;
  }
}

.ad-preview-glow {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  height: 70px;
  pointer-events: none;
  background: radial-gradient(ellipse 50% 100% at top, rgb(96 165 250 / .22), transparent 70%);
}

.mock-window-button {
  width: 20px;
  height: 16px;
  display: grid;
  place-items: center;

  span {
    display: block;
    width: 7px;
    height: 7px;
  }
}

.mock-minimise {
  height: 1px !important;
  background: rgb(255 255 255 / .4);
}

.mock-maximise {
  border: 1px solid rgb(255 255 255 / .4);
}

.mock-close {
  position: relative;

  &::before,
  &::after {
    content: '';
    position: absolute;
    top: 50%;
    left: -1px;
    right: -1px;
    height: 1px;
    background: rgb(255 255 255 / .4);
    transform: rotate(45deg);
  }

  &::after {
    transform: rotate(-45deg);
  }
}

.mock-grid {
  mask-image: linear-gradient(to bottom, #000 35%, transparent 95%);
}

.mock-ad-column {
  perspective: 500px;
}

@property --mock-ad-tilt-x {
  syntax: '<number>';
  inherits: true;
  initial-value: 0;
}

@property --mock-ad-tilt-y {
  syntax: '<number>';
  inherits: true;
  initial-value: 0;
}

.mock-ad {
  position: relative;
  overflow: hidden;
  background: linear-gradient(135deg, rgb(96 165 250 / .5), rgb(167 139 250 / .4));
  border: 1px solid rgb(191 219 254 / .3);
  transform: translateZ(12px) rotateX(calc(var(--mock-ad-tilt-x) * 1deg)) rotateY(calc(var(--mock-ad-tilt-y) * 1deg));
  box-shadow:
    calc(var(--mock-ad-tilt-y) * -1px) calc(var(--mock-ad-tilt-x) * 2px) 18px rgb(0 0 0 / .45),
    0 0 14px rgb(96 165 250 / .12);
  animation:
    mock-ad-tilt-x 5.3s ease-in-out infinite alternate,
    mock-ad-tilt-y 7.7s ease-in-out infinite alternate;
  
  &::after {
    content: '';
    position: absolute;
    inset: 0;
    pointer-events: none;
    background: radial-gradient(circle at center, rgb(255 255 255 / .2), transparent 45%) no-repeat;
    background-size: 200% 200%;
    background-position: calc(50% + var(--mock-ad-tilt-y) * 7%) calc(50% - var(--mock-ad-tilt-x) * 9%);
  }
}

.mock-ad-late {
  animation-delay: -3.1s, -5.4s;
}

.mock-ad-tag {
  position: absolute;
  top: 6px;
  left: 6px;
  padding: 0 4px;
  border-radius: 3px;
  font-size: 9px;
  font-weight: 700;
  line-height: 14px;
  color: rgb(255 255 255 / .9);
  background: rgb(0 0 0 / .35);
}

@keyframes mock-ad-tilt-x {
  from {
    --mock-ad-tilt-x: -5;
  }
  to {
    --mock-ad-tilt-x: 5;
  }
}

@keyframes mock-ad-tilt-y {
  from {
    --mock-ad-tilt-y: -7;
  }
  to {
    --mock-ad-tilt-y: 7;
  }
}

@keyframes ad-preview-rise {
  from {
    transform: translateY(100%) rotateX(6deg);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ad-preview-window,
  .mock-ad {
    animation: none;
  }
}
</style>