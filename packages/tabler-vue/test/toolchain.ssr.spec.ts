import { renderToString } from '@vue/server-renderer'
import { expect, test } from 'vitest'
import { createSSRApp } from 'vue'
import FixtureBadge from './fixtures/FixtureBadge.vue'

test('renders badge classes without browser globals', async () => {
  const html = await renderToString(createSSRApp(FixtureBadge, { color: 'success' }))
  expect(html).toContain('badge bg-success')
})
