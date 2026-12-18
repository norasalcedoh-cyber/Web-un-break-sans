/* IMÁGENES Y VÍDEO DISPONIBLES
   Vídeos del prototipo: <app>-phone.mp4 y <app>-desktop.mp4, con app = instagram, tiktok, x, facebook o youtube.
   Cuando copies un archivo en la carpeta img/, escribe aquí su nombre.
   Ejemplo: const MEDIOS = ["instagram-phone.mp4", "instagram-desktop.mp4"];
   Mientras no esté en la lista, se ve un hueco gris y no se pide nada (sin errores 404). */
const MEDIOS = ["instagram-desktop.mp4", "tiktok-desktop.mp4", "x-desktop.mp4", "facebook-desktop.mp4", "youtube-desktop.mp4",
  "instagram-phone.mp4", "tiktok-phone.mp4", "facebook-phone.mp4", "youtube-phone.mp4", "x-phone.mp4"];
document.querySelectorAll("[data-src]").forEach((medio) => {
  const nombre = medio.dataset.src.split("/").pop();
  if (!MEDIOS.includes(nombre)) return;
  const etiqueta = medio.nextElementSibling;
  medio.addEventListener("error", () => { medio.hidden = true; etiqueta.hidden = false; });
  medio.src = medio.dataset.src;
  medio.hidden = false;
  etiqueta.hidden = true;
  if (medio.tagName === "VIDEO") { medio.controls = true; medio.play().catch(() => {}); }
});

const panels = [...document.querySelectorAll(".panel")];
const nextButton = document.querySelector(".axis-symbol");
const topMeta = document.querySelector(".fixed-meta");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

// Animate SVG primitives directly: CSS cannot interpolate a filter list
// containing url(). Each visible text has its own independent ink animation.
const inkNS = "http://www.w3.org/2000/svg";
const inkSVG = document.createElementNS(inkNS, "svg");
inkSVG.setAttribute("aria-hidden", "true");
inkSVG.setAttribute("width", "0");
inkSVG.setAttribute("height", "0");
inkSVG.style.position = "absolute";
const inkDefs = document.createElementNS(inkNS, "defs");
inkSVG.append(inkDefs);
document.body.append(inkSVG);
const revealTargets = [...document.querySelectorAll(
  ".story .section-title",
)];
const inkAnimations = new Map();
let textObserver;
let inkFrame = 0;
let inkSequence = 0;

function finishInk(element, animation) {
  element.style.removeProperty("filter");
  animation.filter.remove();
  inkAnimations.delete(element);
}

function renderInk(now) {
  inkFrame = 0;
  let hasRunningAnimation = false;
  inkAnimations.forEach((animation, element) => {
    if (!Number.isFinite(animation.start)) return;
    const progress = Math.max(0, Math.min(1, (now - animation.start) / animation.duration));
    // Smooth start and finish, with most of the definition in the middle.
    const remaining = 1 - progress * progress * (3 - 2 * progress);
    animation.blur.setAttribute("stdDeviation", (animation.size * 0.095 * remaining).toFixed(3));
    animation.warp.setAttribute("scale", (animation.size * 0.22 * remaining).toFixed(3));
    // Fade the alpha threshold back to the identity matrix too. Leaving it
    // strong until cleanup caused the final jump from thick to crisp edges.
    animation.contrast.setAttribute("values",
      `1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 ${1 + 17 * remaining} ${-7 * remaining}`);
    if (progress === 1) finishInk(element, animation);
    else hasRunningAnimation = true;
  });
  if (hasRunningAnimation) inkFrame = requestAnimationFrame(renderInk);
}

