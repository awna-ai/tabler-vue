export function docsBase(value) {
  if (value === undefined || value === '') return '/'
  if (
    typeof value !== 'string' ||
    !/^\/(?:[A-Za-z0-9._-]+\/)*$/.test(value) ||
    value.split('/').some((segment) => segment === '.' || segment === '..')
  ) {
    throw new Error('TABLER_VUE_DOCS_BASE must be a path that starts and ends with /, such as /tabler-vue/')
  }
  return value
}
