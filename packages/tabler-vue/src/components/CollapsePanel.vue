<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { afterTransition } from '../layer/transition.js'
import { collapsePhases, type CollapsePhase } from '../tokens/collapse.js'

// Bootstrap's collapse, driven by a Vue `<Transition>` (D3): the panel moves its height under `.collapsing` and
// rests as `.collapse` or `.collapse.show`. Tabler's CSS gives `.collapsing` its height transition and drops it under
// reduced motion, so a panel with no transition rests at once.
defineOptions({ inheritAttrs: false })
// `instant` rests the panel at once with no height move, for a panel the page's CSS already shows (a navbar's menu
// above its breakpoint), where a move would shrink a visible menu to nothing and back.
const props = defineProps<{ open: boolean; instant?: boolean | undefined }>()
defineSlots<{ default?: () => unknown }>()

const phase = ref<CollapsePhase>(props.open ? 'shown' : 'hidden')
const phaseClass = computed(() => collapsePhases[phase.value])

function reflow(element: HTMLElement): void {
  element.getBoundingClientRect()
}

// Each move bumps the run, so a move reversed or unmounted before its height is set never sets it.
let run = 0
let cancelWait = () => {}
function stop(): void {
  run++
  cancelWait()
  cancelWait = () => {}
}

function move(target: Element, done: () => void, opening: boolean): void {
  const panel = target as HTMLElement
  if (props.instant) {
    // A move cut short here may have pinned an inline height; the panel rests on its classes alone.
    stop()
    panel.style.height = ''
    phase.value = opening ? 'shown' : 'hidden'
    done()
    return
  }
  // Measured before the class changes: a panel at rest shows its full height (or none while hidden), and a panel
  // turning back mid-move shows where it is now.
  const from = panel.getBoundingClientRect().height
  stop()
  const mine = run
  phase.value = opening ? 'showing' : 'hiding'
  // Once Vue has written `.collapsing`, pin the panel at its measured height, flush it, then set the end height, so
  // the transition runs from where the panel is.
  void nextTick(() => {
    if (mine !== run) return
    panel.style.height = `${String(from)}px`
    reflow(panel)
    panel.style.height = opening ? `${String(panel.scrollHeight)}px` : '0px'
    // A reversed or unmounted move cancels this wait in `stop`.
    cancelWait = afterTransition([panel], () => {
      phase.value = opening ? 'shown' : 'hidden'
      panel.style.height = ''
      done()
    })
  })
}

onBeforeUnmount(stop)
</script>

<template>
  <Transition
    :css="false"
    @enter="(el, done) => move(el, done, true)"
    @leave="(el, done) => move(el, done, false)"
  >
    <div v-show="open" v-bind="$attrs" :class="phaseClass"><slot /></div>
  </Transition>
</template>