function prepareInk(element, duration = 1400) {
  const filter = document.createElementNS(inkNS, "filter");
  const id = "ink-reveal-" + inkSequence++;
  filter.setAttribute("id", id);
  filter.setAttribute("x", "-25%");
  filter.setAttribute("y", "-50%");
  filter.setAttribute("width", "150%");
  filter.setAttribute("height", "200%");
  filter.setAttribute("color-interpolation-filters", "sRGB");
  filter.innerHTML = '<feTurbulence type="fractalNoise" baseFrequency="0.025 0.07" numOctaves="2" seed="8" result="noise" />'
    + '<feDisplacementMap in="SourceGraphic" in2="noise" scale="0" xChannelSelector="R" yChannelSelector="G" />'
    + '<feGaussianBlur stdDeviation="0" />'
    + '<feColorMatrix type="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 18 -7" />';
  inkDefs.append(filter);
  const animation = {
    filter,
    blur: filter.querySelector("feGaussianBlur"),
    warp: filter.querySelector("feDisplacementMap"),
    contrast: filter.querySelector("feColorMatrix"),
    size: parseFloat(getComputedStyle(element).fontSize),
    duration,
    start: Infinity,
  };
  inkAnimations.set(element, animation);
  element.style.filter = "url(#" + id + ")";
  // Set the initial silhouette before the next paint.
  animation.blur.setAttribute("stdDeviation", animation.size * 0.095);
  animation.warp.setAttribute("scale", animation.size * 0.22);
}

function setupTextReveals() {
  textObserver?.disconnect();
  cancelAnimationFrame(inkFrame);
  inkFrame = 0;
  inkAnimations.forEach((animation, element) => finishInk(element, animation));
  if (reducedMotion.matches || !("IntersectionObserver" in window)) return;
  textObserver = new IntersectionObserver((entries) => {
    entries.filter((entry) => !entry.isIntersecting).forEach((entry) => {
      const animation = inkAnimations.get(entry.target);
      // Re-arm after leaving the reading area, without restarting on every
      // scroll event while the visitor is reading the same title.
      if (animation && !Number.isFinite(animation.start)) return;
      if (animation) finishInk(entry.target, animation);
      prepareInk(entry.target);
    });
    entries.filter((entry) => entry.isIntersecting)
      .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
      .forEach((entry, index) => {
        const animation = inkAnimations.get(entry.target);
        if (animation) animation.start = performance.now() + Math.min(index, 3) * 35;
        if (!inkFrame) inkFrame = requestAnimationFrame(renderInk);
      });
  }, { threshold: 0, rootMargin: "0px 0px -3% 0px" });
  revealTargets.forEach((element) => {
      // Prepare before entering the viewport to avoid sharp text suddenly
      // turning into a blob when the observer fires.
      prepareInk(element);
      textObserver.observe(element);
  });
}

function startTextReveals() {
  const ready = document.fonts ? document.fonts.ready : Promise.resolve();
  ready.then(setupTextReveals);
}
startTextReveals();
reducedMotion.addEventListener("change", setupTextReveals);
window.addEventListener("pageshow", (event) => {
  if (event.persisted) setupTextReveals();
});

// The title is set in the UN-BREAK variable font: each slider drives one
// of its custom axes (SCRL, FRAG, KERN, ELIM). The settings go on the stage
// so both the title and the «404 FOUND» caption inherit them.
const logoStage = document.querySelector(".logo-stage");
const axisInputs = [...document.querySelectorAll(".type-control input")];
function updateTypeAxes() {
  logoStage.style.fontVariationSettings = axisInputs
    .map((input) => `"${input.dataset.axis}" ${input.value}`).join(", ");
  axisInputs.forEach((input) => {
    input.nextElementSibling.value = input.value;
    input.style.setProperty("--fill", input.value + "%");
  });
}
axisInputs.forEach((input) => input.addEventListener("input", updateTypeAxes));
updateTypeAxes();

// El título se puede escribir y siempre se ajusta al espacio del lienzo.
const logoBlock = document.querySelector(".logo-block");
const logoText = document.querySelector(".logo-text");
const LOGO_MAX_CHARS = 40;
let logoFrame = 0;
function fitLogo() {
  logoFrame = 0;
  const width = logoStage.clientWidth - parseFloat(getComputedStyle(logoStage).paddingRight);
  const height = logoStage.clientHeight;
  if (width < 20 || height < 20) return;
  logoBlock.style.fontSize = "100px";
  const box = logoBlock.getBoundingClientRect();
  if (!box.width || !box.height) return;
  const size = 100 * Math.min(width / box.width, height / box.height) * 0.99;
  logoBlock.style.fontSize = `${Math.max(14, Math.min(1000, size))}px`;
}
function scheduleLogoFit() {
  if (!logoFrame) logoFrame = requestAnimationFrame(() => { fitLogo(); placeLogoCaret(); });
}

