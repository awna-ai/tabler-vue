import { computed, inject, provide, type ComputedRef, type InjectionKey } from 'vue'

/** The text-like `type`s a `TInput` takes; checks, radios, ranges, colours and files have their own components. */
export type TInputType =
  | 'text'
  | 'email'
  | 'password'
  | 'search'
  | 'tel'
  | 'url'
  | 'number'
  | 'date'
  | 'time'
  | 'datetime-local'
  | 'month'
  | 'week'

/** What a `TFormField` gives the one control inside it. */
interface FormFieldContext {
  id: ComputedRef<string>
  describedBy: ComputedRef<string | undefined>
  invalid: ComputedRef<boolean>
  valid: ComputedRef<boolean>
  required: ComputedRef<boolean>
}

const formFieldKey: InjectionKey<FormFieldContext> = Symbol('tabler-vue.form-field')

export function provideFormField(context: FormFieldContext): void {
  provide(formFieldKey, context)
}

/**
 * A control's id, description, required flag and validation state: the nearest field's, with the control's own
 * `invalid` and `valid` added. Invalid wins over valid. Outside a field the control has no id or description.
 */
export function useFieldControl(own: { readonly invalid: boolean; readonly valid: boolean }) {
  const field = inject(formFieldKey, undefined)
  const invalid = computed(() => own.invalid || field?.invalid.value === true)
  return {
    id: computed(() => field?.id.value),
    describedBy: computed(() => field?.describedBy.value),
    // `undefined` leaves the attribute off, so a control's own `required` attribute still falls through.
    required: computed(() => (field?.required.value === true ? true : undefined)),
    invalid,
    valid: computed(() => !invalid.value && (own.valid || field?.valid.value === true)),
  }
}
