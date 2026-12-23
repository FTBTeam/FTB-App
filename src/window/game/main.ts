// Same styles as the main window so shared components like the title bar and ads look the same
import '@/styles.css';
import '@/assets/fonts.scss';
import '@/assets/global.scss';
import 'balloon-css/balloon.css';

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './GameApp.vue';

createApp(App)
  // The ad aside reads the settings and accounts stores
  .use(createPinia())
  .mount('#app')