// La barra de escribir es siempre la misma (grande, en lima y parpadeante): se coloca donde está el punto
// de escritura, o al final del texto si todavía no se ha hecho clic.
const logoCaret = document.querySelector(".logo-caret");
const caretCanvas = document.createElement("canvas").getContext("2d");
function lastTextNode(root) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let last = null;
  while (walker.nextNode()) last = walker.currentNode;
  return last;
}
// Mientras se escribe solo al entrar, indica dónde va la barra.
let typingRange = null;
function placeLogoCaret() {
  const style = getComputedStyle(logoText);
  const size = parseFloat(style.fontSize);
  caretCanvas.font = `${size}px "UN-BREAK"`;
  const metrics = caretCanvas.measureText("H");
  const selection = getSelection();
  const editing = document.activeElement === logoText && selection.rangeCount
    && logoText.contains(selection.anchorNode);
  if (editing && !selection.isCollapsed) {
    logoCaret.hidden = true;
    return;
  }
  // Posición del punto de escritura (o del final del texto).
  let range = null;
  if (typingRange) {
    range = typingRange;
  } else if (editing) {
    range = selection.getRangeAt(0).cloneRange();
  } else {
    const last = lastTextNode(logoText);
    if (last) {
      range = document.createRange();
      range.setStart(last, last.length);
      range.collapse(true);
    }
  }
  let rect = range && range.getClientRects()[0];
  let left;
  let top;
  if (rect && rect.height) {
    const afterLetter = range.startContainer.nodeType === 3 && range.startOffset > 0;
    left = rect.left + (afterLetter ? size * 0.12 : 0);
    top = rect.top;
  } else {
    // Línea vacía: se toma el borde del texto y se corrige la altura de la línea.
    const box = logoText.getBoundingClientRect();
    const contentHeight = metrics.fontBoundingBoxAscent + metrics.fontBoundingBoxDescent;
    const lineHeight = parseFloat(style.lineHeight) || size * 0.86;
    left = box.left;
    top = box.top - (contentHeight - lineHeight) / 2;
  }
  const block = logoBlock.getBoundingClientRect();
  logoCaret.hidden = false;
  logoCaret.style.height = `${metrics.actualBoundingBoxAscent}px`;
  logoCaret.style.transform = `translate(${left - block.left}px, ${top + metrics.fontBoundingBoxAscent - metrics.actualBoundingBoxAscent - block.top}px)`;
  // Mientras se mueve o se escribe, la barra se queda fija y vuelve a parpadear al parar.
  logoCaret.style.animation = "none";
  void logoCaret.offsetWidth;
  logoCaret.style.animation = "";
}
document.addEventListener("selectionchange", placeLogoCaret);
logoText.addEventListener("focus", placeLogoCaret);
logoText.addEventListener("blur", placeLogoCaret);
axisInputs.forEach((input) => input.addEventListener("input", () => setTimeout(placeLogoCaret, 160)));
new ResizeObserver(scheduleLogoFit).observe(logoStage);
document.fonts.ready.then(scheduleLogoFit);
logoText.addEventListener("beforeinput", (event) => {
  const adds = event.inputType === "insertText" || event.inputType === "insertParagraph";
  if (event.inputType.startsWith("format")
    || (adds && logoText.textContent.length >= LOGO_MAX_CHARS)) event.preventDefault();
});
logoText.addEventListener("paste", (event) => {
  event.preventDefault();
  const room = Math.max(0, LOGO_MAX_CHARS - logoText.textContent.length);
  const plain = event.clipboardData.getData("text/plain").replace(/\s*\n\s*/g, " ").slice(0, room);
  document.execCommand("insertText", false, plain);
});
logoText.addEventListener("drop", (event) => event.preventDefault());
logoText.addEventListener("input", () => {
  if (!logoText.textContent.trim()) logoText.textContent = "";
  scheduleLogoFit();
});
scheduleLogoFit();

