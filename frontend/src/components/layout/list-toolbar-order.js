// Sort visual toolbar groups without moving React-owned DOM nodes.
export function orderListToolbar(root) {
  if (!root) return;
  const rankButton = (button) => {
    const label = (button.textContent || button.getAttribute("aria-label") || "").trim();
    if (/^filter\b/i.test(label) || button.dataset.autoTableFilter) return 1;
    if (/^(create|add|new|start new count)\b/i.test(label)) return 3;
    return 2;
  };
  const visit = (element) => {
    const children = Array.from(element.children);
    for (const child of children) {
      if (child.tagName !== "BUTTON") visit(child);
    }
    if (!getComputedStyle(element).display.includes("flex")) return;
    for (const child of children) {
      // Search and date controls stay before the toolbar's buttons.
      const inputs = child.matches("input") || child.querySelector("input");
      const buttons = child.matches("button") ? [child] : Array.from(child.querySelectorAll("button"));
      child.style.order = child.dataset.listToolbarOrder ?? String(inputs || !buttons.length ? 0 : Math.min(...buttons.map(rankButton)));
    }
  };
  visit(root);
}
