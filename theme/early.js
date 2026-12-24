// Runs before the page is drawn, so that the reader's theme and language are there from the start.
{
  const root = document.documentElement;
  const saved = name => {
    try {
      return localStorage.getItem(name) ?? "";
    } catch {
      return ""; // storage is off
    }
  };
  root.classList.add("js");
  root.dataset.theme = saved("theme");
  root.dataset.language = saved("language") || "curl";
}
