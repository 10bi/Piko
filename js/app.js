const state = {
  sessionId: localStorage.getItem("piko_session_id"),
  displayName: localStorage.getItem("piko_display_name") || "",
  activeConversation: { type: "group", sessionId: null, name: "Network room" },
  people: [],
  lastGroupMessageId: "0",
  lastDirectMessageId: "0",
  polling: false,
  sendingMessage: false,
  pollingTimer: null,
  pollingInterval: 2000
};

const elements = {
  welcomePanel: document.querySelector("#welcomePanel"),
  joinForm: document.querySelector("#joinForm"),
  displayName: document.querySelector("#displayName"),
  joinError: document.querySelector("#joinError"),
  chatLayout: document.querySelector("#chatLayout"),
  connectionStatus: document.querySelector("#connectionStatus"),
  statusDot: document.querySelector(".status-dot"),
  peopleList: document.querySelector("#peopleList"),
  peopleCount: document.querySelector("#peopleCount"),
  conversationTitle: document.querySelector("#conversationTitle"),
  conversationSubtitle: document.querySelector("#conversationSubtitle"),
  conversationAvatar: document.querySelector("#conversationAvatar"),
  conversationType: document.querySelector("#conversationType"),
  messages: document.querySelector("#messages"),
  messageForm: document.querySelector("#messageForm"),
  messageInput: document.querySelector("#messageInput"),
  messageError: document.querySelector("#messageError")
};

function setConnectionStatus(online) {
  elements.connectionStatus.textContent = online ? "Connected" : "Reconnecting";
  elements.statusDot.classList.toggle("online", online);
}

async function apiRequest(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.sessionId) headers["X-Piko-Session"] = state.sessionId;

  const response = await fetch(path, { ...options, headers, cache: "no-store" });
  const newSessionId = response.headers.get("X-Piko-Session");
  if (newSessionId) {
    state.sessionId = newSessionId;
    localStorage.setItem("piko_session_id", newSessionId);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || "The request could not be completed.");
  return payload;
}

function updateConversationHeader() {
  const conversation = state.activeConversation;
  const isGroup = conversation.type === "group";
  elements.conversationTitle.textContent = isGroup ? "Network room" : conversation.name;
  elements.conversationSubtitle.textContent = isGroup ? "A shared conversation" : "Private conversation";
  elements.conversationAvatar.textContent = isGroup ? "#" : conversation.name.slice(0, 1).toUpperCase();
  elements.conversationType.textContent = isGroup ? "GROUP" : "DIRECT";

  document.querySelectorAll(".person-button").forEach((button) => {
    button.classList.toggle("active", button.dataset.sessionId === conversation.sessionId);
  });
}

function switchConversation(conversation) {
  state.activeConversation = conversation;
  state.lastDirectMessageId = "0";
  elements.messages.replaceChildren();
  updateConversationHeader();
  loadMessages(true).catch(showMessageError);
}

function renderPeople() {
  elements.peopleList.replaceChildren();
  elements.peopleCount.textContent = String(state.people.length);

  const groupButton = document.createElement("button");
  groupButton.type = "button";
  groupButton.className = "person-button";
  groupButton.innerHTML = '<span class="person-avatar">#</span><span class="person-info"><span class="person-name">Network room</span><span class="person-state">Everyone on this network</span></span>';
  groupButton.addEventListener("click", () => switchConversation({
    type: "group",
    sessionId: null,
    name: "Network room"
  }));
  elements.peopleList.append(groupButton);

  for (const person of state.people) {
    if (person.sessionId === state.sessionId) continue;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "person-button";
    button.dataset.sessionId = person.sessionId;

    const avatar = document.createElement("span");
    avatar.className = "person-avatar";
    avatar.textContent = person.displayName.slice(0, 1).toUpperCase();

    const info = document.createElement("span");
    info.className = "person-info";
    const name = document.createElement("span");
    name.className = "person-name";
    name.textContent = person.displayName;
    const status = document.createElement("span");
    status.className = "person-state";
    status.textContent = "Online";
    const onlineDot = document.createElement("span");
    onlineDot.className = "person-online";

    info.append(name, status);
    button.append(avatar, info, onlineDot);
    button.addEventListener("click", () => switchConversation({
      type: "direct",
      sessionId: person.sessionId,
      name: person.displayName
    }));
    elements.peopleList.append(button);
  }

  updateConversationHeader();
}

function showChat() {
  elements.welcomePanel.classList.add("hidden");
  elements.chatLayout.classList.remove("hidden");
  elements.displayName.value = state.displayName;
  renderPeople();
}

