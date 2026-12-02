import { createApp } from 'vue'
import 'tabler-core-min/dist/css/tabler.min.css'

const query = new URLSearchParams(location.search)
const name = query.get('example') ?? ''
const theme = query.get('theme') === 'dark' ? 'dark' : 'light'
document.documentElement.setAttribute('data-bs-theme', theme)
if (query.get('layout') === 'page') document.body.setAttribute('data-layout', 'page')

const examples = import.meta.glob('../examples/*.vue')
const key = `../examples/${name}.vue`
if (/^[a-z0-9-]+$/.test(name) && Object.hasOwn(examples, key)) {
  const { default: component } = await examples[key]()
  createApp(component).mount('#app')
} else {
  document.getElementById('app').textContent = /^[a-z0-9-]+$/.test(name)
    ? `No example named ${name}.`
    : 'No such example.'
}

function reportHeight() {
  window.parent.postMessage(
    { type: 'tabler-vue-demo:height', height: document.documentElement.scrollHeight },
    location.origin,
  )
}
new ResizeObserver(reportHeight).observe(document.documentElement)
reportHeight()
