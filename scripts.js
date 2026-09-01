const mobileCardQuery = window.matchMedia("(max-width: 760px)");
const cardSelector = "[data-mobile-observe]";
const burnTargetSelector = "h1, h2, h3, .eyebrow, .lede, .about__text p, .card p, .card h3, .cta p, .cta h2, .footer__time, .footer__coords, .footer__bottom p";
const burnState = {
  x: window.innerWidth / 2,
  y: window.innerHeight / 2,
  lastMoveX: window.innerWidth / 2,
  lastMoveY: window.innerHeight / 2,
  lastMoveTime: performance.now(),
  visible: false,
  active: false,
};

let mobileCardObserver = null;
let candleCursor = null;
let candleToggle = null;
let burnChars = [];
let lastBurnAt = 0;

function setActiveCard(entries) {
  entries.forEach((entry) => {
    const card = entry.target;

    if (entry.isIntersecting) {
      card.classList.add("is-active");
    } else {
      card.classList.remove("is-active");
    }
  });
}

function initMobileCardScroll() {
  const cards = Array.from(document.querySelectorAll(cardSelector));

  if (mobileCardObserver) {
    mobileCardObserver.disconnect();
    mobileCardObserver = null;
  }

  if (!cards.length || !mobileCardQuery.matches) {
    cards.forEach((card) => card.classList.remove("is-active"));
    return;
  }

  mobileCardObserver = new IntersectionObserver(setActiveCard, {
    threshold: 0.2,
    rootMargin: "-15% 0px -35% 0px",
  });

  cards.forEach((card) => mobileCardObserver.observe(card));
}

function updateLiveTime() {
  const timeNode = document.getElementById("live-time");

  if (!timeNode) return;

  const date = new Date();
  const timeZone = "Asia/Kolkata";
  const timezoneParts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    timeZoneName: "short",
  }).formatToParts(date);
  const tzName = timezoneParts.find((part) => part.type === "timeZoneName")?.value || "IST";

  const weekday = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "long",
  }).format(date).toUpperCase();
  const month = new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "long",
  }).format(date).toUpperCase();
  const day = new Intl.DateTimeFormat("en-US", {
    timeZone,
    day: "numeric",
  }).format(date);
  const year = new Intl.DateTimeFormat("en-US", {
    timeZone,
    year: "numeric",
  }).format(date);
  const time = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(date).toUpperCase();

  const displayTz = tzName === "GMT+5:30" ? "IST" : tzName;
  timeNode.textContent = `${displayTz} ${weekday}, ${month} ${day}, ${year} AT ${time}`;
}

function createCandleCursor() {
  if (window.matchMedia("(pointer: coarse)").matches) {
    document.body.classList.add("is-touch");
    return;
  }

  candleCursor = document.createElement("div");
  candleCursor.className = "candle-cursor";
  candleCursor.setAttribute("aria-hidden", "true");
  document.body.appendChild(candleCursor);
}

function setCursorPosition(x, y) {
  burnState.x = x;
  burnState.y = y;
  document.documentElement.style.setProperty("--cursor-x", `${x}px`);
  document.documentElement.style.setProperty("--cursor-y", `${y}px`);

  if (candleCursor) {
    candleCursor.style.transform = `translate3d(${x - 9}px, ${y - 28}px, 0)`;
  }
}

function clearBurnMarks() {
  burnChars.forEach((char) => {
    char.classList.remove("is-scorched", "is-burning", "is-burned");
    delete char.dataset.burning;
  });
}

function setCandleMode(isLit) {
  burnState.active = isLit && !document.body.classList.contains("is-touch");
  document.body.classList.toggle("candle-off", !isLit);
  clearBurnMarks();

  if (candleToggle) {
    candleToggle.textContent = isLit ? "Blow out" : "Ignite";
    candleToggle.setAttribute("aria-pressed", String(isLit));
  }

  if (isLit) {
    burnState.lastMoveTime = performance.now();
    lastBurnAt = 0;
    setCursorPosition(burnState.x, burnState.y);
    requestAnimationFrame(runBurnLoop);
  } else if (candleCursor) {
    candleCursor.style.transform = "translate3d(-999px, -999px, 0)";
  }
}

function initCandleToggle() {
  candleToggle = document.getElementById("candle-toggle");

  if (!candleToggle) return;

  candleToggle.addEventListener("click", () => {
    setCandleMode(document.body.classList.contains("candle-off"));
  });
}