function showEmptyState() {
  const empty = document.createElement("div");
  empty.className = "empty-state";
  const icon = document.createElement("span");
  icon.className = "empty-icon";
  icon.textContent = "✳";
  const heading = document.createElement("h3");
  heading.textContent = "Make the first move";
  const description = document.createElement("p");
  description.textContent = "Your conversation starts here.";
  empty.append(icon, heading, description);
  elements.messages.append(empty);
}

function formatTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function renderMessage(message) {
  const empty = elements.messages.querySelector(".empty-state");
  if (empty) empty.remove();

  const mine = message.senderSessionId === state.sessionId;
  const sender = state.people.find((person) => person.sessionId === message.senderSessionId);
  const row = document.createElement("article");
  row.className = "message-row" + (mine ? " mine" : "");

  const meta = document.createElement("span");
  meta.className = "message-meta";
  meta.textContent = (mine ? "You" : (sender ? sender.displayName : "Piko user"))
    + " · " + formatTime(message.createdAt);

  const bubble = document.createElement("div");
  bubble.className = "message-bubble";
  bubble.textContent = message.body;

  row.append(meta, bubble);
  elements.messages.append(row);
  elements.messages.scrollTop = elements.messages.scrollHeight;
}

function showMessageError(error) {
  elements.messageError.textContent = error.message;
}

async function loadPeople() {
  const payload = await apiRequest("/api/users");
  state.people = payload.users || [];
  renderPeople();
}

async function loadMessages(initial = false) {
  const conversation = { ...state.activeConversation };
  const isGroup = conversation.type === "group";
  const query = new URLSearchParams({
    after: isGroup ? state.lastGroupMessageId : state.lastDirectMessageId
  });
  if (!isGroup) query.set("with", conversation.sessionId);

  const payload = await apiRequest("/api/messages?" + query.toString());

  const isStillActive = state.activeConversation.type === conversation.type
    && state.activeConversation.sessionId === conversation.sessionId;

  if (!isStillActive) return;

  for (const message of payload.messages || []) {
    renderMessage(message);
    if (isGroup) state.lastGroupMessageId = message.id;
    else state.lastDirectMessageId = message.id;
  }

  if (initial && elements.messages.children.length === 0) showEmptyState();
}

async function poll() {
  if (state.polling || !state.sessionId) return;
  state.polling = true;

  try {
    try {
      await apiRequest("/api/heartbeat", { method: "POST" });
      setConnectionStatus(true);
    } catch (error) {
      setConnectionStatus(false);
      console.error("Piko heartbeat failed:", error);
    }

    try {
      await loadPeople();
    } catch (error) {
      console.error("Piko participant refresh failed:", error);
    }

    try {
      await loadMessages();
    } catch (error) {
      setConnectionStatus(false);
      console.error("Piko message refresh failed:", error);
    }
  } finally {
    state.polling = false;
  }
}

function startPolling() {
  if (state.pollingTimer) window.clearInterval(state.pollingTimer);
  poll();
  state.pollingTimer = window.setInterval(poll, state.pollingInterval);
}

document.addEventListener("visibilitychange", () => {
  if (!document.hidden && state.sessionId) poll();
});

window.addEventListener("focus", () => {
  if (state.sessionId) poll();
});

async function joinPiko(event) {
  event.preventDefault();
  elements.joinError.textContent = "";

  const displayName = elements.displayName.value.trim();
  try {
    const payload = await apiRequest("/api/register", {
      method: "POST",
      body: JSON.stringify({ displayName })
    });
    state.sessionId = payload.sessionId;
    state.displayName = payload.displayName;
    localStorage.setItem("piko_session_id", payload.sessionId);
    localStorage.setItem("piko_display_name", payload.displayName);
    showChat();
    startPolling();
  } catch (error) {
    elements.joinError.textContent = error.message;
  }
}

async function sendMessage(event) {
  event.preventDefault();

  if (state.sendingMessage) return;

  elements.messageError.textContent = "";
  const message = elements.messageInput.value.trim();
  if (!message) return;

  const recipientSessionId = state.activeConversation.type === "direct"
    ? state.activeConversation.sessionId
    : null;
  const sendButton = elements.messageForm.querySelector('button[type="submit"]');

  state.sendingMessage = true;
  sendButton.disabled = true;

  try {
    await apiRequest("/api/send-message", {
      method: "POST",
      body: JSON.stringify({ message, recipientSessionId })
    });
    elements.messageInput.value = "";
    await loadMessages();
  } catch (error) {
    showMessageError(error);
  } finally {
    state.sendingMessage = false;
    sendButton.disabled = false;
  }
}

elements.joinForm.addEventListener("submit", joinPiko);
elements.messageForm.addEventListener("submit", sendMessage);

if (state.sessionId && state.displayName) {
  elements.displayName.value = state.displayName;
  showChat();
  startPolling();
}