// Al entrar, UN-BREAK se escribe letra a letra. El texto que falta ya ocupa su sitio
// (invisible), así el título no cambia de tamaño ni se mueve mientras aparece.
const LOGO_LINES = ["UN-", "BREAK"];
let typingTimer = 0;
function showTyped(line, count) {
  logoText.textContent = "";
  LOGO_LINES.forEach((word, index) => {
    const length = index < line ? word.length : index === line ? count : 0;
    const typed = document.createTextNode(word.slice(0, length));
    const ghost = document.createElement("span");
    ghost.className = "logo-ghost";
    ghost.textContent = word.slice(length);
    if (index) logoText.append(document.createElement("br"));
    logoText.append(typed, ghost);
    if (index === line) {
      typingRange = document.createRange();
      typingRange.setStart(length ? typed : ghost.firstChild, length);
      typingRange.collapse(true);
    }
  });
  placeLogoCaret();
}
function finishTyping() {
  if (!typingRange) return;
  clearTimeout(typingTimer);
  typingRange = null;
  logoText.innerHTML = LOGO_LINES.join("<br>");
  placeLogoCaret();
}
function startTyping() {
  if (reducedMotion.matches) return;
  const steps = LOGO_LINES.flatMap((word, line) =>
    Array.from({ length: word.length + 1 }, (_, count) => [line, count]));
  let step = 0;
  showTyped(...steps[0]);
  const next = () => {
    step += 1;
    if (step === steps.length) {
      finishTyping();
      return;
    }
    showTyped(...steps[step]);
    // Ritmo irregular, como una persona, con una pausa antes de la segunda línea.
    const pause = steps[step][1] === LOGO_LINES[steps[step][0]].length ? 230 : 60 + Math.random() * 80;
    typingTimer = setTimeout(next, pause);
  };
  document.fonts.ready.then(() => { typingTimer = setTimeout(next, 350); });
}
// Si alguien hace clic o entra con el teclado antes de que termine, el texto aparece entero.
logoText.addEventListener("pointerdown", finishTyping);
logoText.addEventListener("focus", finishTyping);
startTyping();

let metaFrame = 0;
function updateTopMeta() {
  metaFrame = 0;
  topMeta.classList.toggle("fixed-meta--hidden", window.scrollY > 20);
}
window.addEventListener("scroll", () => {
  if (!metaFrame) metaFrame = requestAnimationFrame(updateTopMeta);
}, { passive: true });
updateTopMeta();

const signupDialog = document.querySelector(".signup-dialog");
const signupTrigger = document.querySelector(".signup-trigger");
// Step 1 explains how to install the extension; step 2 lists the apps.
const signupSteps = [...signupDialog.querySelectorAll(".signup-step")];
const signupStepLabel = signupDialog.querySelector(".signup-step-label");
function showSignupStep(name) {
  signupSteps.forEach((step) => { step.hidden = step.dataset.step !== name; });
  const isApps = name === "apps";
  signupStepLabel.textContent = translate(isApps ? "PASO 2 / 2 — ELIGE UNA APP" : "PASO 1 / 2 — INSTALACIÓN");
  signupDialog.setAttribute("aria-labelledby", isApps ? "signup-apps-title" : "signup-title");
}
signupTrigger.addEventListener("click", () => {
  showSignupStep("install");
  signupDialog.showModal();
});
signupDialog.querySelector(".signup-next").addEventListener("click", () => {
  showSignupStep("apps");
  document.getElementById("signup-apps-title").focus();
});
signupDialog.querySelector(".signup-prev").addEventListener("click", () => {
  showSignupStep("install");
  signupDialog.querySelector(".signup-next").focus();
});
signupDialog.querySelector(".signup-close")
  .addEventListener("click", () => signupDialog.close());
// Clicking the backdrop (outside the inner panel) closes the dialog too.
signupDialog.addEventListener("click", (event) => {
  if (event.target === signupDialog) signupDialog.close();
});

// Prototype screen: slides in over the content side.
const prototypeView = document.querySelector(".prototype-view");
const prototypeTrigger = document.querySelector(".prototype-trigger");
const prototypeBack = prototypeView.querySelector(".prototype-back");
const story = document.querySelector(".story");

