/* Runs in <head> before first paint: decides whether the intro shows.
   The intro plays once per browser session and never without JavaScript. */
(() => {
  const root = document.documentElement;
  root.classList.add("js");
  try {
    if (sessionStorage.getItem("vrl-intro-seen")) root.classList.add("intro-seen");
    else sessionStorage.setItem("vrl-intro-seen", "1");
  } catch (e) {
    /* storage blocked (private mode etc.): just play the intro */
  }
})();
