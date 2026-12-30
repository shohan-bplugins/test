/**
 * Open an App Bridge modal by id, waiting for it if its code is still loading.
 *
 * `shopify.modal.show(id)` does nothing useful when no such element is on the
 * page yet, which can happen in the first moments of a page whose pickers load
 * after it. Already there (the usual case): opened at once.
 *
 * @param {{modal: {show: (id: string) => unknown}}} bridge  the `shopify` global
 * @param {string} id
 * @param {number} [timeoutMs]
 */
export function openModal(bridge, id, timeoutMs = 10_000) {
  const until = Date.now() + timeoutMs;
  const attempt = () => {
    if (document.getElementById(id)) bridge.modal.show(id);
    else if (Date.now() < until) setTimeout(attempt, 50);
  };
  attempt();
}
