const STORAGE_KEY = "chessbots.v1";
const DEFAULT_AVATAR = "♞";
const MAX_AVATAR_IMAGE_SIZE = 1024 * 1024;
const AVATAR_IMAGE_TYPES = ["image/gif", "image/jpeg", "image/png", "image/webp"];
const COLORS = ["#344a32", "#4a3547", "#4a3e2e", "#30474a", "#493737", "#3c3b4e"];
const DIALOGUE_CATEGORIES = [
  { id: "botInCheck", label: "When the bot is in check" },
  { id: "botGivesCheck", label: "When the bot gives check" },
  { id: "botCapture", label: "When the bot captures" },
  { id: "playerCapture", label: "When the player captures" },
  { id: "botWins", label: "When the bot wins" },
  { id: "botLoses", label: "When the bot loses" },
  { id: "draw", label: "When the game is a draw" },
  { id: "random", label: "Random lines (may occur anytime)" }
];
const STARTER_BOTS = [
  { id: "starter-moss", name: "Moss", elo: 1240, avatar: "♞", color: "#344a32", dialogue: ["I saw that coming.", "A patient move. I like it.", "The quiet ones are always plotting."], packId: "starter-cozy", owner: null },
  { id: "starter-bishop", name: "Bishop of Bark", elo: 980, avatar: "🐕", color: "#4a3e2e", dialogue: ["Every good plan needs a little sniff test.", "You can't rush a good walk.", "Well played! Treat yourself."], packId: "starter-cozy", owner: null },
  { id: "starter-glitch", name: "Glitch", elo: 1675, avatar: "🤖", color: "#30474a", dialogue: ["Calculating... just kidding. Nice move.", "This was not in the opening manual.", "Beep boop. Your turn."], packId: "starter-arcade", owner: null },
  { id: "starter-pixel", name: "Pixel", elo: 1420, avatar: "👾", color: "#493737", dialogue: ["Press start to continue.", "Ooh, that's a combo.", "Final boss energy."], packId: "starter-arcade", owner: null },
  { id: "starter-ivy", name: "Ivy", elo: 1520, avatar: "🦊", color: "#4a3547", dialogue: ["A little misdirection never hurt.", "I do love a tangled position.", "You found my secret."], packId: null, owner: null }
];
const STARTER_PACKS = [
  { id: "starter-cozy", name: "The Cozy Corner", theme: "Gentle opponents for a slow afternoon and a warm cup of tea.", owner: null, botIds: ["starter-moss", "starter-bishop"] },
  { id: "starter-arcade", name: "Arcade After Dark", theme: "Neon-lit rivals with a little extra main-character energy.", owner: null, botIds: ["starter-glitch", "starter-pixel"] }
];
const state = {
  users: [],
  bots: [],
  packs: [],
  userId: null,
  view: "discover",
  filter: "all",
  search: ""
};
let activeGame = null;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const elements = {
  botGrid: $("#bot-grid"),
  packGrid: $("#pack-grid"),
  emptyState: $("#empty-state"),
  modalBackdrop: $("#modal-backdrop"),
  modalContent: $("#modal-content"),
  accountArea: $("#account-area"),
  search: $("#search-input")
};

function emptyDialogue() {
  return Object.fromEntries(DIALOGUE_CATEGORIES.map(category => [category.id, []]));
}

function normalizeDialogue(dialogue) {
  const normalized = emptyDialogue();
  if (Array.isArray(dialogue)) {
    normalized.random = dialogue.filter(line => typeof line === "string" && line.trim()).map(line => line.trim());
    return normalized;
  }
  if (!dialogue || typeof dialogue !== "object") return normalized;
  for (const { id } of DIALOGUE_CATEGORIES) {
    if (Array.isArray(dialogue[id])) {
      normalized[id] = dialogue[id].filter(line => typeof line === "string" && line.trim()).map(line => line.trim());
    }
  }
  return normalized;
}

function allDialogueLines(dialogue) {
  const categories = normalizeDialogue(dialogue);
  return DIALOGUE_CATEGORIES.flatMap(category => categories[category.id]);
}

function safeId() {
  return crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function readStorage() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return false;
    const data = JSON.parse(saved);
    if (!data || !Array.isArray(data.users) || !Array.isArray(data.bots) || !Array.isArray(data.packs)) return false;
    state.users = data.users;
    state.bots = data.bots.map(bot => ({ ...bot, dialogue: normalizeDialogue(bot.dialogue) }));
    state.packs = data.packs;
    state.userId = data.userId || null;
    if (state.userId && !state.users.some(user => user.id === state.userId)) state.userId = null;
    return true;
  } catch {
    showToast("Saved data could not be loaded. Your browser storage may be unavailable.");
    return false;
  }
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      users: state.users,
      bots: state.bots,
      packs: state.packs,
      userId: state.userId
    }));
    return true;
  } catch {
    showToast("Could not save your changes. Check that browser storage is available.");
    return false;
  }
}

function currentUser() {
  return state.users.find(user => user.id === state.userId) || null;
}

