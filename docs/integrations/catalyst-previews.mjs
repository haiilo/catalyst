/**
 * Prepares Blume's example frames for Catalyst.
 *
 * `<Component>` renders each example at /blume-examples/<path>, in an iframe,
 * so examples can stay plain markup — the code tab shows exactly the snippet a
 * reader copies, not the loader boilerplate. This integration, for those frames
 * only:
 *
 * - loads the Catalyst bundle and sets `data-example` on <html>, which keys the
 *   example's layout rules in styles/example-frame.css;
 * - loads Catalyst's dark and high contrast values and keeps `data-cat-scheme`
 *   in step with the site's own `data-theme`, so an example follows the mode
 *   toggle of the site;
 * - neutralises Tailwind's preflight for the HTML elements it resets. Preflight
 *   sets `padding: 0` and `margin: 0` on `*`, and as an outer style it beats
 *   the `:host` rules of every Catalyst component, so cards, alerts and dividers
 *   lose their own spacing. Restricting the rule to the standard element names
 *   leaves custom elements to their own `:host` styles.
 */

/** Standard element names Tailwind's preflight resets (the `*` selector minus custom elements). */
const RESET_TAGS = [
  "a", "abbr", "address", "article", "aside", "audio", "b", "bdi", "bdo", "blockquote", "body", "br", "button",
  "canvas", "caption", "cite", "code", "col", "colgroup", "data", "dd", "del", "details", "dfn", "dialog", "div",
  "dl", "dt", "em", "embed", "fieldset", "figcaption", "figure", "footer", "form", "h1", "h2", "h3", "h4", "h5",
  "h6", "head", "header", "hgroup", "hr", "html", "i", "iframe", "img", "input", "ins", "kbd", "label", "legend",
  "li", "main", "map", "mark", "menu", "meter", "nav", "object", "ol", "optgroup", "option", "output", "p",
  "picture", "pre", "progress", "q", "s", "samp", "section", "select", "small", "source", "span", "strong", "sub",
  "summary", "sup", "svg", "table", "tbody", "td", "template", "textarea", "tfoot", "th", "thead", "time", "tr",
  "track", "u", "ul", "var", "video",
];

/** Runs in the frame, once the stylesheets are parsed. Replaces the leading `*` of Tailwind's reset rule. */
const restrictPreflight = `(() => {
  const tags = ${JSON.stringify(RESET_TAGS.join(", "))};
  const visit = (rules) => {
    for (const rule of rules) {
      if (rule instanceof CSSStyleRule && /^\\*\\s*,/.test(rule.selectorText)) {
        rule.selectorText = rule.selectorText.replace(/^\\*/, tags);
      } else if (rule.cssRules) {
        visit(rule.cssRules);
      }
    }
  };
  const restrict = () => {
    for (const sheet of document.styleSheets) {
      // Cross-origin sheets (fonts) expose no rules, so only read the page's own.
      if (sheet.href && new URL(sheet.href).origin !== location.origin) continue;
      try {
        visit(sheet.cssRules);
      } catch (error) {
        console.warn("Could not restrict the preflight reset in", sheet.href ?? "an inline sheet", error);
      }
    }
  };
  // Run again once every stylesheet has loaded: the reset sheet may not be readable earlier.
  // The rewrite is idempotent, as it only touches rules that still start with \`*\`.
  restrict();
  window.addEventListener("load", restrict, { once: true });
})();`;

export default function catalystPreviews() {
  return {
    name: "catalyst-previews",
    hooks: {
      "astro:config:setup": ({ injectScript }) => {
        injectScript(
          "head-inline",
          `if (location.pathname.includes("/blume-examples/")) {
            const marker = "/blume-examples/";
            const key = decodeURIComponent(location.pathname.slice(location.pathname.indexOf(marker) + marker.length)).replace(/\\/+$/, "");
            document.documentElement.dataset.example = key;
            for (const href of ["/catalyst/catalyst.css", "/catalyst/tokens/color-dark.css", "/catalyst/tokens/color-high-contrast.css"]) {
              const style = document.createElement("link");
              style.rel = "stylesheet";
              style.href = href;
              document.head.append(style);
            }
            const syncScheme = () => {
              const theme = document.documentElement.dataset.theme;
              if (theme === "dark" || theme === "light") {
                document.documentElement.dataset.catScheme = theme;
              } else {
                delete document.documentElement.dataset.catScheme;
              }
            };
            syncScheme();
            new MutationObserver(syncScheme).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
            const script = document.createElement("script");
            script.type = "module";
            script.src = "/catalyst/preview.js";
            document.head.append(script);
            document.addEventListener("DOMContentLoaded", () => { ${restrictPreflight} });
          }`,
        );
      },
    },
  };
}