// El lado negro es un lienzo: la flecha del centro muestra (o esconde) la información del lado blanco.
function setRevealed(revealed) {
  // Con la pantalla dividida, los mockups sustituyen al título y los parámetros; en el lienzo vuelven.
  const galeria = document.querySelector(".identity__galeria");
  galeria.inert = !revealed;
  galeria.setAttribute("aria-hidden", String(!revealed));
  document.querySelectorAll(".identity .logo-stage, .identity .type-controls").forEach((zona) => {
    zona.inert = revealed;
    zona.setAttribute("aria-hidden", String(revealed));
  });
  document.body.classList.toggle("is-intro", !revealed);
  story.inert = !revealed;
  story.setAttribute("aria-hidden", String(!revealed));
  nextButton.setAttribute("aria-expanded", String(revealed));
  nextButton.setAttribute("aria-label", translate(revealed ? "Volver al lienzo" : "Mostrar la información"));
}
nextButton.addEventListener("click", () => {
  setRevealed(document.body.classList.contains("is-intro"));
});
setRevealed(false);
function setPrototypeOpen(open) {
  if (open) setRevealed(true);
  document.body.classList.toggle("is-prototype-open", open);
  prototypeTrigger.setAttribute("aria-expanded", String(open));
  prototypeView.setAttribute("aria-hidden", String(!open));
  prototypeView.inert = !open;
  story.inert = open;
  nextButton.inert = open;
  if (open) {
    prototypeView.scrollTop = 0;
    prototypeView.querySelectorAll(".prototype-panel:not([hidden]) video")
      .forEach((video) => video.play().catch(() => {}));
    prototypeBack.focus({ preventScroll: true });
  } else {
    prototypeTrigger.focus({ preventScroll: true });
  }
}
prototypeTrigger.addEventListener("click", () => {
  setPrototypeOpen(!document.body.classList.contains("is-prototype-open"));
});
prototypeBack.addEventListener("click", () => setPrototypeOpen(false));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && document.body.classList.contains("is-prototype-open")
    && !signupDialog.open) setPrototypeOpen(false);
});

// PHONE / DESKTOP tabs inside the prototype screen.
const prototypeTabs = [...prototypeView.querySelectorAll(".prototype-tab")];
// Switching device blurs the current mockup out, then blurs the next one in.
let tabSwitch = 0;
function showPrototypePanel(tab) {
  prototypeTabs.forEach((other) => {
    const selected = other === tab;
    const panel = document.getElementById(other.getAttribute("aria-controls"));
    panel.classList.remove("is-leaving");
    panel.hidden = !selected;
    panel.querySelectorAll("video").forEach((video) => {
      if (selected) video.play().catch(() => {});
      else video.pause();
    });
  });
}
function selectPrototypeTab(tab) {
  if (tab.getAttribute("aria-selected") === "true") return;
  prototypeTabs.forEach((other) => {
    const selected = other === tab;
    other.setAttribute("aria-selected", String(selected));
    other.tabIndex = selected ? 0 : -1;
  });
  const current = prototypeView.querySelector(".prototype-panel:not([hidden])");
  const id = ++tabSwitch;
  if (!current || reducedMotion.matches) {
    showPrototypePanel(tab);
    return;
  }
  current.classList.add("is-leaving");
  setTimeout(() => {
    if (id === tabSwitch) showPrototypePanel(tab);
  }, 250);
}
prototypeTabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectPrototypeTab(tab));
  tab.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowRight" && event.key !== "ArrowLeft") return;
    const step = event.key === "ArrowRight" ? 1 : -1;
    const next = prototypeTabs[(index + step + prototypeTabs.length) % prototypeTabs.length];
    selectPrototypeTab(next);
    next.focus();
  });
});

// Portada: la palabra de la plataforma rueda hacia arriba, una línea cada vez.
const platformTrack = document.querySelector(".platform-track");
const platformWords = [...platformTrack.children];
const PLATFORM_MOVE = 500;
const PLATFORM_HOLD = 800;
let platformIndex = 0;
let platformTimer = 0;

