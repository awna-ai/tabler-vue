import { textColors } from './text.js'

export const dropdownItemTones = textColors

export const dropdownAligns = ['start', 'end'] as const
export type DropdownAlign = (typeof dropdownAligns)[number]

export const dropdownSides = ['bottom', 'top'] as const
export type DropdownSide = (typeof dropdownSides)[number]
