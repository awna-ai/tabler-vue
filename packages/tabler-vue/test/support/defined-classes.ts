import postcss from 'postcss'
import selectorParser from 'postcss-selector-parser'

export function definedClasses(cssText: string): Set<string> {
  const classes = new Set<string>()
  const selector = selectorParser((root) => {
    root.walkClasses((node) => {
      let parent: selectorParser.Container | undefined = node.parent
      while (parent) {
        if (parent.type === 'pseudo' && parent.value.toLowerCase() === ':not') return
        parent = parent.parent
      }
      classes.add(node.value)
    })
  })
  postcss.parse(cssText).walkRules((rule) => {
    selector.processSync(rule.selector)
  })
  return classes
}
