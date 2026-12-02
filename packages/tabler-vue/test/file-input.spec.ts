import { userEvent } from 'vitest/browser'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { cleanup, render } from 'vitest-browser-vue'
import { h, nextTick, shallowRef, type Component } from 'vue'
import { TFileInput, TFormField } from '../src/index'
import { expectNoAxeViolations } from './support/axe'
import { expectClassContract } from './support/class-contract'

function fileInput(root: ParentNode): HTMLInputElement {
  const found = root.querySelector('input')
  if (!found) throw new Error('Missing input')
  return found
}
const names = (files: FileList | readonly File[] | null | undefined): string[] =>
  [...(files ?? [])].map((file) => file.name)
// Tabler's invalid and valid text colours fall under AA in the light theme (see the form field's docs page); the dark
// theme keeps every rule on.
const lightContrastOff = { rules: { 'color-contrast': { enabled: false } } }

const notes = new File(['notes'], 'notes.txt', { type: 'text/plain' })
const photo = new File(['photo'], 'photo.png', { type: 'image/png' })
const scan = new File(['scan'], 'scan.pdf', { type: 'application/pdf' })

// An input bound to a parent ref as `v-model` binds it, optionally inside a field. `accept` lets the parent take,
// change or reject each write.
async function renderBound(
  props: Record<string, unknown>,
  initial: unknown,
  field?: Record<string, unknown>,
  accept: (value: unknown) => unknown = (value) => value,
) {
  const model = shallowRef<unknown>(initial)
  const updates: unknown[] = []
  const control = () =>
    h(TFileInput as Component, {
      modelValue: model.value,
      'onUpdate:modelValue': (value: unknown) => {
        updates.push(value)
        model.value = accept(value)
      },
      ...props,
    })
  const screen = await render({
    render: () => (field ? h(TFormField, field, { default: control }) : control()),
  })
  return { screen, model, updates, root: screen.container }
}

function themed(name: string, body: (theme: string) => void): void {
  describe.each(['light', 'dark'])(`%s ${name}`, (theme) => {
    beforeEach(() => {
      document.documentElement.setAttribute('data-bs-theme', theme)
    })
    afterEach(() => {
      cleanup()
      document.documentElement.removeAttribute('data-bs-theme')
    })
    body(theme)
  })
}

