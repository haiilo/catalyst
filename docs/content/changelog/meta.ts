import { defineMeta } from "blume";

export default defineMeta({
  title: "Changelog",
  order: 7,
  // ~100 releases: a collapsible group that starts closed unless the current page is one of them.
  display: "group",
  collapsed: true,
});
