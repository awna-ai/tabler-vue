// Tabler's widgets read their options from `data-bs-*` and `data-tblr-*` attributes, and each widget's chunk starts an
// instance on any element carrying its toggle attribute when it first loads. An attribute of that kind passed through
// to a widget component's input would start a second, unmanaged widget there, so it is dropped, also when Vue's `^`
// prefix (an attribute forced with `.attr`) is on its name. Bootstrap reads every `dataset` key that starts with `bs` (and
// Tabler's `tblr`), with no separator, so `data-bsgroup` is the option `group`: the hyphen is not required.
export function withoutTablerData(attrs: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(attrs).filter(([key]) => !/^\^?data-(bs|tblr)/i.test(key)))
}
