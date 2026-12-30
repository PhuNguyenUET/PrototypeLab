// Knock on Wood: can a board-game roguelike keep you uneasy without one jumpscare?
// The game is some sixty files. When a busy server turns one of them away the page is loaded again; what did arrive is kept by the browser.
const KEY = "prototype-lab:008-knock-on-wood:reloads", LOST = /dynamically imported|importing a module|error loading/i;
const count = (n) => { try { if (n === undefined) return +sessionStorage.getItem(KEY) || 0; if (n) sessionStorage.setItem(KEY, n); else sessionStorage.removeItem(KEY); } catch { return 9; } return n; };

/** A stylesheet that failed is there, but it is empty or will not be read; it is asked for again. */
const empty = (l) => { try { return !l.sheet?.cssRules.length; } catch { return true; } };
const style = (l, left) => {
  const again = l.cloneNode(), next = () => { if (left > 0) setTimeout(() => style(again, left - 1), 500); };
  again.onerror = next;
  l.replaceWith(again);
};
for (const l of document.querySelectorAll('link[rel="stylesheet"]')) if (empty(l)) style(l, 4);
import("./src/main.js").then(() => count(0), (e) => {
  if (!LOST.test(e.message)) throw e;
  const n = count();
  if (n < 5) { if (count(n + 1) === n + 1) return setTimeout(() => location.reload(), 400 + 300 * n); }
  count(0);
  document.getElementById("lab-bar").hidden = false;
  const p = document.createElement("p");
  p.style.cssText = "position:fixed;inset:0;display:grid;place-content:center;text-align:center;padding:2em;color:#e8dcc0;font:20px Georgia,serif";
  p.textContent = "Part of the game didn't arrive. Check your connection, then reload the page.";
  document.getElementById("app").append(p);
});