function visibleBots() {
  return state.bots.filter(bot => !bot.owner || bot.owner === state.userId);
}

function visiblePacks() {
  return state.packs.filter(pack => !pack.owner || pack.owner === state.userId);
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function isAvatarImage(avatar) {
  return /^data:image\/(?:gif|jpeg|png|webp);base64,[a-z\d+/]+=*$/i.test(String(avatar || ""));
}

function avatarContent(avatar) {
  return isAvatarImage(avatar)
    ? `<img src="${escapeHtml(avatar)}" alt="">`
    : escapeHtml(avatar || DEFAULT_AVATAR);
}

function updateAvatarPreview(avatar) {
  const preview = $("#avatar-preview", elements.modalContent);
  if (preview) preview.innerHTML = avatarContent(avatar);
}

function render() {
  const user = currentUser();
  const ownBots = user ? state.bots.filter(bot => bot.owner === user.id) : [];
  const ownPacks = user ? state.packs.filter(pack => pack.owner === user.id) : [];
  $("#bot-count").textContent = ownBots.length;
  $("#pack-count").textContent = ownPacks.length;
  elements.accountArea.innerHTML = user
    ? `<div class="signed-in"><span class="signed-avatar">${escapeHtml(user.name.slice(0, 1).toUpperCase())}</span><span class="signed-name">${escapeHtml(user.name)}</span><button class="button button-quiet" data-action="sign-out">Sign out</button></div>`
    : `<button class="button button-quiet" data-action="open-auth">Sign in</button><button class="button button-primary" data-action="open-auth" data-auth-mode="signup">Create account <span aria-hidden="true">↗</span></button>`;

  $$(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.view === state.view));
  const isPacks = state.view === "my-packs";
  const isMine = state.view === "my-bots";
  $("#section-kicker").textContent = isMine ? "Your little corner of the board" : isPacks ? "Themed collections" : "Made by the community";
  $("#section-title").textContent = isMine ? "Your bots" : isPacks ? "Find your people" : "Meet the characters";
  $("#section-description").textContent = isMine
    ? "Every bot you create, all in one place."
    : isPacks ? "Curated casts of chess bots with a shared personality." : "A cast of chess minds, each with a little something to say.";
  $("#hero").classList.toggle("hidden", isMine || isPacks);
  $(".section-actions [data-action='create-bot']").classList.toggle("hidden", isPacks);
  elements.search.closest(".search-box").classList.toggle("hidden", isPacks);
  $("#filter-row").classList.toggle("hidden", isPacks);
  elements.botGrid.classList.toggle("hidden", isPacks);
  elements.packGrid.classList.toggle("hidden", !isPacks);

  if (isPacks) {
    renderPacks(visiblePacks());
  } else {
    let bots = isMine ? ownBots : visibleBots();
    if (state.filter === "packs" && !isMine) bots = bots.filter(bot => bot.packId);
    if (state.search.trim()) {
      const query = state.search.trim().toLowerCase();
      bots = bots.filter(bot => `${bot.name} ${allDialogueLines(bot.dialogue).join(" ")} ${packName(bot.packId)}`.toLowerCase().includes(query));
    }
    renderBots(bots, isMine);
    $("#result-count").textContent = `${bots.length} ${bots.length === 1 ? "bot" : "bots"}`;
  }
}

function packName(packId) {
  return state.packs.find(pack => pack.id === packId)?.name || "";
}

function renderBots(bots, isMine) {
  elements.botGrid.innerHTML = bots.map(bot => {
    const own = bot.owner === state.userId && !!state.userId;
    const quote = allDialogueLines(bot.dialogue)[0] || "A new voice on the board.";
    const pack = packName(bot.packId);
    return `<article class="bot-card">
      <div class="card-top">
        <span class="avatar" style="background:${escapeHtml(bot.color || COLORS[0])}">${avatarContent(bot.avatar)}</span>
        <span class="elo-badge"><span aria-hidden="true">♟</span> ${Number(bot.elo) || 800} ELO</span>
      </div>
      <h3>${escapeHtml(bot.name)}</h3>
      <p class="bot-maker">${own ? "Made by you" : "Community bot"}</p>
      <div class="bot-quote">“${escapeHtml(quote)}”</div>
      <div class="card-footer">
        <span class="pack-tag">${pack ? `<span>✦</span>${escapeHtml(pack)}` : `<span>♞</span>Independent bot`}</span>
        <div class="card-actions">
          ${own ? `<button class="icon-button" data-action="edit-bot" data-id="${escapeHtml(bot.id)}" aria-label="Edit ${escapeHtml(bot.name)}" title="Edit bot">✎</button><button class="icon-button" data-action="delete-bot" data-id="${escapeHtml(bot.id)}" aria-label="Delete ${escapeHtml(bot.name)}" title="Delete bot">×</button>` : ""}
          <button class="icon-button" data-action="view-bot" data-id="${escapeHtml(bot.id)}" aria-label="View ${escapeHtml(bot.name)}'s dialogue" title="View bot">↗</button>
          ${!isMine && state.userId ? `<button class="icon-button" data-action="add-to-pack" data-id="${escapeHtml(bot.id)}" aria-label="Add ${escapeHtml(bot.name)} to a pack" title="Add to pack">＋</button>` : ""}
        </div>
      </div>
    </article>`;
  }).join("");
  const empty = bots.length === 0;
  elements.emptyState.classList.toggle("hidden", !empty);
  $("#empty-title").textContent = isMine ? "Your board is still empty" : "No bots found";
  $("#empty-copy").textContent = isMine ? "Create your first bot and give it a voice." : "Try another search, or make the first move yourself.";
  const createButton = elements.emptyState.querySelector("[data-action]");
  createButton.dataset.action = "create-bot";
  createButton.textContent = isMine ? "Create your first bot ↗" : "Create a bot ↗";
}

