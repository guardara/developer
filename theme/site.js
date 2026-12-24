const root = document.documentElement;
const save = (name, value) => {
  root.dataset[name] = value;
  try {
    localStorage.setItem(name, value);
  } catch {
    // storage is off: the choice lasts for this page
  }
};

document.querySelector(".theme").addEventListener("click", () => {
  const dark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
  save("theme", dark ? "light" : "dark");
});

const tabs = [...document.querySelectorAll("[role=tab]")];
const markTabs = () => {
  for (const tab of tabs) {
    const selected = tab.dataset.language.split(" ").includes(root.dataset.language);
    tab.setAttribute("aria-selected", selected);
    tab.tabIndex = selected ? 0 : -1;
  }
};
/** Shows a language in every block, and keeps the block the reader is looking at where it is. */
const choose = tab => {
  const before = tab.getBoundingClientRect().top;
  save("language", tab.dataset.language.split(" ")[0]);
  markTabs();
  scrollBy({ top: tab.getBoundingClientRect().top - before, behavior: "instant" });
  tab.focus({ preventScroll: true });
};
markTabs();

document.addEventListener("click", async event => {
  const tab = event.target.closest("[role=tab]");
  if (tab) choose(tab);

  const copy = event.target.closest(".copy");
  if (copy) {
    const code = [...copy.closest(".code").querySelectorAll("pre")].find(pre => pre.checkVisibility());
    try {
      await navigator.clipboard.writeText(code.textContent);
      copy.textContent = "Copied";
    } catch {
      copy.textContent = "Press Ctrl+C";
      getSelection().selectAllChildren(code);
    }
    setTimeout(() => (copy.textContent = "Copy"), 2000);
  }
});

document.addEventListener("keydown", event => {
  const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
  if (!step || event.target.role !== "tab") return;
  const group = [...event.target.parentElement.children];
  choose(group.at((group.indexOf(event.target) + step) % group.length));
});

// Marks the section being read in the page's own list of sections.
const links = new Map([...document.querySelectorAll('.toc a, .side a[href^="#"]')].map(a => [a.hash.slice(1), a]));
const headings = [...links.keys()].map(id => document.getElementById(id)).filter(Boolean);
const markSection = () => {
  const current = headings.findLast(h => h.getBoundingClientRect().top < 140) ?? headings[0];
  for (const [id, a] of links) a.toggleAttribute("data-here", id === current?.id);
};
if (headings.length) {
  addEventListener("scroll", markSection, { passive: true });
  markSection();
}

// On a narrow screen the menu covers the page, so picking a section of this page closes it.
document.getElementById("nav").addEventListener("click", event => {
  if (event.target.closest('a[href^="#"]')) event.currentTarget.hidePopover();
});
