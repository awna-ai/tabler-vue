import { hasInjectionContext, inject, provide } from 'vue'
import type { App, InjectionKey } from 'vue'
import type { ThemeController } from './types.js'

const themeKey: InjectionKey<ThemeController> = Symbol('tabler-vue.theme')

/** Provides one controller to an app or the current component's descendants. */
export function provideTheme(controller: ThemeController, app?: App): ThemeController {
  if (app) app.provide(themeKey, controller)
  else provide(themeKey, controller)
  return controller
}

/** Returns the provided controller from setup or `app.runWithContext()`. */
export function useTheme(): ThemeController {
  if (!hasInjectionContext())
    throw new Error('useTheme() must be called in setup() or inside app.runWithContext()')
  const controller = inject(themeKey, null)
  if (!controller) throw new Error('useTheme() needs provideTheme() in an ancestor component')
  return controller
}
