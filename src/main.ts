import './assets/main.css'

import { createApp } from 'vue'

import App from './App.vue'
import { applyTheme, loadTheme } from './services/theme'

applyTheme(loadTheme())

createApp(App).mount('#app')
