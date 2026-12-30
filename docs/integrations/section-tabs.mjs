/**
 * Marks the active header tab from the URL.
 *
 * The Icons and Changelog tabs use section paths that no route lives under (see `navigation.tabs`
 * in blume.config.ts), so that the docs sidebar stays on their pages. Blume therefore never marks
 * them as the current page, and Docs would look active on `/icons`. Blume itself marks the active
 * tab with `aria-current="page"`, which is also what its styles key on, so set that here.
 */
const syncSectionTabs = `(() => {
  const trim = (path) => path.replace(/\\/+$/, "") || "/";
  const sync = () => {
    const tabs = Array.from(document.querySelectorAll('nav[aria-label="Sections"] a'));
    if (!tabs.length) return;
    const here = trim(location.pathname);
    const pathOf = (tab) => trim(new URL(tab.href, location.origin).pathname);
    const own = tabs.find((tab) => pathOf(tab) !== "/" && (here === pathOf(tab) || here.startsWith(pathOf(tab) + "/")));
    const active = own ?? tabs.find((tab) => pathOf(tab) === "/");
    for (const tab of tabs) {
      if (tab === active) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    }
  };
  sync();
  document.addEventListener("astro:page-load", sync);
})();`;

export default function sectionTabs() {
  return {
    name: "section-tabs",
    hooks: {
      "astro:config:setup": ({ injectScript }) => {
        injectScript("page", syncSectionTabs);
      },
    },
  };
}
