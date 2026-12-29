// Hamburger menu: sidebar-a tablet/mobile-la drawer-a maathum
const sidebar = document.querySelector(".sidebar");

if (sidebar) {
  sidebar.id = "sidebar";

  // 1. Top bar and burger button create
  const bar = document.createElement("header");
  bar.className = "mobile-bar";

  const burger = document.createElement("button");
  burger.type = "button";
  burger.className = "burger";
  burger.setAttribute("aria-controls", "sidebar");
  burger.innerHTML = "<span></span><span></span><span></span>";

  const brand = document.createElement("span");
  brand.className = "mobile-brand";
  brand.textContent = "MediCare";

  bar.append(burger, brand);

  // 2. Dark overlay create
  const backdrop = document.createElement("div");
  backdrop.className = "backdrop";

  document.body.prepend(bar);
  document.body.append(backdrop);

  // 3. Open / close
  const setOpen = (isOpen) => {
    document.body.classList.toggle("menu-open", isOpen);
    burger.setAttribute("aria-expanded", String(isOpen));
    burger.setAttribute("aria-label", isOpen ? "Close menu" : "Open menu");
  };

  setOpen(false);

  burger.addEventListener("click", () =>
    setOpen(!document.body.classList.contains("menu-open"))
  );

  backdrop.addEventListener("click", () => setOpen(false));

  sidebar.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") setOpen(false);
  });

  // Screen periya aanaa menu auto close
  window.matchMedia("(min-width: 901px)").addEventListener("change", (event) => {
    if (event.matches) setOpen(false);
  });
}