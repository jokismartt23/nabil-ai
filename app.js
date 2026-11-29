const $ = (selector) => document.querySelector(selector);
const welcomeScreen = $('#welcomeScreen');
const messagesEl = $('#messages');
const form = $('#chatForm');
const input = $('#messageInput');
const sendButton = $('#sendButton');
const conversationList = $('#conversationList');
const connectionStatus = $('#connectionStatus');
const topbarTitle = $('#topbarTitle');
const sidebar = $('#sidebar');
const mobileOverlay = $('#mobileOverlay');

const STORAGE_KEY = 'nabil-ai-conversations-v1';
let conversations = loadConversations();
let activeConversationId = null;
let isSending = false;

function loadConversations() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveConversations() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations.slice(0, 40)));
  } catch (error) {
    console.warn('Riwayat NABIL tidak dapat disimpan di browser ini:', error);
  }
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function currentConversation() {
  return conversations.find((item) => item.id === activeConversationId);
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function formatMessage(raw) {
  const safe = escapeHtml(raw).replace(/\r\n/g, '\n');
  const blocks = [];
  let text = safe.replace(/```([\w-]*)\n?([\s\S]*?)```/g, (_match, lang, code) => {
    const token = `%%CODEBLOCK${blocks.length}%%`;
    blocks.push(`<pre><code>${code.trim()}</code></pre>`);
    return token;
  });
  text = text.replace(/`([^`]+)`/g, '<code>$1</code>');
  text = text.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');
  const paragraphs = text.split(/\n{2,}/).map((part) => {
    const restored = part.replace(/%%CODEBLOCK(\d+)%%/g, (_m, index) => blocks[Number(index)]);
    if (restored.startsWith('<pre>')) return restored;
    const lines = restored.split('\n');
    const isList = lines.every((line) => /^\s*(?:[-*]|\d+\.)\s+/.test(line) || !line.trim());
    if (isList) {
      const items = lines.filter((line) => line.trim()).map((line) => `<li>${line.replace(/^\s*(?:[-*]|\d+\.)\s+/, '')}</li>`).join('');
      return `<ul>${items}</ul>`;
    }
    return `<p>${restored.replace(/\n/g, '<br>')}</p>`;
  });
  return paragraphs.join('');
}

function renderMessage(message, index) {
  const isUser = message.role === 'user';
  const row = document.createElement('article');
  row.className = `message-row ${isUser ? 'user' : 'assistant'}`;
  const label = isUser ? 'YOU' : 'NABIL';
  const avatar = isUser ? '' : '<div class="message-avatar" aria-hidden="true">N</div>';
  row.innerHTML = `${avatar}<div class="message-content"><div class="message-label">${label}</div><div class="message-bubble">${formatMessage(message.content)}</div>${!isUser ? '<div class="message-actions"><button class="message-action copy-answer" type="button">Copy response</button></div>' : ''}</div>`;
  const copyButton = row.querySelector('.copy-answer');
  if (copyButton) {
    copyButton.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(message.content);
        copyButton.textContent = 'Copied!';
        setTimeout(() => { copyButton.textContent = 'Copy response'; }, 1300);
      } catch {
        copyButton.textContent = 'Copy unavailable';
      }
    });
  }
  return row;
}

function renderConversation() {
  const conversation = currentConversation();
  messagesEl.innerHTML = '';
  if (!conversation || conversation.messages.length === 0) {
    showWelcome();
    return;
  }
  welcomeScreen.hidden = true;
  messagesEl.classList.add('visible');
  conversation.messages.forEach((message, index) => messagesEl.appendChild(renderMessage(message, index)));
  topbarTitle.textContent = conversation.title || 'Conversation';
  scrollToBottom();
}

function showWelcome() {
  welcomeScreen.hidden = false;
  messagesEl.classList.remove('visible');
  messagesEl.innerHTML = '';
  topbarTitle.textContent = 'New conversation';
}

function renderHistory() {
  conversationList.innerHTML = '';
  if (!conversations.length) {
    conversationList.innerHTML = '<div class="empty-history">Percakapan baru Anda akan muncul di sini.</div>';
    return;
  }
  conversations.slice().sort((a, b) => b.updatedAt - a.updatedAt).forEach((conversation) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `history-item ${conversation.id === activeConversationId ? 'active' : ''}`;
    button.innerHTML = `<span class="history-icon">✧</span><span class="history-title"></span>`;
    button.querySelector('.history-title').textContent = conversation.title || 'New conversation';
    button.addEventListener('click', () => {
      activeConversationId = conversation.id;
      renderHistory();
      renderConversation();
      closeMobileSidebar();
    });
    conversationList.appendChild(button);
  });
}

function createConversation() {
  const conversation = { id: makeId(), title: 'New conversation', messages: [], updatedAt: Date.now() };
  conversations.unshift(conversation);
  activeConversationId = conversation.id;
  saveConversations();
  renderHistory();
  showWelcome();
  input.focus();
  closeMobileSidebar();
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    const stage = $('#chatStage');
    stage.scrollTop = stage.scrollHeight;
  });
}

function addTypingIndicator() {
  const row = document.createElement('article');
  row.className = 'message-row assistant';
  row.id = 'typingIndicator';
  row.innerHTML = '<div class="message-avatar">N</div><div class="message-content"><div class="message-label">NABIL IS THINKING</div><div class="message-bubble"><div class="typing-dots"><span></span><span></span><span></span></div></div></div>';
  messagesEl.appendChild(row);
  scrollToBottom();
}

function setSending(value) {
  isSending = value;
  sendButton.disabled = value;
  sendButton.querySelector('span:first-child').textContent = value ? 'Thinking' : 'Send';
}

async function sendMessage(text) {
  const content = text.trim();
  if (!content || isSending) return;
  if (!activeConversationId || !currentConversation()) {
    const conversation = { id: makeId(), title: 'New conversation', messages: [], updatedAt: Date.now() };
    conversations.unshift(conversation);
    activeConversationId = conversation.id;
  }
  const conversation = currentConversation();
  conversation.messages.push({ role: 'user', content });
  if (conversation.messages.length === 1) {
    conversation.title = content.length > 34 ? `${content.slice(0, 34)}…` : content;
  }
  conversation.updatedAt = Date.now();
  saveConversations();
  renderHistory();
  welcomeScreen.hidden = true;
  messagesEl.classList.add('visible');
  messagesEl.appendChild(renderMessage(conversation.messages.at(-1), conversation.messages.length - 1));
  input.value = '';
  resizeInput();
  setSending(true);
  addTypingIndicator();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: conversation.messages.slice(-12).map(({ role, content: messageContent }) => ({ role, content: messageContent.slice(0, 6000) })) })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || 'Terjadi kesalahan saat menghubungi NABIL.');
    const answer = data.answer || 'Maaf, NABIL belum dapat memberikan jawaban.';
    conversation.messages.push({ role: 'assistant', content: answer });
    conversation.updatedAt = Date.now();
    saveConversations();
    $('#typingIndicator')?.remove();
    messagesEl.appendChild(renderMessage(conversation.messages.at(-1), conversation.messages.length - 1));
    topbarTitle.textContent = conversation.title;
    renderHistory();
  } catch (error) {
    $('#typingIndicator')?.remove();
    const errorText = error.message || 'NABIL sedang tidak dapat dihubungi.';
    messagesEl.appendChild(renderMessage({ role: 'assistant', content: `**NABIL belum siap menjawab.**\n\n${errorText}` }, 0));
  } finally {
    setSending(false);
    input.focus();
    scrollToBottom();
  }
}

function resizeInput() {
  input.style.height = 'auto';
  input.style.height = `${Math.min(input.scrollHeight, 145)}px`;
}

async function checkHealth() {
  try {
    const response = await fetch('/api/health');
    const data = await response.json();
    if (data.configured) {
      connectionStatus.innerHTML = '<span class="status-dot"></span><span>AI connected</span>';
      connectionStatus.classList.remove('offline');
    } else {
      connectionStatus.innerHTML = '<span class="status-dot"></span><span>API key needed</span>';
      connectionStatus.classList.add('offline');
    }
  } catch {
    connectionStatus.innerHTML = '<span class="status-dot"></span><span>Server offline</span>';
    connectionStatus.classList.add('offline');
  }
}

function openMobileSidebar() {
  sidebar.classList.add('open');
  mobileOverlay.classList.add('show');
}
function closeMobileSidebar() {
  sidebar.classList.remove('open');
  mobileOverlay.classList.remove('show');
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  sendMessage(input.value);
});
input.addEventListener('input', resizeInput);
input.addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});
$('#newChatButton').addEventListener('click', createConversation);
$('#openSidebar').addEventListener('click', openMobileSidebar);
$('#closeSidebar').addEventListener('click', closeMobileSidebar);
mobileOverlay.addEventListener('click', closeMobileSidebar);
$('#themeToggle').addEventListener('click', () => {
  document.body.classList.toggle('dark');
  const isDark = document.body.classList.contains('dark');
  $('#themeToggle').textContent = isDark ? '☀' : '☾';
  localStorage.setItem('nabil-ai-theme', isDark ? 'dark' : 'light');
});
document.querySelectorAll('.suggestion-card').forEach((button) => {
  button.addEventListener('click', () => sendMessage(button.dataset.prompt || ''));
});

if (localStorage.getItem('nabil-ai-theme') === 'dark') {
  document.body.classList.add('dark');
  $('#themeToggle').textContent = '☀';
}
renderHistory();
if (conversations.length) {
  activeConversationId = conversations.slice().sort((a, b) => b.updatedAt - a.updatedAt)[0].id;
  renderHistory();
  renderConversation();
} else {
  showWelcome();
}
checkHealth();