function placePlatform() {
  const line = platformWords[0].getBoundingClientRect().height;
  platformTrack.style.transform = `translateY(${-platformIndex * line}px)`;
}

// Cambia de posición sin transición (reinicio del bucle y cambios de tamaño).
function jumpPlatform(index) {
  platformTrack.classList.add("is-resetting");
  platformIndex = index;
  platformWords.forEach((word) => word.classList.remove("is-leaving"));
  placePlatform();
  void platformTrack.offsetHeight;
  platformTrack.classList.remove("is-resetting");
}

// La última palabra repite la primera: al llegar a ella se vuelve al inicio.
function settlePlatform() {
  if (platformIndex === platformWords.length - 1) jumpPlatform(0);
}

function movePlatform() {
  settlePlatform();
  platformWords[platformIndex].classList.add("is-leaving");
  platformIndex += 1;
  platformWords[platformIndex].classList.remove("is-leaving");
  revealPlatform();
  placePlatform();
  platformTimer = setTimeout(() => {
    platformTimer = setTimeout(movePlatform, PLATFORM_HOLD);
  }, PLATFORM_MOVE);
}

function revealPlatform() {
  const word = platformWords[platformIndex];
  const previous = inkAnimations.get(word);
  if (previous) finishInk(word, previous);
  prepareInk(word, PLATFORM_HOLD);
  inkAnimations.get(word).start = performance.now();
  if (!inkFrame) inkFrame = requestAnimationFrame(renderInk);
}

function runPlatformRotator() {
  clearTimeout(platformTimer);
  settlePlatform();
  if (document.hidden || reducedMotion.matches) return;
  revealPlatform();
  platformTimer = setTimeout(movePlatform, PLATFORM_HOLD);
}

window.addEventListener("resize", () => jumpPlatform(platformIndex));
document.addEventListener("visibilitychange", runPlatformRotator);
reducedMotion.addEventListener("change", runPlatformRotator);
runPlatformRotator();

// Desplegable de apps: el del móvil y el del ordenador van a la par y enseñan el mockup de esa app.
const appMenus = [...document.querySelectorAll(".app-menu")];
function setMenuOpen(menu, open, focusOption = false) {
  const button = menu.querySelector(".app-select");
  const list = menu.querySelector(".app-options");
  button.setAttribute("aria-expanded", String(open));
  list.hidden = !open;
  if (open && focusOption) list.querySelector('[aria-selected="true"]').focus();
}
function closeMenus(except) {
  appMenus.forEach((menu) => { if (menu !== except) setMenuOpen(menu, false); });
}
function showApp(app) {
  appMenus.forEach((menu) => {
    menu.querySelectorAll("[role=option]").forEach((option) => {
      const selected = option.dataset.app === app;
      option.setAttribute("aria-selected", String(selected));
      if (selected) menu.querySelector(".app-select__value").textContent = option.textContent.slice(2);
    });
  });
  document.querySelectorAll(".media[data-app]").forEach((screen) => {
    const active = screen.dataset.app === app;
    screen.hidden = !active;
    const video = screen.querySelector("video");
    if (!video || video.hidden) return;
    if (active) video.play().catch(() => {});
    else video.pause();
  });
}
appMenus.forEach((menu) => {
  const button = menu.querySelector(".app-select");
  const list = menu.querySelector(".app-options");
  const options = [...list.querySelectorAll("[role=option]")];
  const choose = (option) => {
    showApp(option.dataset.app);
    setMenuOpen(menu, false);
    button.focus();
  };
  button.addEventListener("click", () => {
    closeMenus(menu);
    setMenuOpen(menu, list.hidden, true);
  });
  button.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    closeMenus(menu);
    setMenuOpen(menu, true, true);
  });
  options.forEach((option, index) => {
    option.addEventListener("click", () => choose(option));
    option.addEventListener("keydown", (event) => {
      const moves = { ArrowDown: index + 1, ArrowUp: index - 1, Home: 0, End: options.length - 1 };
      if (event.key in moves) {
        event.preventDefault();
        options[(moves[event.key] + options.length) % options.length].focus();
      } else if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        choose(option);
      } else if (event.key === "Escape") {
        event.stopPropagation();
        setMenuOpen(menu, false);
        button.focus();
      } else if (event.key === "Tab") {
        setMenuOpen(menu, false);
      }
    });
  });
});
document.addEventListener("click", (event) => {
  if (!event.target.closest(".app-menu")) closeMenus();
});
showApp("instagram");

