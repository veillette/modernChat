import 'katex/dist/katex.min.css';
import './style.css';
import { ASSIGNMENTS, findProblem, type Assignment, type Problem } from '../../shared/assignment';
import {
  ChatError,
  checkCode,
  clearConversation,
  loadConversation,
  saveConversation,
  streamReply,
  type Message,
} from './chat';
import { setupDictation } from './dictation';
import { renderMarkdown } from './render';

const CODE_KEY = 'modernChat:accessCode';
const PROBLEM_KEY = 'modernChat:problem';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const gate = $<HTMLDivElement>('gate');
const gateForm = $<HTMLFormElement>('gate-form');
const gateCode = $<HTMLInputElement>('gate-code');
const gateError = $<HTMLParagraphElement>('gate-error');
const app = $<HTMLDivElement>('app');
const tabs = $<HTMLElement>('problem-tabs');
const problemEl = $<HTMLElement>('problem');
const messagesEl = $<HTMLDivElement>('messages');
const composer = $<HTMLFormElement>('composer');
const input = $<HTMLTextAreaElement>('input');
const sendBtn = $<HTMLButtonElement>('send');
const dictation = setupDictation($<HTMLButtonElement>('mic'), input, (msg) => showError(msg));

let code = localStorage.getItem(CODE_KEY) ?? '';
const saved = findProblem(localStorage.getItem(PROBLEM_KEY) ?? '');
let assignment: Assignment = saved?.assignment ?? ASSIGNMENTS[0];
let current: Problem = saved?.problem ?? assignment.problems[0];
let messages: Message[] = [];
let busy = false;

// ---------- access gate ----------

function showGate(error?: string): void {
  app.hidden = true;
  gate.hidden = false;
  gateError.hidden = !error;
  gateError.textContent = error ?? '';
  gateCode.focus();
}

function showApp(): void {
  gate.hidden = true;
  app.hidden = false;
  selectAssignment(assignment);
  selectProblem(current);
}

gateForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const candidate = gateCode.value.trim();
  try {
    if (await checkCode(candidate)) {
      code = candidate;
      localStorage.setItem(CODE_KEY, code);
      showApp();
    } else {
      showGate('That code was not accepted.');
    }
  } catch {
    showGate('Could not reach the tutor server.');
  }
});

$('sign-out').addEventListener('click', () => {
  localStorage.removeItem(CODE_KEY);
  code = '';
  gateCode.value = '';
  showGate();
});

// ---------- assignment ----------

const assignmentSelect = $<HTMLSelectElement>('assignment-select');
for (const a of ASSIGNMENTS) assignmentSelect.add(new Option(a.title, a.id));

assignmentSelect.addEventListener('change', () => {
  const next = ASSIGNMENTS.find((a) => a.id === assignmentSelect.value);
  if (!next || busy) {
    assignmentSelect.value = assignment.id;
    return;
  }
  selectAssignment(next);
  selectProblem(next.problems[0]);
});

/** Show an assignment's problem tabs and constants. */
function selectAssignment(a: Assignment): void {
  assignment = a;
  assignmentSelect.value = a.id;
  document.title = `${a.title} · Tutor`;
  $('constants').innerHTML = renderMarkdown(a.constants);
  tabs.replaceChildren();
  a.problems.forEach((p, i) => {
    const b = document.createElement('button');
    b.textContent = String(i + 1);
    b.title = p.title;
    b.dataset.id = p.id;
    b.addEventListener('click', () => selectProblem(p));
    tabs.append(b);
  });
}

function selectProblem(p: Problem): void {
  if (busy) return;
  current = p;
  localStorage.setItem(PROBLEM_KEY, p.id);
  for (const b of tabs.querySelectorAll('button')) b.classList.toggle('active', b.dataset.id === p.id);
  problemEl.innerHTML = `<h2>${p.title}</h2><p class="topic">${p.topic}</p>${renderMarkdown(p.statement)}`;
  $('chat-title').textContent = `Tutor: ${p.title.split(' — ')[0]}`;
  messages = loadConversation(p.id);
  renderMessages();
}

// ---------- chat ----------

function bubble(m: Message): HTMLDivElement {
  const div = document.createElement('div');
  div.className = `msg ${m.role}`;
  div.innerHTML = renderMarkdown(m.content);
  return div;
}

function renderMessages(): void {
  messagesEl.replaceChildren();
  if (messages.length === 0) {
    const hello = document.createElement('div');
    hello.className = 'msg assistant intro';
    hello.innerHTML = renderMarkdown(
      `Hi! I'm here to help you work through **${current.title.split(' — ')[0]}**. I won't hand you the answers, but I'll guide you there. What have you tried so far, or where are you stuck?`,
    );
    messagesEl.append(hello);
  }
  for (const m of messages) messagesEl.append(bubble(m));
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

function showError(text: string): void {
  const div = document.createElement('div');
  div.className = 'msg error';
  div.textContent = text;
  messagesEl.append(div);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

composer.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text || busy) return;
  dictation.cancel();

  const problemId = current.id;
  messages.push({ role: 'user', content: text });
  saveConversation(problemId, messages);
  input.value = '';
  renderMessages();

  const reply: Message = { role: 'assistant', content: '' };
  const replyEl = bubble(reply);
  replyEl.classList.add('streaming');
  messagesEl.append(replyEl);

  busy = true;
  sendBtn.disabled = true;
  let frame = 0;
  try {
    await streamReply(code, problemId, messages, (delta) => {
      reply.content += delta;
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          replyEl.innerHTML = renderMarkdown(reply.content);
          messagesEl.scrollTop = messagesEl.scrollHeight;
        });
      }
    });
    if (!reply.content.trim()) throw new ChatError('The tutor returned an empty reply. Try again.', 0);
    messages.push(reply);
    saveConversation(problemId, messages);
    renderMessages();
  } catch (err) {
    cancelAnimationFrame(frame);
    replyEl.remove();
    // Take the unanswered question back out, so the student can resend it.
    messages.pop();
    saveConversation(problemId, messages);
    renderMessages();
    input.value = text;
    if (err instanceof ChatError && err.status === 401) {
      showGate('Your access code is no longer valid.');
    } else {
      showError(err instanceof Error ? err.message : 'Something went wrong.');
    }
  } finally {
    busy = false;
    sendBtn.disabled = false;
    input.focus();
  }
});

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    composer.requestSubmit();
  }
});

$('reset-chat').addEventListener('click', () => {
  if (busy || !confirm('Clear this conversation?')) return;
  clearConversation(current.id);
  messages = [];
  renderMessages();
});

// ---------- start ----------

if (code) showApp();
else showGate();