function renderPacks(packs) {
  elements.packGrid.innerHTML = packs.map(pack => {
    const bots = pack.botIds.map(id => state.bots.find(bot => bot.id === id)).filter(Boolean);
    return `<article class="pack-card">
      <div class="eyebrow"><span class="status-dot"></span>${pack.owner === state.userId && state.userId ? "Your collection" : "Bot pack"}</div>
      <h3>${escapeHtml(pack.name)}</h3>
      <p>${escapeHtml(pack.theme)}</p>
      <div class="pack-card-foot"><span>${bots.length} ${bots.length === 1 ? "bot" : "bots"} · <button class="text-button" data-action="view-pack" data-id="${escapeHtml(pack.id)}">View collection ↗</button></span><span class="pack-avatars">${bots.slice(0, 4).map(bot => `<i class="avatar" style="background:${escapeHtml(bot.color || COLORS[0])}">${avatarContent(bot.avatar)}</i>`).join("")}</span></div>
      ${pack.owner === state.userId && state.userId ? `<button class="icon-button pack-delete" data-action="delete-pack" data-id="${escapeHtml(pack.id)}" aria-label="Delete ${escapeHtml(pack.name)}" title="Delete pack">×</button>` : ""}
    </article>`;
  }).join("");
  const empty = packs.length === 0;
  elements.emptyState.classList.toggle("hidden", !empty);
  $("#empty-title").textContent = "No packs yet";
  $("#empty-copy").textContent = state.userId ? "Bring your bots together around a shared theme." : "Sign in to create a themed collection of your favorite bots.";
  const button = elements.emptyState.querySelector("[data-action]");
  button.dataset.action = state.userId ? "create-pack" : "open-auth";
  button.textContent = state.userId ? "Create a bot pack ↗" : "Sign in to get started ↗";
}

function setView(view) {
  state.view = view;
  state.filter = "all";
  state.search = "";
  elements.search.value = "";
  render();
  if (view === "my-bots" && !state.userId) openAuth();
  if (view === "my-packs" && !state.userId) openAuth();
  $("#collection").scrollIntoView({ behavior: "smooth", block: "start" });
}

function openModal(content) {
  elements.modalContent.innerHTML = content;
  elements.modalBackdrop.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  const firstInput = $("input:not([type=hidden]), textarea, select, button", elements.modalContent);
  firstInput?.focus();
}

function closeModal() {
  if (activeGame?.timer) window.clearTimeout(activeGame.timer);
  activeGame = null;
  elements.modalBackdrop.classList.add("hidden");
  document.body.style.overflow = "";
}

function openAuth(mode = "signin") {
  if (mode === "signup") {
    openModal(`<div class="modal-kicker">Your place at the board</div><h2 id="modal-title">Create your account</h2><p class="modal-intro">Save your bots and build collections around the characters you love.</p>
      <form id="auth-form" data-mode="signup">
        <div class="form-field"><label for="auth-name">Your name</label><input id="auth-name" name="name" autocomplete="name" maxlength="32" required placeholder="Ada Lovelace"></div>
        <div class="form-field"><label for="auth-email">Email</label><input id="auth-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com"></div>
        <div class="form-field"><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" autocomplete="new-password" minlength="8" required placeholder="At least 8 characters"><div class="form-help">For this demo, your account is saved only in this browser.</div></div>
        <button class="button button-primary modal-submit" type="submit">Create account <span aria-hidden="true">↗</span></button>
      </form><p class="form-switch">Already have an account? <button class="text-button" data-action="switch-auth" data-mode="signin">Sign in</button></p>`);
  } else {
    openModal(`<div class="modal-kicker">Welcome back</div><h2 id="modal-title">Sign in to Chessbots</h2><p class="modal-intro">Pick up where you left off and get back to building your collection.</p>
      <form id="auth-form" data-mode="signin">
        <div class="form-field"><label for="auth-email">Email</label><input id="auth-email" name="email" type="email" autocomplete="email" required placeholder="you@example.com"></div>
        <div class="form-field"><label for="auth-password">Password</label><input id="auth-password" name="password" type="password" autocomplete="current-password" required placeholder="Your password"></div>
        <button class="button button-primary modal-submit" type="submit">Sign in <span aria-hidden="true">↗</span></button>
      </form><p class="form-switch">New around here? <button class="text-button" data-action="switch-auth" data-mode="signup">Create an account</button></p>`);
  }
}