// Capturas del proceso: se amplían en una ventana, con tamaño limitado, en vez de abrirse a pantalla completa.
const visor = document.querySelector(".visor");
const visorImg = visor.querySelector(".visor__img");
const visorPie = visor.querySelector(".visor__pie");
document.querySelectorAll(".hito__capturas a, .calle__fotos a").forEach((enlace) => {
  enlace.addEventListener("click", (event) => {
    event.preventDefault();
    const miniatura = enlace.querySelector("img");
    visorImg.src = enlace.href;
    visorImg.alt = miniatura.alt;
    visorPie.textContent = enlace.querySelector(".hito__pie, .calle__pie").textContent;
    visor.showModal();
  });
});
visor.addEventListener("click", () => visor.close());

// «Cómo se rompe»: cada eje tiene su propia simulación, con un deslizador que mueve solo ese eje.
document.querySelectorAll(".sim").forEach((sim) => {
  const input = sim.querySelector("input");
  const valor = sim.querySelector("output");
  const muestra = sim.querySelector(".sim__muestra");
  const actualizar = () => {
    muestra.style.fontVariationSettings = `"${input.dataset.axis}" ${input.value}`;
    valor.value = input.value;
    input.style.setProperty("--fill", input.value + "%");
  };
  input.addEventListener("input", actualizar);
  actualizar();
});

// Carrusel de mockups. Pasan solas y además siguen al dedo.
// La imagen del centro se amplía; las de los lados pasan al centro.
const pista = document.querySelector(".calle__fotos");
const fotos = [...pista.children];
const puntos = document.querySelector(".calle__puntos");
let actual = 0;
let inicioX = null;
let reloj;

// avance: cuánto se ha arrastrado, en imágenes (0 = en reposo).
function colocar(avance = 0) {
  const total = fotos.length;
  fotos.forEach((foto, n) => {
    const d = ((((n - actual + avance + total / 2) % total) + total) % total) - total / 2;
    // Si una imagen da la vuelta de un extremo al otro, salta sin animación (fuera de la vista).
    const antes = Number(foto.dataset.d ?? d);
    if (Math.abs(d - antes) > total / 2) {
      foto.classList.add("salto");
      foto.style.setProperty("--d", d);
      void foto.offsetWidth;
      foto.classList.remove("salto");
    } else {
      foto.style.setProperty("--d", d);
    }
    foto.dataset.d = String(d);
    foto.dataset.pos = String(Math.round(d));
  });
}
function mostrarFoto(i) {
  actual = (i + fotos.length) % fotos.length;
  colocar();
  programar();
  [...puntos.children].forEach((punto, n) => punto.setAttribute("aria-current", String(n === actual)));
}
fotos.forEach((foto, n) => {
  const punto = document.createElement("button");
  punto.type = "button";
  punto.setAttribute("aria-label", foto.textContent.trim());
  punto.addEventListener("click", () => mostrarFoto(n));
  puntos.append(punto);
  foto.querySelector("a").addEventListener("focus", (e) => { if (e.target.matches(":focus-visible")) mostrarFoto(n); });
});

let avance = 0, arrastrado = false;
pista.addEventListener("pointerdown", (e) => { inicioX = e.clientX; avance = 0; arrastrado = false; });
pista.addEventListener("pointermove", (e) => {
  if (inicioX === null) return;
  const dx = e.clientX - inicioX;
  if (!arrastrado && Math.abs(dx) < 8) return;
  if (!arrastrado) { arrastrado = true; pista.setPointerCapture(e.pointerId); pista.classList.add("arrastrando"); }
  avance = Math.max(-1, Math.min(1, -dx / pista.clientWidth));
  colocar(avance);
});
function soltar() {
  if (inicioX === null) return;
  inicioX = null;
  pista.classList.remove("arrastrando");
  if (arrastrado) mostrarFoto(Math.abs(avance) > 0.15 ? actual + Math.sign(avance) : actual);
}
pista.addEventListener("pointerup", soltar);
pista.addEventListener("pointercancel", soltar);
pista.addEventListener("dragstart", (e) => e.preventDefault());
pista.addEventListener("click", (e) => {
  const foto = e.target.closest("li");
  if (!arrastrado && foto && foto.dataset.pos === "0") return;
  e.preventDefault();
  e.stopPropagation();
  if (!arrastrado && foto) mostrarFoto(fotos.indexOf(foto));
  arrastrado = false;
}, true);
mostrarFoto(0);