themed('file input', (theme) => {
  test('renders Tabler’s file control with no files chosen', async () => {
    const { root } = await renderBound({ 'aria-label': 'Attachment' }, [])
    const control = fileInput(root)
    expect(control.parentElement).toBe(root)
    expect(control.type).toBe('file')
    expect(control.className).toBe('form-control')
    expect(control.multiple).toBe(false)
    expect(control.hasAttribute('accept')).toBe(false)
    expect(control.hasAttribute('id')).toBe(false)
    expect(control.hasAttribute('value')).toBe(false)
    expect(control.hasAttribute('required')).toBe(false)
    expect(control.hasAttribute('aria-invalid')).toBe(false)
    expect(control.getAttribute('aria-label')).toBe('Attachment')
    expect(control.files?.length).toBe(0)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('multiple and accept reach the input', async () => {
    const { root } = await renderBound({ multiple: true, accept: 'image/*,.pdf', 'aria-label': 'Scans' }, [])
    const control = fileInput(root)
    expect(control.multiple).toBe(true)
    expect(control.getAttribute('accept')).toBe('image/*,.pdf')
  })

  test.each([
    ['sm', 'form-control form-control-sm'],
    ['md', 'form-control'],
    ['lg', 'form-control form-control-lg'],
  ])('size %s draws %s', async (size, expected) => {
    const { root } = await renderBound({ size, 'aria-label': 'Attachment' }, [])
    expect(fileInput(root).className).toBe(expected)
    expectClassContract(root)
  })

  test('choosing a file writes v-model as a new array of the chosen files', async () => {
    const { root, model, updates } = await renderBound({ 'aria-label': 'Attachment' }, [])
    await userEvent.upload(fileInput(root), notes)
    expect(names(model.value as File[])).toEqual(['notes.txt'])
    expect(updates).toHaveLength(1)
    expect(Array.isArray(updates[0])).toBe(true)
    expect(names(fileInput(root).files)).toEqual(['notes.txt'])
  })

  test('a multiple input writes every chosen file, in the order the browser lists them', async () => {
    const { root, model } = await renderBound({ multiple: true, 'aria-label': 'Scans' }, [])
    await userEvent.upload(fileInput(root), [photo, scan])
    expect(names(model.value as File[])).toEqual(['photo.png', 'scan.pdf'])
  })

  test('a parent that rejects a choice clears the input', async () => {
    const { root, model } = await renderBound({ 'aria-label': 'Attachment' }, [], undefined, () => [])
    await userEvent.upload(fileInput(root), notes)
    await nextTick()
    expect(model.value).toEqual([])
    expect(fileInput(root).files?.length).toBe(0)
  })

  test('a parent that keeps its old files, the same array, puts them back in the input', async () => {
    const kept: File[] = [photo]
    const { root, model } = await renderBound({ 'aria-label': 'Attachment' }, kept, undefined, () => kept)
    await userEvent.upload(fileInput(root), notes)
    await nextTick()
    expect(model.value).toBe(kept)
    expect(names(fileInput(root).files)).toEqual(['photo.png'])
  })

  test('a parent that drops a file shows the files it kept', async () => {
    const { root, model } = await renderBound(
      { multiple: true, 'aria-label': 'Scans' },
      [],
      undefined,
      (value) => (value as File[]).filter((file) => file.type !== 'application/pdf'),
    )
    await userEvent.upload(fileInput(root), [photo, scan])
    await nextTick()
    expect(names(model.value as File[])).toEqual(['photo.png'])
    expect(names(fileInput(root).files)).toEqual(['photo.png'])
  })

  test('the input shows a model the parent sets, and an empty model clears it', async () => {
    const { root, model } = await renderBound({ multiple: true, 'aria-label': 'Scans' }, [photo])
    expect(names(fileInput(root).files)).toEqual(['photo.png'])
    model.value = [scan, notes]
    await nextTick()
    expect(names(fileInput(root).files)).toEqual(['scan.pdf', 'notes.txt'])
    model.value = [notes, photo]
    await nextTick()
    expect(names(fileInput(root).files)).toEqual(['notes.txt', 'photo.png'])
    model.value = []
    await nextTick()
    expect(fileInput(root).files?.length).toBe(0)
    model.value = [notes]
    await nextTick()
    model.value = undefined
    await nextTick()
    expect(fileInput(root).files?.length).toBe(0)
  })

  test('a single input shows only the first file of a longer model, also when multiple turns off', async () => {
    const single = await renderBound({ 'aria-label': 'Attachment' }, [photo, scan])
    expect(names(fileInput(single.root).files)).toEqual(['photo.png'])
    expect(names(single.model.value as File[])).toEqual(['photo.png', 'scan.pdf'])
    cleanup()
    // One array for every render, so only `multiple` changes.
    const files = [photo, scan]
    const multiple = shallowRef(true)
    const screen = await render({
      render: () => h(TFileInput, { modelValue: files, multiple: multiple.value, 'aria-label': 'Scans' }),
    })
    expect(names(fileInput(screen.container).files)).toEqual(['photo.png', 'scan.pdf'])
    multiple.value = false
    await nextTick()
    expect(names(fileInput(screen.container).files)).toEqual(['photo.png'])
    multiple.value = true
    await nextTick()
    expect(names(fileInput(screen.container).files)).toEqual(['photo.png', 'scan.pdf'])
  })

  test('where the DOM has no DataTransfer, a model the app sets is not written and nothing throws', async () => {
    vi.stubGlobal('DataTransfer', undefined)
    try {
      const { root, model } = await renderBound({ 'aria-label': 'Attachment' }, [photo])
      expect(fileInput(root).files?.length).toBe(0)
      model.value = []
      await nextTick()
      expect(fileInput(root).files?.length).toBe(0)
    } finally {
      vi.unstubAllGlobals()
    }
  })

  test('without a v-model the input keeps the user’s files', async () => {
    const screen = await render({ render: () => h(TFileInput, { 'aria-label': 'Attachment' }) })
    await userEvent.upload(fileInput(screen.container), notes)
    await nextTick()
    expect(names(fileInput(screen.container).files)).toEqual(['notes.txt'])
  })

  test('the input takes focus from the keyboard', async () => {
    const { root } = await renderBound({ 'aria-label': 'Attachment' }, [])
    await userEvent.tab()
    expect(document.activeElement).toBe(fileInput(root))
  })

  test('disabled disables the input', async () => {
    const { root } = await renderBound({ disabled: true, 'aria-label': 'Attachment' }, [])
    expect(fileInput(root).disabled).toBe(true)
    expectClassContract(root)
    await expectNoAxeViolations(root)
  })

  test('inside a field the input takes its id, description and required flag', async () => {
    const { root } = await renderBound({}, [], {
      controlId: 'cv',
      label: 'Your CV',
      hint: 'A PDF.',
      required: true,
    })
    const control = fileInput(root)
    expect(control.id).toBe('cv')
    expect(control.getAttribute('aria-describedby')).toBe('cv-hint')
    expect(control.required).toBe(true)
    await expectNoAxeViolations(root)
  })

  test('an invalid or valid state draws Tabler’s state classes', async () => {
    const invalid = await renderBound({}, [], {
      controlId: 'cv',
      label: 'CV',
      feedback: 'Too large.',
      invalid: true,
    })
    const control = fileInput(invalid.root)
    expect(control.className).toBe('form-control is-invalid')
    expect(control.getAttribute('aria-invalid')).toBe('true')
    expect(control.getAttribute('aria-describedby')).toBe('cv-feedback')
    expectClassContract(invalid.root)
    await expectNoAxeViolations(invalid.root, theme === 'light' ? lightContrastOff : {})
    cleanup()
    const valid = await renderBound({ valid: true, 'aria-label': 'CV' }, [])
    expect(fileInput(valid.root).className).toBe('form-control is-valid')
    expect(fileInput(valid.root).hasAttribute('aria-invalid')).toBe(false)
    cleanup()
    const both = await renderBound({ valid: true, invalid: true, 'aria-label': 'CV' }, [])
    expect(fileInput(both.root).className).toBe('form-control is-invalid')
  })
})
