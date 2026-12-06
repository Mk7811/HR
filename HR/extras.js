// HR <-> employee replies and automatic salary certificates.
const tr = (en, ar) => (currentLanguage === 'ar' ? ar : en);
function el(tag, className, text) { const node = document.createElement(tag); if (className) node.className = className; if (text !== undefined) node.textContent = text; return node; }
const baseOpenDetails = openApprovalDetails;
openApprovalDetails = request => {
  baseOpenDetails(request);
  const box = document.querySelector('#approvalDetailsModal .modal');
  if (request.certificate) {
    const button = el('button', 'primary-button full', 'View salary certificate'); button.type = 'button';
    button.addEventListener('click', () => openCertificate(request.certificate));
    box.append(button);
  }
  const thread = el('div', 'reply-thread'); const list = el('div', 'reply-list');
  const add = reply => { const item = el('div', 'reply-item no-translate'); item.append(el('strong', '', reply.author), el('p', '', reply.message), el('small', '', formatRequestDateTime(reply.created_at))); list.append(item); };
  (request.replies || []).forEach(add);
  if (!request.replies?.length) list.append(emptyState('No messages yet.'));
  const form = el('form', 'reply-form'); const input = el('textarea'); input.rows = 3; input.maxLength = 2000; input.required = true; input.placeholder = tr('Write a reply…', 'اكتب ردك…');
  const send = el('button', 'primary-button', 'Send reply'); send.type = 'submit'; form.append(input, send);
  form.addEventListener('submit', async event => {
    event.preventDefault(); const message = input.value.trim(); if (!message) return; send.disabled = true;
    try {
      const { reply } = await apiRequest(`/api/requests/${request.id}/replies`, { method: 'POST', body: { message } });
      list.querySelector('.empty-state')?.remove(); (request.replies ||= []).push(reply); add(reply); input.value = ''; showToast('Reply sent.');
    } catch (error) { showToast(error.message); } finally { send.disabled = false; }
  });
  thread.append(el('h3', '', 'Messages'), list, form); box.append(thread);
};
// Employees open the same detailed view from "My requests".
openRequestDetails = async row => {
  const id = Number(row.querySelector('.request-name small')?.textContent.replace(/\D/g, ''));
  try { const { requests } = await apiRequest('/api/requests'); const request = requests.find(item => item.id === id); if (request) openApprovalDetails({ ...request, requester_name: request.requester_name || currentUser.name }); }
  catch (error) { showToast(error.message); }
};
function openCertificate(c) {
  document.getElementById('certificateOverlay')?.remove();
  const overlay = el('div', 'certificate-overlay'); overlay.id = 'certificateOverlay';
  const actions = el('div', 'certificate-actions no-print');
  const print = el('button', 'primary-button', tr('Print / Save PDF', 'طباعة / حفظ PDF')); const close = el('button', 'outline-button', tr('Close', 'إغلاق'));
  print.addEventListener('click', () => window.print()); close.addEventListener('click', () => overlay.remove()); actions.append(print, close);
  const sheet = el('div', 'certificate-sheet no-translate');
  const salary = Number(c.salary).toFixed(3);
  const section = (dir, title, body, footer) => { const part = el('section'); part.dir = dir; part.append(el('h2', '', title), el('p', '', body), el('small', '', footer)); return part; };
  sheet.append(el('div', 'certificate-brand', 'Daleel · دليل'), el('div', 'certificate-ref', `${c.reference} · ${c.issuedOn}`),
    section('rtl', 'شهادة راتب', `إلى من يهمه الأمر، نشهد بأن ${c.name} يعمل لدى شركة دليل، وأن راتبه الشهري المسجل ${salary} ريال عماني. أعطيت له هذه الشهادة بناءً على طلبه دون أدنى مسؤولية على الشركة تجاه الغير.`, `اعتمدها: ${c.approvedBy}`),
    section('ltr', 'Salary Certificate', `To whom it may concern: this is to certify that ${c.name} is employed by Daleel with a recorded monthly salary of OMR ${salary}. This certificate is issued at the employee's request without any liability to the company towards third parties.`, `Approved by: ${c.approvedBy}`),
    el('div', 'certificate-note', 'نموذج تجريبي لمشروع طلابي · Demo document from a student project'));
  overlay.append(actions, sheet); document.body.append(overlay);
}
// Language switch available everywhere (top bar and sign-in screen).
function switchLanguage() { const select = document.getElementById('languageSelect'); select.value = currentLanguage === 'ar' ? 'en' : 'ar'; select.dispatchEvent(new Event('change')); labelSwitches(); }
document.getElementById('languageSelect').addEventListener('change', () => { if (currentUser) { loadRequests(); loadApprovals(); } });
function labelSwitches() { document.querySelectorAll('.lang-switch').forEach(b => { b.textContent = currentLanguage === 'ar' ? 'English' : 'العربية'; }); }
for (const [selector, place] of [['.top-actions', 'prepend'], ['#loginForm', 'prepend']]) { const button = el('button', 'lang-switch no-translate'); button.type = 'button'; button.addEventListener('click', switchLanguage); document.querySelector(selector)[place](button); }
document.getElementById('languageSelect').addEventListener('change', labelSwitches); labelSwitches();
// Keep the greeting correct while the page stays open.
setInterval(() => applyLanguage(currentLanguage), 60000);
applyLanguage(currentLanguage);
// HR: a comment box on every pending request, and an answer box on employee questions.
function box(labelText, placeholder, className) { const label = el('label', 'hr-box', labelText); const input = el('textarea', className); input.rows = 2; input.maxLength = 2000; input.placeholder = placeholder; label.append(input); return { label, input }; }
const baseApprovalRow = approvalRow;
approvalRow = (request, options) => {
  const row = baseApprovalRow(request, options); const item = el('div', 'approval-item'); item.dataset.id = request.id; item.append(row);
  const isQuestion = /question/i.test(request.type);
  if (isQuestion && request.payload?.requestQuestion) item.append(note('Question', request.payload.requestQuestion));
  (request.replies || []).forEach(reply => item.append(note(reply.author, reply.message, true)));
  if (request.decision_note) item.append(note('HR comment', request.decision_note));
  if (isQuestion) {
    const answer = box('Answer to the employee', 'Write your answer…', 'answer-box'); const send = el('button', 'primary-button', 'Send answer'); send.type = 'button';
    send.addEventListener('click', async () => {
      const message = answer.input.value.trim(); if (!message) return showToast('Write an answer first.');
      send.disabled = true;
      try { await apiRequest(`/api/requests/${request.id}/replies`, { method: 'POST', body: { message } }); answer.input.value = ''; showToast('Answer sent to the employee.'); await loadApprovals(); }
      catch (error) { showToast(error.message); } finally { send.disabled = false; }
    });
    item.append(answer.label, send);
  }
  if (!options.showDecision) item.append(box('Comment to the employee', 'Write the reason or a comment (shown to the employee)…', 'decision-comment').label);
  return item;
};
// Text typed by people is shown as written; only the heading is translated.
function note(heading, text, isName) { const wrap = el('div', 'hr-note'); wrap.append(el('strong', '', isName ? (currentLanguage === 'ar' ? window.daleelArabic[heading] || heading : heading) : heading), el('p', 'no-translate', text)); return wrap; }
// Keep what HR is typing when the list reloads.
const baseLoadApprovals = loadApprovals;
loadApprovals = async () => {
  const drafts = [...document.querySelectorAll('.approval-item textarea')].filter(t => t.value).map(t => [t.closest('.approval-item').dataset.id, t.className, t.value]);
  await baseLoadApprovals();
  drafts.forEach(([id, name, value]) => { const input = document.querySelector(`.approval-item[data-id="${id}"] .${name}`); if (input) input.value = value; });
};
// Employee: comments and answers appear directly under each request.
const baseRenderRequests = renderRequests;
renderRequests = requests => {
  baseRenderRequests(requests);
  if (currentUser?.role !== 'employee') return;
  document.querySelectorAll('.request-table .table-row').forEach((row, index) => {
    const request = requests[index]; if (!request) return;
    if (request.decision_note) row.append(note('HR comment', request.decision_note));
    (request.replies || []).forEach(reply => row.append(note(reply.author === currentUser.name ? 'Your message' : 'HR answer', reply.message)));
  });
};
// Show new answers without signing in again.
document.querySelector('.nav-item[data-view="requests"]').addEventListener('click', () => loadRequests());
document.querySelector('.nav-item[data-view="approvals"]').addEventListener('click', () => loadApprovals());
// The browser's own "Choose file" control cannot be translated, so replace it.
const fileInput = document.getElementById('policyFile');
const choose = el('span', 'outline-button file-choose', 'Choose file'); const fileName = el('span', 'file-name', 'No file chosen');
fileInput.classList.add('visually-hidden'); fileInput.after(choose, fileName);
fileInput.addEventListener('change', () => { fileName.textContent = fileInput.files[0]?.name || 'No file chosen'; });
document.getElementById('policyEditorForm').addEventListener('reset', () => { fileName.textContent = 'No file chosen'; });
