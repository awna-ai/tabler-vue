import '@tabler/core/dist/css/tabler.min.css'
import { config } from 'vitest-browser-vue'

// The renderer stubs transitions by default; overlay state classes need the real transition hooks.
config.global.stubs = { ...config.global.stubs, transition: false, 'transition-group': false }
