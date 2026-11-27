// apps/web/src/lib/reader/scroll-sentence.ts
/** An illustrated leaf owns its scrolling; moving the sentence must not move the book or its controls. */
export function scrollReaderSentence(element: HTMLElement, behavior: ScrollBehavior = 'auto', onlyOutside = false) {
  const pane = element.closest<HTMLElement>('[data-reader-text-scroll]')
  if (!pane || getComputedStyle(pane).overflowY === 'visible') {
    const rect = element.getBoundingClientRect()
    const height = window.innerHeight || document.documentElement.clientHeight
    if (!onlyOutside || rect.top < height * 0.16 || rect.bottom > height * 0.8) {
      element.scrollIntoView({ behavior, block: 'center' })
    }
    return
  }
  const rect = element.getBoundingClientRect()
  const bounds = pane.getBoundingClientRect()
  if (onlyOutside && rect.top >= bounds.top + pane.clientHeight * 0.16 && rect.bottom <= bounds.top + pane.clientHeight * 0.8) return
  pane.scrollTo({
    top: Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight, pane.scrollTop + rect.top - bounds.top - pane.clientHeight / 2 + rect.height / 2)),
    behavior,
  })
}
