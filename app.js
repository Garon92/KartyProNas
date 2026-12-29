(() => {
  "use strict";

  const CATS = window.CATEGORIES;
  const catById = Object.fromEntries(CATS.map(c => [c.id, c]));
  const $ = id => document.getElementById(id);

  // ---------- Uložení do prohlížeče (nemusí být dostupné – pak se jen nepamatuje) ----------
  const store = {
    get(key, fallback) {
      try {
        const v = localStorage.getItem("kpn:" + key);
        return v == null ? fallback : JSON.parse(v);
      } catch { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem("kpn:" + key, JSON.stringify(value)); } catch {}
    },
    remove(key) {
      try { localStorage.removeItem("kpn:" + key); } catch {}
    }
  };

  const hash = s => {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return (h >>> 0).toString(36);
  };

  // ---------- Stav ----------
  let players = store.get("players", []);
  let custom = store.get("custom", []);            // [{id, text}]
  // Odkaz na jedno téma, třeba …/#fantazie: balíček jen z něj. Uložený výběr kategorií zůstane, dokud ho nezměníte.
  let only = CATS.some(c => c.id === location.hash.slice(1)) ? location.hash.slice(1) : null;
  let disabled = new Set(only ? CATS.map(c => c.id).filter(id => id !== only) : store.get("disabled", []));
  let history = store.get("history", []);          // id karet v pořadí, jak byly vytaženy
  let allCards = [];
  let byId = new Map();
  // Když telefon stránku mezitím zavřel, vrátit se k rozehrané kartě. Po delší pauze začít vějířem.
  const RESUME_FOR = 6 * 60 * 60 * 1000;
  const last = store.get("open", null);            // {id, at}
  const resumed = !only && last && Date.now() - last.at < RESUME_FOR ? history.indexOf(last.id) : -1;
  let pos = resumed < 0 ? history.length : resumed; // pos === history.length → karta rubem nahoru
  // Ukládají se jen zaškrtnutá jména, nikdy samotné odpovědi.
  const answered = new Map(store.get("answered", []).map(([id, names]) => [id, new Set(names)]));
  let busy = false;

  function buildCards() {
    const current = history[pos];
    allCards = [];
    for (const [cat, list] of Object.entries(window.CARDS)) {
      for (const text of list) allCards.push({ id: cat + ":" + hash(text), cat, text });
    }
    for (const c of custom) allCards.push({ id: "vlastni:" + c.id, cat: "vlastni", text: c.text });
    byId = new Map(allCards.map(c => [c.id, c]));
    history = history.filter(id => byId.has(id));
    // Po smazání vlastní otázky se může změnit pořadí vytažených karet.
    pos = byId.has(current) ? history.indexOf(current) : history.length;
  }

  function save() {
    store.set("players", players);
    store.set("custom", custom);
    if (!only) store.set("disabled", [...disabled]);
    store.set("history", history);
  }

  // Bez otočené karty klíč smazat: při pouhém otevření se nesmí nic uložit,
  // jinak by si /prenos.js myslel, že na garon.cz už data jsou, a ze staré adresy je nepřenesl.
  function saveOpen() {
    if (faceUp()) store.set("open", { id: history[pos], at: Date.now() });
    else store.remove("open");
  }

  function saveAnswers() {
    store.set("answered", [...answered].map(([id, names]) => [id, [...names]]));
  }

  const enabled = c => !disabled.has(c.cat);
  const remaining = () => {
    const drawn = new Set(history);
    return allCards.filter(c => enabled(c) && !drawn.has(c.id));
  };
  const faceUp = () => pos < history.length;
  const plural = (n, one, few, many) => n === 1 ? one : n >= 2 && n <= 4 ? few : many;

  const game = $("game");
  const fan = $("fan");
  const card = $("card");
  const btnNext = $("btnNext");
  const btnPrev = $("btnPrev");
  const back = card.querySelector(".back");
  const compact = matchMedia("(max-width: 640px)");
  const reduceMotion = matchMedia("(prefers-reduced-motion: reduce)");

  function icon(id) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.classList.add("icon");
    svg.setAttribute("aria-hidden", "true");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute("href", "icons/ui.svg#" + id);
    svg.append(use);
    return svg;
  }

  function bold(text) {
    const b = document.createElement("b");
    b.textContent = text;
    return b;
  }

  function fillFront() {
    const c = byId.get(history[pos]);
    const cat = catById[c.cat];
    card.style.setProperty("--cat", cat.color);
    $("catIcon").setAttribute("href", "icons/ui.svg#" + cat.id);
    $("catName").textContent = cat.name;
    $("cardNum").textContent = "#" + (pos + 1);
    const q = $("question");
    // Krátké předložky a spojky ponechat s následujícím slovem.
    q.textContent = c.text.replace(/(^|\s)([kKsSvVzZoOuUaAiI])\s+/g, "$1$2 ");
    q.className = "question" + (c.text.length > 130 ? " xl" : c.text.length > 100 ? " l" : c.text.length > 62 ? " m" : "");
    q.scrollTop = 0;
    if (players.length) $("starter").replaceChildren("Začíná ", bold(players[pos % players.length]));
    else $("starter").textContent = "Odpovídá každý";
  }

  function render(deal = false) {
    const left = remaining().length;
    const up = faceUp();
    const empty = !up && !left;
    game.dataset.view = up ? "question" : empty ? "empty" : "fan";
    $("empty").hidden = !empty;
    card.hidden = !up;
    fan.hidden = $("intro").hidden = up || empty;
    if (up) fillFront();
    else if (empty) {
      const anyOn = allCards.some(enabled);
      $("emptyTitle").textContent = anyOn ? "Prošli jste celý balíček!" : "Vyberte si téma";
      $("emptyText").textContent = anyOn ? "Chcete si zahrát znovu?" : "Pro pokračování zapněte alespoň jednu kategorii.";
      $("btnReshuffle").hidden = !anyOn;
      $("btnEnable").hidden = anyOn;
    } else {
      if (players.length) $("picker").replaceChildren("Na řadě je ", bold(players[pos % players.length]));
      else $("picker").textContent = "Na otázku odpoví každý po svém.";
      buildFan(left, deal);
    }

    $("playerCount").hidden = !players.length;
    $("playerCount").textContent = players.length;
    const categories = CATS.filter(cat => cat.id !== "vlastni" || custom.length);
    const active = categories.filter(cat => !disabled.has(cat.id)).length;
    $("catCount").hidden = active === categories.length;
    $("catCount").textContent = active;
    btnPrev.hidden = pos === 0;
    btnNext.hidden = empty;
    $("nextLabel").textContent = !up ? "Náhodná karta" :
      pos + 1 < history.length ? "Další karta" : left ? "Vybrat další" : "Dokončit";
    $("nextIcon").setAttribute("href", "icons/ui.svg#" + (up ? "arrow" : "shuffle"));
    $("counter").hidden = empty;
    $("counterText").replaceChildren(left >= 2 && left <= 4 ? "Zbývají " : "Zbývá ", bold(left), " " + plural(left, "karta", "karty", "karet"));
    renderAnswers();
    saveOpen();
    keepAwake();
  }

  function renderAnswers() {
    const box = $("answers");
    box.replaceChildren();
    box.hidden = !faceUp() || !players.length;
    if (box.hidden) return;
    const id = history[pos];
    const set = answered.get(id) || new Set();
    const label = document.createElement("div");
    label.className = "answer-label";
    label.setAttribute("aria-live", "polite");
    box.append(label);
    function summary() {
      const done = players.every(p => set.has(p));
      label.classList.toggle("done", done);
      label.textContent = done ? "Všichni odpověděli!" : "Kdo už odpověděl?";
    }
    summary();
    for (let k = 0; k < players.length; k++) {
      const name = players[(pos + k) % players.length];
      const chip = document.createElement("button");
      function update() {
        chip.className = set.has(name) ? "chip done" : "chip";
        chip.setAttribute("aria-pressed", set.has(name));
      }
      update();
      chip.append(icon("check"), name);
      chip.onclick = () => {
        set.has(name) ? set.delete(name) : set.add(name);
        if (set.size) answered.set(id, set);
        else answered.delete(id);
        saveAnswers();
        update();
        summary();
      };
      box.append(chip);
    }
  }

  // ---------- Vějíř karet ----------
  const layouts = {
    1: ["sun"],
    2: ["flower", "sun"],
    3: ["moon", "sun", "cloud"],
    4: ["moon", "flower", "sun", "heart"],
    5: ["moon", "flower", "sun", "cloud", "heart"]
  };

  function setArt(el, id) {
    el.dataset.art = id;
    el.querySelector(".motif").setAttribute("href", "icons/cards.svg#" + id);
  }

  function buildFan(left, deal) {
    const n = Math.min(left, compact.matches ? 3 : 5);
    const spread = compact.matches ? 55 : 64;
    const angle = compact.matches ? 16 : 12;
    fan.replaceChildren();
    if (!n) return;
    const artwork = n === 3 && pos % 2 ? ["flower", "sun", "heart"] : layouts[n];
    artwork.forEach((art, i) => {
      const b = document.createElement("button");
      const offset = i - (n - 1) / 2;
      b.className = deal ? "fan-card deal" : "fan-card";
      b.setAttribute("aria-label", `Vybrat kartu ${i + 1}`);
      b.style.setProperty("--x", offset * spread + "%");
      b.style.setProperty("--y", offset * offset * (compact.matches ? 10 : 5.3) + "%");
      b.style.setProperty("--a", offset * angle + "deg");
      b.style.zIndex = n - Math.abs(2 * offset);
      b.append(back.cloneNode(true));
      setArt(b, art);
      b.addEventListener("click", () => choose(b));
      fan.append(b);
    });
  }

  compact.addEventListener("change", () => {
    if (!fan.hidden) buildFan(remaining().length, false);
  });

  // ---------- Animace ----------
  function setBusy(value) {
    busy = value;
    for (const btn of document.querySelectorAll(".controls button, .top-actions button, .speak")) {
      btn.setAttribute("aria-disabled", value);
    }
  }

  async function animate(el, frames, duration) {
    if (reduceMotion.matches || !el.animate) return;
    const animation = el.animate(frames, { duration, easing: "cubic-bezier(.22,.75,.32,1)" });
    try { await animation.finished; } catch { /* animaci přerušilo překreslení */ }
  }

  // ---------- Displej nezhasne, dokud se povídá nad otázkou ----------
  const AWAKE_FOR = 15 * 60 * 1000;                // bez doteku ho déle nedržet, kdyby telefon někdo odložil
  let wakeLock = null;
  let sleepTimer;
  // Při odchodu z aplikace zámek ruší sám prohlížeč.
  const holding = () => wakeLock && !wakeLock.released;

  function letSleep() {
    wakeLock?.release();
    wakeLock = null;
  }

  async function keepAwake() {
    clearTimeout(sleepTimer);
    if (!faceUp() || document.hidden) return letSleep();
    sleepTimer = setTimeout(letSleep, AWAKE_FOR);
    if (holding() || !navigator.wakeLock) return;
    try {
      const lock = await navigator.wakeLock.request("screen");
      if (holding() || !faceUp()) lock.release();
      else wakeLock = lock;
    } catch { /* úspora baterie, nebo prohlížeč čeká na první dotek */ }
  }

  let touched = false;
  function onTouch() {
    touched = true;
    keepAwake();
  }
  for (const type of ["touchend", "click", "keydown"]) document.addEventListener(type, onTouch, { capture: true, passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) saveOpen();
    keepAwake();
  });
  window.addEventListener("pagehide", saveOpen);

  // ---------- Čtení nahlas ----------
  const btnSpeak = $("btnSpeak");
  const tts = btnSpeak && "speechSynthesis" in window && "SpeechSynthesisUtterance" in window ? window.speechSynthesis : null;
  let czVoice = null;
  let utterance = null;                            // právě čtená věta; null = nic se nečte

  function pickVoice() {
    const voices = tts.getVoices();
    const cz = voices.filter(v => /^cs([-_]|$)/i.test(v.lang));
    czVoice = cz.find(v => v.localService) || cz[0] || null;
    // když prohlížeč hlasy zná, ale český mezi nimi není, tlačítko radši schovat
    btnSpeak.hidden = voices.length > 0 && !czVoice;
  }

  function setSpeaking(on) {
    btnSpeak.classList.toggle("speaking", on);
    btnSpeak.title = on ? "Zastavit čtení" : "Přečíst nahlas";
    btnSpeak.setAttribute("aria-label", btnSpeak.title);
  }

  function stopSpeaking() {
    if (!tts) return;
    utterance = null;
    tts.cancel();
    setSpeaking(false);
  }

  // nahlas jen první tvar z „chtěl/a“ nebo „sám/sama“ (jinak hlas čte „lomeno a“) a bez emoji
  const spoken = t => t.replace(/(\p{L})\/\p{L}+/gu, "$1").replace(/\p{Extended_Pictographic}/gu, "");

  function speak() {
    if (busy || !faceUp()) return;
    const u = new SpeechSynthesisUtterance(spoken(byId.get(history[pos]).text));
    u.lang = czVoice ? czVoice.lang : "cs-CZ";
    if (czVoice) u.voice = czVoice;
    u.rate = 0.95;
    let started = false;
    u.onstart = () => { started = true; };
    // když se čtení do pár vteřin vůbec nerozběhne, tlačítko vrátit (a bez hlasů schovat)
    const watchdog = setTimeout(() => {
      if (utterance !== u || started) return;
      stopSpeaking();
      if (!tts.getVoices().length) btnSpeak.hidden = true;
    }, 4000);
    u.onend = u.onerror = () => {
      clearTimeout(watchdog);
      if (utterance !== u) return;                 // ozvala se už zastavená věta
      utterance = null;
      setSpeaking(false);
    };
    if (tts.speaking || tts.pending) tts.cancel();
    if (tts.paused) tts.resume();
    utterance = u;
    setSpeaking(true);
    tts.speak(u);
  }

  if (tts) {
    tts.cancel();                                  // Chrome umí dočítat i po obnovení stránky
    btnSpeak.hidden = false;
    pickVoice();
    if (tts.addEventListener) tts.addEventListener("voiceschanged", pickVoice);
    else tts.onvoiceschanged = pickVoice;
    btnSpeak.addEventListener("click", () => (utterance ? stopSpeaking() : speak()));
    document.addEventListener("visibilitychange", () => { if (document.hidden) stopSpeaking(); });
    window.addEventListener("pagehide", stopSpeaking);
  }

  // ---------- Akce ----------
  const random = list => list[Math.floor(Math.random() * list.length)];

  // Nejdřív téma, pak karta z něj. Témata se střídají a pár vlastních otázek se mezi stovkami neztratí.
  function pick(pool) {
    const previous = history.length ? byId.get(history[history.length - 1]).cat : null;
    const cats = [...new Set(pool.map(c => c.cat))];
    const cat = random(cats.length > 1 ? cats.filter(id => id !== previous) : cats);
    return random(pool.filter(c => c.cat === cat));
  }

  async function choose(fanCard) {
    if (busy || faceUp()) return;
    const pool = remaining();
    if (!pool.length) return;
    setBusy(true);
    const from = fanCard.getBoundingClientRect();
    const width = fanCard.offsetWidth;
    const height = fanCard.offsetHeight;
    const angle = fanCard.style.getPropertyValue("--a");
    const keyboard = fanCard.matches(":focus-visible");
    history.push(pick(pool).id);
    pos = history.length - 1;
    save();
    setArt(card, fanCard.dataset.art);
    render();

    // Otočení vychází z polohy konkrétní zvolené karty.
    const to = card.getBoundingClientRect();
    const dx = from.left + from.width / 2 - (to.left + to.width / 2);
    const dy = from.top + from.height / 2 - (to.top + to.height / 2);
    const start = `translate(${dx}px,${dy}px) rotate(${angle}) scale(${width / to.width},${height / to.height})`;
    if (keyboard) btnNext.focus({ preventScroll: true });
    if (!reduceMotion.matches) { try { navigator.vibrate?.(12); } catch {} }
    await Promise.all([
      animate(card, [{ transform: start }, { transform: "none" }], 480),
      animate(card.querySelector(".card-inner"), [
        { transform: "rotateY(-180deg)" }, { transform: "rotateY(0deg)" }
      ], 550)
    ]);
    setBusy(false);
  }

  async function goTo(target) {
    stopSpeaking();
    setBusy(true);
    if (faceUp()) {
      const dir = target < pos ? 1 : -1;
      await animate(card, [
        { transform: card.style.transform || "none", opacity: 1 },
        { transform: `translateX(${dir * 85}%) rotate(${dir * 13}deg)`, opacity: 0 }
      ], 230);
    }
    card.style.transform = "";
    pos = target;
    render(true);
    if (faceUp()) animate(card, [{ opacity: 0, transform: "scale(.91)" }, { opacity: 1, transform: "none" }], 260);
    setBusy(false);
  }

  function next() {
    if (busy) return;
    if (faceUp()) goTo(pos + 1);
    else if (!fan.hidden) choose(random(fan.children));
  }

  function prev() {
    if (!busy && pos > 0) goTo(pos - 1);
  }

  function reshuffle() {
    stopSpeaking();
    history = [];
    pos = 0;
    answered.clear();
    saveAnswers();
    save();
    render(true);
  }

  // ---------- Tažení po otočené kartě ----------
  let drag = null;
  card.addEventListener("pointerdown", e => {
    if (busy || !faceUp() || e.button > 0 || !e.isPrimary || e.target.closest("button")) return;
    drag = { x: e.clientX, y: e.clientY, dx: 0, moved: false };
    card.setPointerCapture(e.pointerId);
  });
  card.addEventListener("pointermove", e => {
    if (!drag || !e.isPrimary) return;
    drag.dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.abs(drag.dx) > 10 && Math.abs(drag.dx) > Math.abs(dy)) drag.moved = true;
    if (drag.moved) card.style.transform = `translateX(${drag.dx}px) rotate(${drag.dx / 25}deg)`;
  });
  function endDrag(e) {
    if (!drag || !e.isPrimary) return;
    const { dx, moved } = drag;
    drag = null;
    if (!moved) return;
    if (e.type === "pointerup" && dx < -70) next();
    else if (e.type === "pointerup" && dx > 70 && pos > 0) prev();
    else card.style.transform = "";
  }
  card.addEventListener("pointerup", endDrag);
  card.addEventListener("pointercancel", endDrag);

  btnNext.addEventListener("click", next);
  btnPrev.addEventListener("click", prev);
  $("btnReshuffle").addEventListener("click", reshuffle);

  document.addEventListener("keydown", e => {
    if (e.altKey || e.ctrlKey || e.metaKey || document.querySelector("dialog[open]")) return;
    if (e.key === "ArrowRight") next();
    else if (e.key === "ArrowLeft") prev();
    else if (e.key === " " && e.target === document.body) { e.preventDefault(); next(); }
  });

  // ---------- Dialogy ----------
  function openDialog(id) {
    if (busy) return;
    stopSpeaking();
    const d = $(id);
    if (id === "dlgPlayers") renderPlayers();
    if (id === "dlgCategories") renderCats();
    if (id === "dlgSettings") { renderCustom(); renderOffline(); }
    d.showModal();
    d.scrollTop = 0;
  }
  document.querySelectorAll("dialog").forEach(d => {
    d.addEventListener("click", e => {
      if (e.target !== d) return;
      const r = d.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close();
    });
    d.addEventListener("close", () => {
      if (!document.querySelector("dialog[open]")) render();
    });
  });
  $("btnPlayers").onclick = () => openDialog("dlgPlayers");
  $("btnCategories").onclick = $("btnEnable").onclick = () => openDialog("dlgCategories");
  $("btnSettings").onclick = () => openDialog("dlgSettings");
  $("btnCustom").onclick = () => {
    $("dlgCategories").close();
    openDialog("dlgSettings");
    $("inpCustom").focus();
  };

  function delButton(label, onClick) {
    const b = document.createElement("button");
    b.className = "del round";
    b.type = "button";
    b.setAttribute("aria-label", label);
    b.append(icon("close"));
    b.onclick = onClick;
    return b;
  }

  // Hráči
  function renderPlayers() {
    const ul = $("playerList");
    ul.replaceChildren();
    players.forEach((name, i) => {
      const li = document.createElement("li");
      const num = document.createElement("span");
      num.className = "num";
      num.textContent = i + 1;
      li.append(num, name, delButton("Odebrat " + name, () => {
        players.splice(i, 1);
        for (const set of answered.values()) set.delete(name);
        saveAnswers();
        $("inpPlayer").setCustomValidity("");
        save();
        renderPlayers();
      }));
      ul.append(li);
    });
    $("btnShufflePlayers").hidden = players.length < 2;
  }
  $("inpPlayer").oninput = e => e.target.setCustomValidity("");
  $("formPlayer").addEventListener("submit", e => {
    e.preventDefault();
    const inp = $("inpPlayer");
    const name = inp.value.trim().replace(/\s+/g, " ");
    if (!name || players.includes(name)) {
      inp.setCustomValidity(name ? "Tohle jméno už hraje. Zkus jiné." : "Napiš jméno hráče.");
      inp.reportValidity();
      return;
    }
    players.push(name);
    save();
    renderPlayers();
    inp.value = "";
    inp.focus();
  });
  $("btnShufflePlayers").addEventListener("click", () => {
    const before = players.slice();
    for (let i = players.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [players[i], players[j]] = [players[j], players[i]];
    }
    if (before.every((name, i) => name === players[i])) players.push(players.shift());
    save();
    renderPlayers();
  });

  // Kategorie
  function updateSummary() {
    const count = allCards.filter(enabled).length;
    $("catSummary").textContent = count + " " + plural(count, "otázka", "otázky", "otázek") + " v balíčku";
    $("btnAll").textContent = count === allCards.length ? "Vypnout vše" : "Zapnout vše";
  }

  // Kdo přišel odkazem na jedno téma a kategorie si změní, tomu od té chvíle platí a uloží se jeho výběr.
  function chooseCats() {
    if (!only) return;
    only = null;
    window.history.replaceState(null, "", location.pathname + location.search);
  }
  function renderCats() {
    const box = $("catList");
    box.replaceChildren();
    for (const cat of CATS) {
      const count = allCards.filter(c => c.cat === cat.id).length;
      if (!count) continue;
      const label = document.createElement("label");
      label.className = "cat-toggle";
      const dot = document.createElement("span");
      dot.className = "dot";
      dot.style.background = `color-mix(in srgb, ${cat.color} 30%, white)`;
      dot.append(icon(cat.id));
      const cnt = document.createElement("span");
      cnt.className = "count";
      cnt.textContent = count;
      const inp = document.createElement("input");
      inp.type = "checkbox";
      inp.checked = !disabled.has(cat.id);
      inp.onchange = () => {
        chooseCats();
        inp.checked ? disabled.delete(cat.id) : disabled.add(cat.id);
        save();
        updateSummary();
      };
      const sw = document.createElement("span");
      sw.className = "switch";
      label.append(dot, cat.name, cnt, inp, sw);
      box.append(label);
    }
    updateSummary();
  }
  $("btnAll").onclick = () => {
    chooseCats();
    disabled = allCards.every(enabled) ? new Set(allCards.map(c => c.cat)) : new Set();
    save();
    renderCats();
  };

  // Vlastní otázky
  function renderCustom() {
    const ul = $("customList");
    ul.replaceChildren();
    custom.forEach((c, i) => {
      const li = document.createElement("li");
      li.append(c.text, delButton("Smazat otázku " + c.text, () => {
        custom.splice(i, 1);
        answered.delete("vlastni:" + c.id);
        saveAnswers();
        buildCards();
        save();
        renderCustom();
      }));
      ul.append(li);
    });
  }
  $("formCustom").addEventListener("submit", e => {
    e.preventDefault();
    const inp = $("inpCustom");
    const text = inp.value.trim().replace(/\s+/g, " ");
    if (text) {
      custom.push({ id: Date.now().toString(36), text });
      buildCards();
      disabled.delete("vlastni");
      save();
      renderCustom();
    }
    inp.value = "";
    inp.focus();
  });

  $("btnReset").onclick = () => openDialog("dlgReset");
  $("confirmReset").onclick = () => {
    $("dlgSettings").close();
    reshuffle();
  };

  // ---------- Offline ----------
  function renderOffline() {
    const el = $("offlineStatus");
    if (!("serviceWorker" in navigator)) {
      el.textContent = "Tento prohlížeč nepodporuje hraní bez internetu.";
      return;
    }
    el.textContent = "Ukládám hru pro použití bez internetu…";
    navigator.serviceWorker.ready.then(() => {
      el.textContent = "Hra je uložená a funguje i bez internetu.";
    });
  }
  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
    // nová verze převzala stránku: rovnou ji načíst, pokud zrovna nikdo nehraje s otočenou kartou
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener("controllerchange", () => {
      if (hadController && (!faceUp() || !touched) && !busy && !document.querySelector("dialog[open]")) location.reload();
    });
  }

  // ---------- Start ----------
  buildCards();
  render(true);
})();