async function passwordHash(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error("Secure password hashing is unavailable. Open the app on localhost or HTTPS.");
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits({ name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 120000, hash: "SHA-256" }, key, 256);
  return [...new Uint8Array(bits)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

async function submitAuth(form) {
  const formData = new FormData(form);
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const mode = form.dataset.mode;
  const submit = $("button[type=submit]", form);
  submit.disabled = true;
  try {
    if (mode === "signup") {
      const name = String(formData.get("name") || "").trim();
      if (state.users.some(user => user.email === email)) throw new Error("An account with that email already exists in this browser.");
      const salt = safeId();
      const user = { id: safeId(), name, email, salt, passwordHash: await passwordHash(password, salt) };
      state.users.push(user);
      state.userId = user.id;
    } else {
      const user = state.users.find(entry => entry.email === email);
      if (!user || await passwordHash(password, user.salt) !== user.passwordHash) throw new Error("That email and password don't match an account on this browser.");
      state.userId = user.id;
    }
    if (!persist()) return;
    closeModal();
    render();
    showToast(mode === "signup" ? "Account created. Your board is ready." : `Welcome back, ${currentUser().name}.`);
  } catch (error) {
    showFormError(error.message);
  } finally {
    submit.disabled = false;
  }
}

function showFormError(message) {
  let error = $("#form-error", elements.modalContent);
  if (!error) {
    error = document.createElement("p");
    error.id = "form-error";
    error.setAttribute("role", "alert");
    error.style.cssText = "color:#efaa98;font-size:11px;margin:0 0 12px";
    const form = $("form", elements.modalContent);
    form?.insertBefore(error, $("button[type=submit]", form));
  }
  if (error) error.textContent = message;
}

function openBotForm(bot = null) {
  if (!requireSignIn()) return;
  const editing = !!bot;
  const avatar = String(bot?.avatar || DEFAULT_AVATAR);
  const avatarIsImage = isAvatarImage(avatar);
  const color = bot?.color || COLORS[0];
  const dialogue = normalizeDialogue(bot?.dialogue);
  openModal(`<div class="modal-kicker">${editing ? "Fine-tune your character" : "A new voice on the board"}</div><h2 id="modal-title">${editing ? "Edit your bot" : "Create a bot"}</h2><p class="modal-intro">${editing ? "Tweak the details and keep your character feeling just right." : "Set their strength, pick a face, and write the things they say."}</p>
    <form id="bot-form" data-id="${escapeHtml(bot?.id || "")}">
      <div class="form-row"><div class="form-field"><label for="bot-name">Bot name</label><input id="bot-name" name="name" maxlength="32" required value="${escapeHtml(bot?.name || "")}" placeholder="e.g. Moss"></div><div class="form-field"><label for="bot-elo">Elo rating</label><input id="bot-elo" name="elo" type="number" min="100" max="3000" step="1" required value="${escapeHtml(bot?.elo || 1200)}"></div></div>
      <div class="form-field"><span class="field-label">Avatar</span><div class="avatar-editor"><span class="avatar avatar-preview" id="avatar-preview" style="background:${escapeHtml(color)}">${avatarContent(avatar)}</span><div class="avatar-inputs"><label for="avatar-emoji">Use any emoji</label><input id="avatar-emoji" type="text" maxlength="16" autocomplete="off" value="${avatarIsImage ? "" : escapeHtml(avatar)}" placeholder="Type or paste an emoji"><label for="avatar-image">Or upload an image</label><input id="avatar-image" type="file" accept="image/gif,image/jpeg,image/png,image/webp"><div class="form-help">PNG, JPEG, GIF, or WebP; up to 1 MB.</div></div></div><input type="hidden" name="avatar" value="${escapeHtml(avatar)}"><div class="swatch-row">${COLORS.map(item => `<button type="button" class="color-choice ${item === color ? "selected" : ""}" data-color="${item}" style="background:${item}" aria-label="Choose avatar background color"></button>`).join("")}</div><input type="hidden" name="color" value="${escapeHtml(color)}"></div>
      <div class="form-field"><span class="field-label">Dialogue lines</span><div class="form-help">Add up to 12 lines total. Put one quote on each line. Random lines can play after any move or game event.</div>${DIALOGUE_CATEGORIES.map(category => `<label for="dialogue-${category.id}">${escapeHtml(category.label)}</label><textarea id="dialogue-${category.id}" name="dialogue-${category.id}" maxlength="1200" placeholder="One line per quote">${escapeHtml(dialogue[category.id].join("\n"))}</textarea>`).join("")}</div>
      <button class="button button-primary modal-submit" type="submit">${editing ? "Save changes" : "Create bot"} <span aria-hidden="true">↗</span></button>
    </form>`);
}

function openPackForm() {
  if (!requireSignIn()) return;
  const ownBots = state.bots.filter(bot => bot.owner === state.userId);
  openModal(`<div class="modal-kicker">A cast of your own</div><h2 id="modal-title">Create a bot pack</h2><p class="modal-intro">Bring your characters together around a shared world, mood, or running joke.</p>
    <form id="pack-form">
      <div class="form-field"><label for="pack-name">Pack name</label><input id="pack-name" name="name" maxlength="48" required placeholder="e.g. The Midnight Club"></div>
      <div class="form-field"><label for="pack-theme">What's the theme?</label><textarea id="pack-theme" name="theme" maxlength="240" required placeholder="A sentence or two to set the scene..."></textarea></div>
      <div class="form-field"><span class="field-label">Add your bots</span>${ownBots.length ? ownBots.map(bot => `<label class="checkbox-row"><input type="checkbox" name="botIds" value="${escapeHtml(bot.id)}"> <span class="avatar" style="width:28px;height:28px;border-radius:7px;background:${escapeHtml(bot.color || COLORS[0])};font-size:16px">${avatarContent(bot.avatar)}</span> ${escapeHtml(bot.name)} <span class="result-count">${Number(bot.elo) || 800} ELO</span></label>`).join("") : `<div class="form-help">No bots yet — you can create your pack now and add bots later.</div>`}</div>
      <button class="button button-primary modal-submit" type="submit">Create bot pack <span aria-hidden="true">↗</span></button>
    </form>`);
}

function openAddToPack(botId) {
  const packs = state.packs.filter(pack => pack.owner === state.userId);
  const bot = state.bots.find(item => item.id === botId);
  if (!bot) return;
  if (!packs.length) {
    openPackForm();
    return;
  }
  openModal(`<div class="modal-kicker">Add a new member</div><h2 id="modal-title">Choose a bot pack</h2><p class="modal-intro">Add ${escapeHtml(bot.name)} to one of your collections.</p><div class="pack-select-list">${packs.map(pack => `<button class="pack-select-option" data-action="add-bot-to-pack" data-bot-id="${escapeHtml(botId)}" data-pack-id="${escapeHtml(pack.id)}"><span><strong>${escapeHtml(pack.name)}</strong><small>${escapeHtml(pack.theme)}</small></span><span>↗</span></button>`).join("")}</div>`);
}

function showBot(botId) {
  const bot = state.bots.find(item => item.id === botId);
  if (!bot) return;
  const dialogue = normalizeDialogue(bot.dialogue);
  const lineCount = allDialogueLines(dialogue).length;
  openModal(`<div class="modal-kicker">A character on the board</div><div class="bot-detail-head"><span class="avatar" style="background:${escapeHtml(bot.color || COLORS[0])}">${avatarContent(bot.avatar)}</span><span><h2 id="modal-title">${escapeHtml(bot.name)}</h2><p>${Number(bot.elo) || 800} ELO</p></span></div>
    <div class="detail-meta"><span>${escapeHtml(packName(bot.packId) || "Independent bot")}</span><span>${lineCount} dialogue ${lineCount === 1 ? "line" : "lines"}</span></div>
    <div class="eyebrow">Things ${escapeHtml(bot.name)} might say</div><ul class="dialogue-list">${DIALOGUE_CATEGORIES.flatMap(category => dialogue[category.id].map(line => `<li>“${escapeHtml(line)}” <span class="dialogue-trigger">${escapeHtml(category.label)}</span></li>`)).join("") || "<li>This bot hasn't added any dialogue yet.</li>"}</ul>
    <p class="form-help">Dialogue is selected by the category you assign to each line. Random lines can occur during any move or game event.</p>
    <button class="button button-primary modal-submit" data-action="play-bot" data-id="${escapeHtml(bot.id)}">Play a game <span aria-hidden="true">↗</span></button>`);
}

function gameMarkup() {
  const game = activeGame;
  const position = game.position;
  const legalMoves = position.turn === "w" ? ChessGame.getLegalMoves(position, "w") : [];
  const files = "abcdefgh";
  const pieces = {
    w: { k: "♔", q: "♕", r: "♖", b: "♗", n: "♘", p: "♙" },
    b: { k: "♚", q: "♛", r: "♜", b: "♝", n: "♞", p: "♟" }
  };
  const isFinished = ["checkmate", "stalemate"].includes(position.status);
  const status = position.status === "checkmate"
    ? `${position.turn === "w" ? game.bot.name : "You"} win by checkmate.`
    : position.status === "stalemate" ? "Draw by stalemate."
      : position.turn === "b" ? `${game.bot.name} is thinking…`
        : position.status === "check" ? "You are in check. Find a safe move."
          : "Your move — you are White.";
  const squares = position.board.map((row, rowIndex) => row.map((piece, colIndex) => {
    const square = `${rowIndex}-${colIndex}`;
    const selected = game.selected?.r === rowIndex && game.selected?.c === colIndex;
    const legal = legalMoves.some(move => move.from.r === game.selected?.r && move.from.c === game.selected?.c &&
      move.to.r === rowIndex && move.to.c === colIndex);
    const tone = (rowIndex + colIndex) % 2 ? "dark" : "light";
    const label = `${files[colIndex]}${8 - rowIndex}${piece ? ` ${piece.color === "w" ? "white" : "black"} ${piece.type}` : ""}`;
    return `<button type="button" class="chess-square ${tone}${selected ? " selected" : ""}${legal ? " legal" : ""}${legal && piece ? " capture-target" : ""}" data-square="${square}" aria-label="${label}" ${position.turn !== "w" || isFinished ? "disabled" : ""}>${piece ? `<span class="chess-piece ${piece.color === "w" ? "white-piece" : "black-piece"}">${pieces[piece.color][piece.type]}</span>` : ""}${colIndex === 0 ? `<small class="rank-label">${8 - rowIndex}</small>` : ""}${rowIndex === 7 ? `<small class="file-label">${files[colIndex]}</small>` : ""}</button>`;
  }).join("")).join("");
  return `<div class="game-kicker">A local chess demo</div>
    <div class="game-heading"><span class="avatar" style="background:${escapeHtml(game.bot.color || COLORS[0])}">${avatarContent(game.bot.avatar)}</span><div><h2 id="modal-title">Playing ${escapeHtml(game.bot.name)}</h2><p>You are White · ${Number(game.bot.elo) || 800} ELO</p></div></div>
    <p class="game-status" role="status">${escapeHtml(status)}</p>
    <div class="chess-board" role="group" aria-label="Chessboard">${squares}</div>
    <div class="game-speech" aria-live="polite">${game.dialogue ? `<strong>${escapeHtml(game.bot.name)}:</strong> “${escapeHtml(game.dialogue)}” <span>${escapeHtml(game.dialogueEvent)}</span>` : `<span class="game-help">No comment this turn.</span>`}</div>
    <div class="game-actions"><button class="button button-outline" data-action="restart-game">Restart</button><button class="button button-quiet" data-action="close-modal">Leave game</button></div>`;
}

function renderGame() {
  if (activeGame) elements.modalContent.innerHTML = gameMarkup();
}

function openGame(botId) {
  const bot = state.bots.find(item => item.id === botId);
  if (!bot) return;
  activeGame = { bot, position: ChessGame.createGame(), selected: null, timer: null, dialogue: null, dialogueEvent: "", lastDialogue: null };
  openModal(gameMarkup());
}

function showGameDialogue(result, botMoved) {
  const event = result.checkmate ? (botMoved ? "botWins" : "botLoses")
    : result.stalemate ? "draw"
      : result.check ? (botMoved ? "botGivesCheck" : "botInCheck")
        : result.captured ? (botMoved ? "botCapture" : "playerCapture")
          : "random";
  const hasEventLines = event !== "random" && activeGame.bot.dialogue?.[event]?.length;
  const shouldSpeak = event !== "random" || Math.random() < 0.2;
  const line = shouldSpeak
    ? ChessGame.selectDialogueLine(activeGame.bot.dialogue || emptyDialogue(), event, activeGame.lastDialogue)
    : null;
  activeGame.dialogue = line;
  activeGame.dialogueEvent = line
    ? DIALOGUE_CATEGORIES.find(category => category.id === (hasEventLines ? event : "random"))?.label || "Random"
    : "";
  if (line) activeGame.lastDialogue = line;
}

function playBotMove(game) {
  if (activeGame !== game || game.position.turn !== "b" || ["checkmate", "stalemate"].includes(game.position.status)) return;
  game.timer = null;
  const move = ChessGame.chooseBotMove(game.position, game.bot.elo);
  if (!move) return;
  const result = ChessGame.makeMove(game.position, move.from, move.to);
  showGameDialogue(result, true);
  renderGame();
}

function handleGameSquare(square) {
  const game = activeGame;
  if (!game || game.position.turn !== "w" || ["checkmate", "stalemate"].includes(game.position.status)) return;
  const [row, col] = square.split("-").map(Number);
  const piece = game.position.board[row]?.[col];
  if (game.selected) {
    const move = ChessGame.getLegalMoves(game.position, "w").find(candidate =>
      candidate.from.r === game.selected.r && candidate.from.c === game.selected.c &&
      candidate.to.r === row && candidate.to.c === col
    );
    if (move) {
      const result = ChessGame.makeMove(game.position, move.from, move.to);
      game.selected = null;
      showGameDialogue(result, false);
      renderGame();
      if (!["checkmate", "stalemate"].includes(game.position.status)) {
        game.timer = window.setTimeout(() => playBotMove(game), 450);
      }
      return;
    }
  }
  game.selected = piece?.color === "w" ? { r: row, c: col } : null;
  renderGame();
}

function showPack(packId) {
  const pack = state.packs.find(item => item.id === packId);
  if (!pack) return;
  const bots = pack.botIds.map(id => state.bots.find(bot => bot.id === id)).filter(Boolean);
  openModal(`<div class="modal-kicker">A themed collection</div><h2 id="modal-title">${escapeHtml(pack.name)}</h2><p class="modal-intro">${escapeHtml(pack.theme)}</p><div class="eyebrow">${bots.length} ${bots.length === 1 ? "bot" : "bots"} in this pack</div><ul class="dialogue-list">${bots.map(bot => `<li><span class="avatar pack-list-avatar" style="background:${escapeHtml(bot.color || COLORS[0])}">${avatarContent(bot.avatar)}</span> <strong>${escapeHtml(bot.name)}</strong> <span style="color:var(--faint);font-family:var(--mono);font-size:10px"> · ${Number(bot.elo) || 800} ELO</span></li>`).join("") || "<li>This pack is waiting for its first bot.</li>"}</ul>${bots.map(bot => `<button class="button button-outline" data-action="view-bot" data-id="${escapeHtml(bot.id)}" style="margin:0 6px 8px 0">Meet ${escapeHtml(bot.name)} ↗</button>`).join("")}`);
}

function submitBot(form) {
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const avatar = String(data.get("avatar") || "").trim();
  const dialogue = emptyDialogue();
  for (const { id } of DIALOGUE_CATEGORIES) {
    dialogue[id] = String(data.get(`dialogue-${id}`) || "").split("\n").map(line => line.trim()).filter(Boolean);
  }
  const dialogueCount = allDialogueLines(dialogue).length;
  if (!name) return showFormError("Add a bot name.");
  if (!avatar) return showFormError("Enter an emoji or upload an image for the avatar.");
  if (dialogueCount > 12) return showFormError("Please keep your bot to 12 dialogue lines or fewer.");
  const elo = Number(data.get("elo"));
  if (!Number.isInteger(elo) || elo < 100 || elo > 3000) return showFormError("Elo must be a whole number between 100 and 3000.");
  const id = form.dataset.id;
  let restoreState;
  if (id) {
    const bot = state.bots.find(item => item.id === id && item.owner === state.userId);
    if (!bot) return showFormError("That bot could not be found.");
    const previous = { ...bot };
    Object.assign(bot, { name, elo, avatar, color: data.get("color"), dialogue });
    restoreState = () => Object.assign(bot, previous);
  } else {
    const createdBot = { id: safeId(), name, elo, avatar, color: data.get("color"), dialogue, packId: null, owner: state.userId };
    state.bots.push(createdBot);
    restoreState = () => { state.bots = state.bots.filter(item => item !== createdBot); };
  }
  if (!persist()) {
    restoreState();
    return;
  }
  closeModal();
  render();
  showToast(id ? "Bot updated. A fresh opening." : `${name} is ready to play.`);
}

function submitPack(form) {
  const data = new FormData(form);
  const name = String(data.get("name") || "").trim();
  const theme = String(data.get("theme") || "").trim();
  if (!name || !theme) return showFormError("Add a name and a theme for your pack.");
  const botIds = data.getAll("botIds").map(String).filter(id => state.bots.some(bot => bot.id === id && bot.owner === state.userId));
  const pack = { id: safeId(), name, theme, owner: state.userId, botIds };
  state.packs.push(pack);
  for (const id of botIds) {
    const bot = state.bots.find(item => item.id === id);
    if (bot) bot.packId = pack.id;
  }
  if (!persist()) {
    state.packs = state.packs.filter(item => item.id !== pack.id);
    for (const id of botIds) {
      const bot = state.bots.find(item => item.id === id);
      if (bot?.packId === pack.id) bot.packId = null;
    }
    return;
  }
  closeModal();
  state.view = "my-packs";
  render();
  showToast(`${name} is ready for its first match.`);
}

function requireSignIn() {
  if (state.userId) return true;
  openAuth("signup");
  return false;
}

function deleteBot(botId) {
  const bot = state.bots.find(item => item.id === botId && item.owner === state.userId);
  if (!bot || !window.confirm(`Delete ${bot.name}? This can't be undone.`)) return;
  state.bots = state.bots.filter(item => item.id !== botId);
  for (const pack of state.packs) pack.botIds = pack.botIds.filter(id => id !== botId);
  if (!persist()) return;
  render();
  showToast(`${bot.name} was removed from your board.`);
}

function deletePack(packId) {
  const pack = state.packs.find(item => item.id === packId && item.owner === state.userId);
  if (!pack || !window.confirm(`Delete the "${pack.name}" pack? Your bots will remain.`)) return;
  state.packs = state.packs.filter(item => item.id !== packId);
  for (const bot of state.bots) if (bot.packId === packId) bot.packId = null;
  if (!persist()) return;
  render();
  showToast("Pack deleted. Your bots are still on the board.");
}

function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  $("#toast-region").append(toast);
  window.setTimeout(() => toast.remove(), 3400);
}

document.addEventListener("click", event => {
  const target = event.target.closest("[data-action], [data-view], [data-filter], [data-color], [data-square]");
  if (!target) return;
  if (target.dataset.view) return setView(target.dataset.view);
  if (target.dataset.filter) {
    state.filter = target.dataset.filter;
    $$(".filter-chip").forEach(button => button.classList.toggle("selected", button === target));
    return render();
  }
  if (target.dataset.color) {
    const picker = target.closest(".form-field");
    $$("[data-color]", picker).forEach(button => button.classList.toggle("selected", button === target));
    $('input[name="color"]', picker).value = target.dataset.color;
    return;
  }
  if (target.dataset.square) return handleGameSquare(target.dataset.square);
  switch (target.dataset.action) {
    case "open-auth": openAuth(target.dataset.authMode || "signin"); break;
    case "close-modal": closeModal(); break;
    case "switch-auth": openAuth(target.dataset.mode); break;
    case "create-bot": openBotForm(); break;
    case "create-pack": openPackForm(); break;
    case "browse-packs": setView("my-packs"); break;
    case "sign-out":
      state.userId = null;
      persist();
      state.view = "discover";
      render();
      showToast("You're signed out. See you next game.");
      break;
    case "edit-bot": openBotForm(state.bots.find(bot => bot.id === target.dataset.id && bot.owner === state.userId)); break;
    case "delete-bot": deleteBot(target.dataset.id); break;
    case "view-bot": showBot(target.dataset.id); break;
    case "play-bot": openGame(target.dataset.id); break;
    case "restart-game":
      if (activeGame) {
        if (activeGame.timer) window.clearTimeout(activeGame.timer);
        activeGame.position = ChessGame.createGame();
        activeGame.selected = null;
        activeGame.timer = null;
        activeGame.dialogue = null;
        activeGame.dialogueEvent = "";
        activeGame.lastDialogue = null;
        renderGame();
      }
      break;
    case "add-to-pack": openAddToPack(target.dataset.id); break;
    case "add-bot-to-pack": {
      const bot = state.bots.find(item => item.id === target.dataset.botId && item.owner === state.userId);
      const pack = state.packs.find(item => item.id === target.dataset.packId && item.owner === state.userId);
      if (bot && pack && !pack.botIds.includes(bot.id)) {
        pack.botIds.push(bot.id);
        bot.packId = pack.id;
        if (persist()) { closeModal(); render(); showToast(`${bot.name} joined ${pack.name}.`); }
      } else if (bot && pack) showToast(`${bot.name} is already in that pack.`);
      break;
    }
    case "view-pack": showPack(target.dataset.id); break;
    case "delete-pack": deletePack(target.dataset.id); break;
  }
});

document.addEventListener("input", event => {
  if (event.target.id !== "avatar-emoji") return;
  const avatar = event.target.value.trim();
  $('input[name="avatar"]', event.target.form).value = avatar;
  $("#avatar-image", event.target.form).value = "";
  updateAvatarPreview(avatar);
});

document.addEventListener("change", event => {
  const input = event.target;
  if (input.id !== "avatar-image" || !input.files?.length) return;
  const file = input.files[0];
  if (!AVATAR_IMAGE_TYPES.includes(file.type)) {
    input.value = "";
    return showFormError("Choose a PNG, JPEG, GIF, or WebP image.");
  }
  if (file.size > MAX_AVATAR_IMAGE_SIZE) {
    input.value = "";
    return showFormError("Avatar images must be 1 MB or smaller.");
  }
  const reader = new FileReader();
  const submit = $("button[type=submit]", input.form);
  const emojiInput = $("#avatar-emoji", input.form);
  submit.disabled = true;
  input.disabled = true;
  emojiInput.disabled = true;
  reader.addEventListener("load", () => {
    if (!input.isConnected) return;
    submit.disabled = false;
    input.disabled = false;
    emojiInput.disabled = false;
    if (typeof reader.result !== "string") return showFormError("The selected image could not be read.");
    $('input[name="avatar"]', input.form).value = reader.result;
    $("#avatar-emoji", input.form).value = "";
    updateAvatarPreview(reader.result);
  });
  reader.addEventListener("error", () => {
    if (!input.isConnected) return;
    submit.disabled = false;
    input.disabled = false;
    emojiInput.disabled = false;
    showFormError("The selected image could not be read.");
  });
  reader.readAsDataURL(file);
});

document.addEventListener("submit", event => {
  if (event.target.id === "auth-form") { event.preventDefault(); submitAuth(event.target); }
  if (event.target.id === "bot-form") { event.preventDefault(); submitBot(event.target); }
  if (event.target.id === "pack-form") { event.preventDefault(); submitPack(event.target); }
});

elements.search.addEventListener("input", () => {
  state.search = elements.search.value;
  render();
  elements.search.focus();
});

elements.modalBackdrop.addEventListener("click", event => {
  if (event.target === elements.modalBackdrop) closeModal();
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !elements.modalBackdrop.classList.contains("hidden")) closeModal();
  if (event.key === "/" && !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) {
    event.preventDefault();
    elements.search.focus();
  }
});

function init() {
  const hasSavedData = readStorage();
  if (!hasSavedData) {
    state.bots = structuredClone(STARTER_BOTS).map(bot => ({ ...bot, dialogue: normalizeDialogue(bot.dialogue) }));
    state.packs = structuredClone(STARTER_PACKS);
  }
  render();
}

init();
