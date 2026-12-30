import type { Item } from './collection'

export const tooltip = $state<{ item?: Item; anchor?: Element }>({})

export function hideTooltip() {
  tooltip.item = tooltip.anchor = undefined
}

export function describe(item: () => Item) {
  return (anchor: Element) => {
    const show = (event: Event) => {
      // Touch has no hover, and tapping an icon already toggles or expands its row.
      if ((event as PointerEvent).pointerType === 'touch') return
      tooltip.item = item()
      tooltip.anchor = anchor
    }
    const hide = () => {
      if (tooltip.anchor === anchor) hideTooltip()
    }
    anchor.addEventListener('pointerenter', show)
    anchor.addEventListener('pointerleave', hide)
    return () => {
      anchor.removeEventListener('pointerenter', show)
      anchor.removeEventListener('pointerleave', hide)
      // A collected icon can disappear from under the pointer without a leave event.
      hide()
    }
  }
}

const styles: [string, RegExp][] = [
  ['number', /^[+-]?\d/],
  ['strength', /^Strength$/],
  ['agility', /^Agility$/],
  ['intelligence', /^Intelligence$/],
  ['pure', /^pure/i],
  ['magic', /^magic/i],
  ['heal', /^(heal|lifesteal|regen)/i],
]
const highlights =
  /([+-]?\d+(?:[.-]\d+)*(?:%|s\b)?|\b(?:Strength|Agility|Intelligence|pure[- ]damage|magic damage|heal(?:s|ing)?|lifesteals?|regen)\b)/i

/** Splits an effect into plain and highlighted parts. */
export function highlight(text: string) {
  return text.split(highlights).map((part, i) => ({
    part,
    // Splitting on one capture group puts every match at an odd index.
    style: i % 2 ? (styles.find(([, pattern]) => pattern.test(part))?.[0] ?? '') : '',
  }))
}
