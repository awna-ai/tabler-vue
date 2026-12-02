import { computed, nextTick, useAttrs, useId, type ComputedRef, type Ref, type ShallowRef } from 'vue'
import type { TColorInputColor } from '../tokens/form.js'

/** One option of a check group (`TCheck` with `options`), a radio group (`TRadio`) or a select group (`TSelectGroup`). */
export interface TChoiceOption {
  value: string
  label: string
  description?: string | undefined
  disabled?: boolean | undefined
}

/**
 * One option of a `TImageCheck`. `label` names the option (its input's `aria-label`, and its caption with
 * `captions`); `src` is the picture, which the `image` slot may replace.
 */
export interface TImageCheckOption {
  value: string
  label: string
  src?: string | undefined
  disabled?: boolean | undefined
}

/** One option of a `TColorInput`: `label` names the swatch (its input's `aria-label`), `color` paints it. */
export interface TColorInputOption {
  value: string
  label: string
  color: TColorInputColor
  disabled?: boolean | undefined
}

/** One option of a `TSelect`: a native `<option>`, so it has no description. */
export interface TSelectOption {
  value: string
  label: string
  disabled?: boolean | undefined
}

/** The input's classes for a control's validation state; invalid wins, as in `useFieldControl`. */
export function choiceInputClass(invalid: boolean, valid: boolean): string {
  return invalid ? 'form-check-input is-invalid' : valid ? 'form-check-input is-valid' : 'form-check-input'
}

/**
 * After a press writes the model, the inputs follow the model again once the parent has re-rendered. Vue patches
 * `checked` only when its bound value changes, so without this a parent that rejects or changes the value would leave
 * the box, or a different radio, checked against its model.
 */
export function resyncChecked(
  inputs: () => Iterable<HTMLInputElement>,
  checked: (input: HTMLInputElement) => boolean,
): void {
  void nextTick(() => {
    for (const input of inputs()) input.checked = checked(input)
  })
}

/**
 * The model of a group of radios, or of checkboxes with `multiple`, each input a direct choice of one option's value:
 * `TSelectGroup`, `TImageCheck` and `TColorInput`. One choice writes the chosen option's value; `multiple` writes the
 * checked options' values, in the order they were checked, as a new array. Radios that share a name are one group: Tab
 * enters on the checked one, and arrow keys move and check, skipping disabled ones and wrapping. With no name of the
 * app's, the group makes one, the same on the server.
 */
export function useChoiceGroup(
  props: { readonly multiple: boolean; readonly name: string | undefined },
  model: Ref<string | readonly string[] | undefined>,
  group: Readonly<ShallowRef<HTMLElement | null>>,
): {
  inputName: ComputedRef<string | undefined>
  isChosen: (value: string) => boolean
  onChange: (value: string, event: Event) => void
} {
  const generatedName = useId()
  const inputName = computed(() => (props.multiple ? props.name : props.name || generatedName))
  // A model of the other mode's shape reads as nothing chosen, so a checkbox group bound to a string starts a new array.
  const isList = (value: unknown): value is readonly string[] => Array.isArray(value)
  const selected = computed<readonly string[]>(() => (isList(model.value) ? model.value : []))
  const isChosen = (value: string): boolean =>
    props.multiple ? selected.value.includes(value) : model.value === value

  function onChange(value: string, event: Event): void {
    if (props.multiple) {
      const rest = selected.value.filter((chosen) => chosen !== value)
      model.value = (event.target as HTMLInputElement).checked ? [...rest, value] : rest
    } else {
      model.value = value
    }
    resyncChecked(
      () => group.value?.querySelectorAll('input') ?? [],
      (input) => isChosen(input.value),
    )
  }
  return { inputName, isChosen, onChange }
}

/**
 * A single check or switch renders its input inside a `label`: `class` and `style` go on that root, and every other
 * attribute (`aria-label`, `value`, an `id` of your own) on the input, as on a `TInput`. Use with `inheritAttrs: false`.
 */
export function useSplitAttrs(): {
  root: ComputedRef<Record<string, unknown>>
  input: ComputedRef<Record<string, unknown>>
} {
  const attrs = useAttrs()
  return {
    // An unset `style` would render as an empty `style=""`, so only the keys present are bound.
    root: computed(() => {
      const { class: classes, style } = attrs
      return {
        ...(classes === undefined ? {} : { class: classes }),
        ...(style === undefined ? {} : { style }),
      }
    }),
    input: computed(() =>
      Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class' && key !== 'style')),
    ),
  }
}
