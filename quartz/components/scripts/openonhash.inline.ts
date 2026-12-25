function openHashTarget() {
  const id = decodeURIComponent(window.location.hash.slice(1))
  if (!id) return
  const target = document.getElementById(id)
  if (!target) return

  // Open the target itself if it is a <details>, plus every <details> it sits inside.
  let el: HTMLElement | null = target
  let opened = false
  while (el) {
    if (el instanceof HTMLDetailsElement && !el.open) {
      el.open = true
      opened = true
    }
    el = el.parentElement
  }
  if (opened) target.scrollIntoView()
}

document.addEventListener("nav", () => {
  openHashTarget()
  window.addEventListener("hashchange", openHashTarget)
  window.addCleanup(() => window.removeEventListener("hashchange", openHashTarget))
})
