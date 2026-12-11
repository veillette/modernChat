import 'katex/dist/katex.min.css';
import './style.css';
import { ASSIGNMENTS, findProblem, type Assignment, type Problem } from '../../shared/assignment';
import {
  ChatError,
  checkCode,
  clearConversation,
  loadConversation,
  saveConversation,
  sendFeedback,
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
const stopBtn = $<HTMLButtonElement>('stop');
const announcer = $<HTMLDivElement>('announcer');
const dictation = setupDictation($<HTMLButtonElement>('mic'), input, (msg) => showError(msg));

let code = localStorage.getItem(CODE_KEY) ?? '';
const saved = findProblem(localStorage.getItem(PROBLEM_KEY) ?? '');
let assignment: Assignment = saved?.assignment ?? ASSIGNMENTS[0];
let current: Problem = saved?.problem ?? assignment.problems[0];
let messages: Message[] = [];
let busy = false;
let stopping: AbortController | null = null;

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
    // Screen readers often skip `title`: name the tab after the problem, not its number.
    b.setAttribute('aria-label', p.title);
    b.dataset.id = p.id;
    b.addEventListener('click', () => selectProblem(p));
    tabs.append(b);
  });
}

function selectProblem(p: Problem): void {
  if (busy) return;
  current = p;
  localStorage.setItem(PROBLEM_KEY, p.id);
  for (const b of tabs.querySelectorAll('button')) {
    const active = b.dataset.id === p.id;
    b.classList.toggle('active', active);
    if (active) b.setAttribute('aria-current', 'true');
    else b.removeAttribute('aria-current');
  }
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
  // Only signed replies can be rated: the Worker checks the signature.
  if (m.role === 'assistant' && m.sig) div.append(feedbackButtons(m));
  return div;
}

/** Thumbs up and down under a tutor reply. One rating per reply; the Worker keeps only the counts. */
function feedbackButtons(m: Message): HTMLDivElement {
  const row = document.createElement('div');
  row.className = 'feedback';
  row.setAttribute('role', 'group');
  row.setAttribute('aria-label', 'Rate this reply');
  const problemId = current.id;
  const buttons = (
    [
      ['up', '👍', 'Helpful'],
      ['down', '👎', 'Not helpful'],
    ] as const
  ).map(([rating, icon, label]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = icon;
    b.title = label;
    b.setAttribute('aria-label', label);
    b.addEventListener('click', async () => {
      if (m.rating) return;
      for (const x of buttons) x.disabled = true;
      try {
        await sendFeedback(code, problemId, m, rating);
        m.rating = rating;
        // The student may have switched problems or cleared the chat meanwhile:
        // save to the conversation this reply belongs to, and only if it is still there.
        if (messages.includes(m)) {
          saveConversation(problemId, messages);
        } else {
          const stored = loadConversation(problemId);
          const same = stored.find((x) => x.role === 'assistant' && x.sig === m.sig);
          if (same) {
            same.rating = rating;
            saveConversation(problemId, stored);
          }
        }
        show();
        announce('Thanks for the feedback.');
      } catch (err) {
        for (const x of buttons) x.disabled = false;
        if (err instanceof ChatError && err.status === 401) showGate('Your access code is no longer valid.');
        else showError(err instanceof Error ? err.message : 'Could not send the rating.');
      }
    });
    return b;
  });
  const show = () =>
    buttons.forEach((b, i) => {
      b.setAttribute('aria-pressed', String(m.rating === (i === 0 ? 'up' : 'down')));
      b.disabled = !!m.rating;
    });
  show();
  row.append(...buttons);
  return row;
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
  announce(text);
}

/** Read text to screen readers once. Math is read from KaTeX's MathML, not its visual HTML or TeX source. */
function announce(markdownOrText: string, isMarkdown = false): void {
  let text = markdownOrText;
  if (isMarkdown) {
    const tmp = document.createElement('div');
    tmp.innerHTML = renderMarkdown(markdownOrText);
    tmp.querySelectorAll('.katex-html, annotation').forEach((el) => el.remove());
    text = tmp.textContent ?? '';
  }
  // Clear first, so the same text twice in a row is still read.
  announcer.textContent = '';
  setTimeout(() => (announcer.textContent = text.replace(/\s+/g, ' ').trim()), 50);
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
  stopping = new AbortController();
  sendBtn.hidden = true;
  stopBtn.hidden = false;
  let frame = 0;
  try {
    const final = await streamReply(code, problemId, messages, (delta) => {
      reply.content += delta;
      if (!frame) {
        frame = requestAnimationFrame(() => {
          frame = 0;
          replyEl.innerHTML = renderMarkdown(reply.content);
          messagesEl.scrollTop = messagesEl.scrollHeight;
        });
      }
    }, stopping.signal);
    cancelAnimationFrame(frame);
    if (!final.content.trim()) throw new ChatError('The tutor returned an empty reply. Try again.', 0);
    Object.assign(reply, final);
    messages.push(reply);
    saveConversation(problemId, messages);
    renderMessages();
    announce(`Tutor: ${reply.content}`, true);
  } catch (err) {
    cancelAnimationFrame(frame);
    replyEl.remove();
    // Take the unanswered question back out, so the student can resend it.
    messages.pop();
    saveConversation(problemId, messages);
    renderMessages();
    input.value = text;
    if (stopping?.signal.aborted) {
      // Stopped by the student: their question is back in the box, to edit or resend.
      announce('Stopped. Your message is back in the box.');
    } else if (err instanceof ChatError && err.status === 401) {
      showGate('Your access code is no longer valid.');
    } else {
      showError(err instanceof Error ? err.message : 'Something went wrong.');
    }
  } finally {
    busy = false;
    stopping = null;
    stopBtn.hidden = true;
    sendBtn.hidden = false;
    input.focus();
  }
});

stopBtn.addEventListener('click', () => stopping?.abort());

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