function wrapTextNode(textNode) {
  const text = textNode.textContent;

  if (!text || !text.trim()) return;

  const fragment = document.createDocumentFragment();
  const parts = text.split(/(\s+)/);

  parts.forEach((part) => {
    if (!part) return;

    if (/^\s+$/.test(part)) {
      fragment.appendChild(document.createTextNode(part));
      return;
    }

    const word = document.createElement("span");
    word.className = "burn-word";

    Array.from(part).forEach((character) => {
      const char = document.createElement("span");
      char.className = "burn-char";
      char.textContent = character;
      word.appendChild(char);
    });

    fragment.appendChild(word);
  });

  textNode.replaceWith(fragment);
}

function prepareBurnTargets() {
  const targets = document.querySelectorAll(burnTargetSelector);

  targets.forEach((target) => {
    if (target.dataset.burnReady === "true") return;

    target.classList.add("burn-target");
    target.dataset.burnReady = "true";

    const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.textContent || !node.textContent.trim()) {
          return NodeFilter.FILTER_REJECT;
        }

        if (node.parentElement?.closest("a, button, svg, script, style")) {
          return NodeFilter.FILTER_REJECT;
        }

        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const textNodes = [];

    while (walker.nextNode()) {
      textNodes.push(walker.currentNode);
    }

    textNodes.forEach(wrapTextNode);
  });

  burnChars = Array.from(document.querySelectorAll(".burn-char"));
}

function igniteChar(char) {
  if (!char || char.classList.contains("is-burned") || char.dataset.burning === "true") {
    return;
  }

  char.dataset.burning = "true";
  char.classList.add("is-scorched", "is-burning");

  window.setTimeout(() => {
    char.classList.remove("is-burning");
  }, 120);

  window.setTimeout(() => {
    char.classList.remove("is-scorched");
    char.classList.add("is-burned");
    delete char.dataset.burning;
  }, 520);
}

function findCharsNearCursor(radius) {
  const litChars = [];
  const radiusSquared = radius * radius;

  burnChars.forEach((char) => {
    if (char.classList.contains("is-burned")) return;

    const rect = char.getBoundingClientRect();
    const charX = rect.left + rect.width / 2;
    const charY = rect.top + rect.height / 2;
    const dx = charX - burnState.x;
    const dy = charY - burnState.y;
    const distanceSquared = dx * dx + dy * dy;

    if (distanceSquared <= radiusSquared) {
      litChars.push({ char, distanceSquared });
    }
  });

  litChars.sort((a, b) => a.distanceSquared - b.distanceSquared);
  return litChars;
}

function runBurnLoop(now) {
  if (!burnState.active) return;

  const idleFor = now - burnState.lastMoveTime;
  const nearbyChars = findCharsNearCursor(84);

  nearbyChars.slice(0, 14).forEach(({ char }) => {
    if (!char.classList.contains("is-burned")) {
      char.classList.add("is-scorched");
    }
  });

  if (idleFor > 520 && now - lastBurnAt > 70) {
    nearbyChars.slice(0, 5).forEach(({ char }) => igniteChar(char));
    lastBurnAt = now;
  }

  requestAnimationFrame(runBurnLoop);
}

function handlePointerMove(event) {
  if (!burnState.active || document.body.classList.contains("is-touch")) return;

  const movedDistance = Math.hypot(event.clientX - burnState.lastMoveX, event.clientY - burnState.lastMoveY);

  if (movedDistance > 6) {
    document.querySelectorAll(".burn-char.is-scorched:not(.is-burning):not(.is-burned)").forEach((char) => {
      char.classList.remove("is-scorched");
    });
    burnState.lastMoveX = event.clientX;
    burnState.lastMoveY = event.clientY;
    burnState.lastMoveTime = performance.now();
  }

  if (!burnState.visible) {
    burnState.visible = true;
    document.body.classList.add("cursor-visible");
  }

  setCursorPosition(event.clientX, event.clientY);
}

function initCandleBurn() {
  createCandleCursor();
  prepareBurnTargets();
  initCandleToggle();
  setCursorPosition(window.innerWidth / 2, window.innerHeight / 2);

  if (!document.body.classList.contains("is-touch")) {
    document.addEventListener("mousemove", handlePointerMove, { passive: true });
    document.addEventListener("mouseleave", () => {
      if (candleCursor) {
        candleCursor.style.transform = "translate3d(-999px, -999px, 0)";
      }
    });
    setCandleMode(true);
  } else {
    setCandleMode(false);
  }
}

initMobileCardScroll();
mobileCardQuery.addEventListener("change", initMobileCardScroll);
updateLiveTime();
setInterval(updateLiveTime, 1000);
initCandleBurn();
