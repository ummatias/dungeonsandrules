type Child = Node | string | null | undefined | false
type Props = Record<string, unknown>

/** Creates an element. `on*` props become listeners, `class` and attributes are set as given. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag)
  for (const [name, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue
    if (name.startsWith('on') && typeof value === 'function') el.addEventListener(name.slice(2).toLowerCase(), value as EventListener)
    else el.setAttribute(name, value === true ? '' : String(value))
  }
  el.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false && c !== ''))
  return el
}

export function fill(el: HTMLElement, ...children: Child[]): void {
  el.replaceChildren(...children.filter((c): c is Node | string => Boolean(c)))
}