// Avance automático en móvil y escritorio. Se pausa al arrastrar o ampliar una foto.
function programar() {
  clearTimeout(reloj);
  reloj = setTimeout(() => {
    if (!visor.open && inicioX === null && !document.body.classList.contains("is-intro")) mostrarFoto(actual + 1);
    else programar();
  }, 3000);
}

// Galería del proceso: la fila se tiñe de lima y se abre un panel con todas las capturas.
const galeriaFila = document.querySelector(".galeria-fila");
const galeriaDialogo = document.getElementById("galeria-proceso");
if (galeriaFila && galeriaDialogo) {
  const lista = galeriaDialogo.querySelector(".galeria-dialogo__lista");
  const cuenta = galeriaDialogo.querySelector(".galeria-dialogo__cuenta");
  const fotosProceso = [...lista.children];
  function ajustarOrigenGaleria() {
    const caja = galeriaFila.getBoundingClientRect();
    const panel = galeriaDialogo.getBoundingClientRect();
    galeriaDialogo.style.setProperty("--arriba", (caja.top - panel.top) + "px");
    galeriaDialogo.style.setProperty("--abajo", (panel.bottom - caja.bottom) + "px");
    galeriaDialogo.style.setProperty("--izquierda", (caja.left - panel.left) + "px");
    galeriaDialogo.style.setProperty("--derecha", (panel.right - caja.right) + "px");
  }
  galeriaFila.addEventListener("click", () => {
    if (galeriaFila.classList.contains("activa")) return;
    galeriaFila.classList.add("activa");
    setTimeout(() => {
      galeriaDialogo.showModal();
      lista.scrollTop = 0;
      ajustarOrigenGaleria();
    }, reducedMotion.matches ? 0 : 250);
  });
  galeriaDialogo.addEventListener("close", () => galeriaFila.classList.remove("activa"));
  let cerrando = false;
  async function cerrarGaleria() {
    if (cerrando || !galeriaDialogo.open) return;
    cerrando = true;
    ajustarOrigenGaleria();
    galeriaDialogo.classList.add("cerrando");
    const apertura = galeriaDialogo.getAnimations().find(a => a.animationName === "abrir-galeria");
    if (apertura && apertura.currentTime > 0 && !reducedMotion.matches) {
      apertura.reverse();
      // Si cambia la preferencia de movimiento, la animación se cancela.
      await apertura.finished.catch(() => {});
    }
    galeriaDialogo.close();
    galeriaDialogo.classList.remove("cerrando");
    cerrando = false;
  }
  galeriaDialogo.querySelector(".galeria-dialogo__cerrar").addEventListener("click", cerrarGaleria);
  galeriaDialogo.addEventListener("cancel", (event) => {
    event.preventDefault();
    cerrarGaleria();
  });
  galeriaDialogo.addEventListener("click", (e) => { if (e.target === galeriaDialogo) cerrarGaleria(); });
  lista.addEventListener("scroll", () => {
    const tope = lista.getBoundingClientRect().top + 40;
    let actual = 0;
    fotosProceso.forEach((foto, n) => { if (foto.getBoundingClientRect().top <= tope) actual = n; });
    cuenta.textContent = String(actual + 1).padStart(2, "0") + " / " + fotosProceso.length;
  }, { passive: true });
}

// El enlace de «Proceso de la extensión» abre el prototipo de visualización.
document.querySelector(".proto-link").addEventListener("click", () => document.querySelector(".prototype-trigger").click());
