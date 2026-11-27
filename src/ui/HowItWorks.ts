export interface MountHowItWorksOptions {
  initiallyVisible?: boolean;
  toggleHost?: HTMLElement;
}

const HOW_IT_WORKS_TEXT =
  "World Market Clock shows 18 major cash-equity sessions on one 24-hour dial. 24 sits at the top. Blue arcs are markets that are open right now; gray arcs are closed because of the weekend, a holiday, or being outside regular hours. The yellow wedges mark high-activity overlap hours (those windows are defined in UTC). Use the gear to pick a display timezone, a light or dark clock, and small clocks for individual markets. Each market uses its own local time zone, including daylight saving. Holiday coverage is 2026 only.";

export function mountHowItWorks(root: HTMLElement, opts: MountHowItWorksOptions = {}): void {
  let visible = Boolean(opts.initiallyVisible);

  const toggleBtn = document.createElement("button");
  toggleBtn.type = "button";
  toggleBtn.className = "wmc-link-btn wmc-how-btn";
  toggleBtn.setAttribute("data-how-it-works-toggle", "true");
  toggleBtn.setAttribute("aria-expanded", String(visible));
  toggleBtn.innerHTML = '<span class="wmc-info-badge" aria-hidden="true">i</span> how it works';

  const panel = document.createElement("section");
  panel.className = "wmc-how-panel";
  panel.setAttribute("data-how-it-works-panel", "true");
  panel.hidden = !visible;

  const heading = document.createElement("h2");
  heading.className = "wmc-how-heading";
  heading.textContent = "How it works";

  const body = document.createElement("p");
  body.className = "wmc-how-body";
  body.textContent = HOW_IT_WORKS_TEXT;

  panel.append(heading, body);

  toggleBtn.addEventListener("click", () => {
    visible = !visible;
    panel.hidden = !visible;
    toggleBtn.setAttribute("aria-expanded", String(visible));
  });

  if (opts.toggleHost) {
    opts.toggleHost.appendChild(toggleBtn);
    root.replaceChildren(panel);
  } else {
    root.replaceChildren(toggleBtn, panel);
  }
}
