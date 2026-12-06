const views = ['overview','requests','policies','calculators','approvals','settings'];
const pageNames = {overview:'Overview',requests:'My requests',policies:'Policy library',calculators:'Calculators',approvals:'Approvals',settings:'Settings'};
const languageLabels={en:{nav:{overview:'Overview',requests:'My requests',policies:'Policy library',calculators:'Calculators',approvals:'Approvals',settings:'Settings'},workspace:'Workspace',management:'Management',settings:'Settings',preferences:'PREFERENCES',settingsHelp:'Manage your Daleel workspace preferences.',language:'Language',english:'English',arabic:'العربية',policyNotifications:'Policy update notifications',policyNotificationsHelp:'Get notified when an approved policy changes.',payslip:'Monthly payslip reminder',payslipHelp:'Receive a reminder before payday.',greeting:'Good morning',noticeTitle:'Your HR Agent is ready to help',noticeText:'Ask questions about your policies, calculate overtime or leave balances, and start a request.',askAgent:'Ask the Agent',newRequest:'New request'},ar:{nav:{overview:'الرئيسية',requests:'طلباتي',policies:'مكتبة السياسات',calculators:'الحاسبات',approvals:'الموافقات',settings:'الإعدادات'},workspace:'مساحة العمل',management:'الإدارة',settings:'الإعدادات',preferences:'التفضيلات',settingsHelp:'إدارة تفضيلات مساحة عمل دليل.',language:'اللغة',english:'الإنجليزية',arabic:'العربية',policyNotifications:'إشعارات تحديث السياسات',policyNotificationsHelp:'تلقي إشعار عند تغيير سياسة معتمدة.',payslip:'تذكير بكشف الراتب الشهري',payslipHelp:'تلقي تذكير قبل موعد صرف الراتب.',greeting:'صباح الخير',noticeTitle:'مساعد الموارد البشرية جاهز لمساعدتك',noticeText:'اطرح أسئلة عن السياسات أو احسب العمل الإضافي ورصيد الإجازات أو ابدأ طلباً جديداً.',askAgent:'اسأل المساعد',newRequest:'طلب جديد'}};
const viewTranslations={en:{requests:['EMPLOYEE SERVICES','My requests','Track every request from submission to resolution.'],policies:['APPROVED DOCUMENTS','Policy library','Clear answers grounded in your approved HR policies.'],calculators:['SELF-SERVICE TOOLS','Calculators','Use policy-led calculations for common HR questions.'],approvals:['MANAGEMENT WORKSPACE','Approvals','Review requests that need authorized management action.']},ar:{requests:['خدمات الموظفين','طلباتي','تابع كل طلب من الإرسال حتى إتمام المعالجة.'],policies:['الوثائق المعتمدة','مكتبة السياسات','إجابات واضحة مستندة إلى سياسات الموارد البشرية المعتمدة.'],calculators:['أدوات الخدمة الذاتية','الحاسبات','استخدم الحاسبات المعتمدة لأسئلة الموارد البشرية الشائعة.'],approvals:['مساحة الإدارة','الموافقات','راجع الطلبات التي تحتاج إلى إجراء إداري معتمد.']}};
let currentLanguage=localStorage.getItem('peopleflow_language')||'en';
function setButtonText(element,text){if(!element)return;const icon=element.querySelector('span');element.querySelectorAll('em').forEach(badge=>badge.remove());Array.from(element.childNodes).filter(node=>node.nodeType===3).forEach(node=>node.remove());if(icon)element.append(document.createTextNode(` ${text}`));else element.textContent=text;}
function applyLanguage(language){currentLanguage=language==='ar'?'ar':'en';const t=languageLabels[currentLanguage];localStorage.setItem('peopleflow_language',currentLanguage);document.documentElement.lang=currentLanguage;document.documentElement.dir=currentLanguage==='ar'?'rtl':'ltr';document.querySelectorAll('.nav-item[data-view]').forEach(item=>{const label=t.nav[item.dataset.view];const badge=item.querySelector('em');setButtonText(item,label);if(badge)item.append(badge)});const management=document.getElementById('managementNavLabel');if(management)management.textContent=t.management;const workspaceSmall=document.querySelector('.workspace-switcher small');if(workspaceSmall)workspaceSmall.textContent=t.workspace;const settingsView=document.getElementById('settingsView');if(settingsView){settingsView.querySelector('.eyebrow').textContent=t.preferences;settingsView.querySelector('h1').textContent=t.settings;settingsView.querySelector('.page-heading p').textContent=t.settingsHelp;const rows=settingsView.querySelectorAll('.setting-row');rows[0].querySelector('strong').textContent=t.policyNotifications;rows[0].querySelector('span').textContent=t.policyNotificationsHelp;rows[1].querySelector('strong').textContent=t.payslip;rows[1].querySelector('span').textContent=t.payslipHelp;rows[2].querySelector('strong').textContent=t.language;document.getElementById('languageDescription').textContent=currentLanguage==='ar'?t.arabic:t.english;}const select=document.getElementById('languageSelect');if(select)select.value=currentLanguage;setButtonText(document.getElementById('newRequestBtn'),t.newRequest);setButtonText(document.getElementById('newRequestBtn2'),t.newRequest);const notice=document.querySelector('.notice');if(notice){notice.querySelector('strong').textContent=t.noticeTitle;notice.querySelector('p').textContent=t.noticeText;setButtonText(document.getElementById('askAgentBtn'),t.askAgent);}document.getElementById('pageName').textContent=t.nav[document.querySelector('.nav-item.active')?.dataset.view||'overview'];const greeting=document.querySelector('#overviewView h1');if(greeting){const star=greeting.querySelector('span');const separator=currentLanguage==='ar'?'، ':', ';const hour=new Date().getHours();const hello=hour>=5&&hour<12?t.greeting:(currentLanguage==='ar'?'مساء الخير':'Good evening');const who=currentUser?(currentLanguage==='ar'?window.daleelArabic[currentUser.name]||currentUser.name:currentUser.name):'';greeting.textContent=who?`${hello}${separator}${who} `:`${hello} `;if(star)greeting.append(star);}const today=document.querySelector('#overviewView .eyebrow');if(today)today.textContent=new Date().toLocaleDateString(currentLanguage==='ar'?'ar-OM':'en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).toUpperCase();}
function applyViewLanguage(){const translations=viewTranslations[currentLanguage];Object.entries(translations).forEach(([view,values])=>{const section=document.getElementById(`${view}View`);if(!section)return;const heading=section.querySelector('.page-heading');if(!heading)return;const eyebrow=heading.querySelector('.eyebrow');const title=heading.querySelector('h1');const description=heading.querySelector('p');if(eyebrow)eyebrow.textContent=values[0];if(title)title.textContent=values[1];if(description)description.textContent=values[2];});}
function showView(view){views.forEach(v=>document.getElementById(v+'View')?.classList.toggle('active-view',v===view));document.querySelectorAll('.nav-item').forEach(n=>n.classList.toggle('active',n.dataset.view===view));document.getElementById('pageName').textContent=languageLabels[currentLanguage].nav[view]||pageNames[view];document.getElementById('sidebar').classList.remove('open');window.scrollTo({top:0,behavior:'smooth'});}
document.querySelectorAll('[data-view]').forEach(el=>el.addEventListener('click',()=>showView(el.dataset.view)));
const modal=document.getElementById('requestModal');
function openModal(){resetRequestWizard();modal.classList.add('open')}
function closeModal(){modal.classList.remove('open')}
document.getElementById('newRequestBtn').addEventListener('click',openModal);document.getElementById('newRequestBtn2').addEventListener('click',openModal);document.querySelector('.modal-close').addEventListener('click',closeModal);modal.addEventListener('click',e=>{if(e.target===modal)closeModal()});
function showToast(text,title='Request started'){const toast=document.getElementById('toast');toast.querySelector('strong').textContent=title;document.getElementById('toastText').textContent=text;toast.classList.add('show');setTimeout(()=>toast.classList.remove('show'),3500)}
document.querySelector('.close-notice').addEventListener('click',e=>e.currentTarget.parentElement.remove());
function calculateOvertime(){const salary=Number(document.getElementById('salaryInput').value)||0;const hours=Number(document.getElementById('hoursInput').value)||0;const multiplier=Number(document.getElementById('categoryInput').value)||1.25;const hourly=salary/208;document.getElementById('overtimeResult').textContent='OMR '+(hourly*hours*multiplier).toFixed(2)}
function calculateLeave(){const opening=Number(document.getElementById('openingInput').value)||0;const accrued=Number(document.getElementById('accruedInput').value)||0;const taken=Number(document.getElementById('takenInput').value)||0;document.getElementById('leaveResult').textContent=(opening+accrued-taken).toFixed(1)+' days'}
document.getElementById('calculateOvertime').addEventListener('click',()=>{calculateOvertime();showToast('Overtime estimate updated.')});document.getElementById('calculateLeave').addEventListener('click',()=>{calculateLeave();showToast('Leave balance updated.')});
document.getElementById('mobileMenu').addEventListener('click',()=>document.getElementById('sidebar').classList.toggle('open'));
const policyModal=document.getElementById('policyModal');
const policyContent={salary:{section:'SECTION 7 · SALARY AND BENEFITS POLICY',title:'Salary & Benefits Policy',intro:'Purpose: To ensure transparency in employee compensation.',icon:'$',items:['Employee salaries are paid monthly.','Basic salary and allowances must be recorded separately.','Overtime payments must be calculated separately from basic salary.','Any salary changes must be approved by authorized management.','Employees may request a salary certificate from HR.','Salary information must remain confidential.']},privacy:{section:'SECTION 8 · EMPLOYEE DATA AND PRIVACY POLICY',title:'Employee Data & Privacy Policy',intro:'Rules for protecting employee information and confidential records.',icon:'♡',items:['Employee personal information must be handled confidentially.','Only authorized HR personnel may access confidential employee records.','The HR Agent must not reveal one employee’s information to another employee.','The Agent must not invent employee details or salary information.','Any request involving confidential records must follow access authorization procedures.']},requests:{section:'SECTION 9 · HR REQUESTS AND APPROVALS POLICY',title:'HR Requests & Approvals Policy',intro:'How the HR Agent supports employee services while preserving management review.',icon:'✓',items:['Employees may use the HR Agent to request information and HR services.','The Agent may calculate overtime, leave balances, and working hours.','The Agent may explain eligibility requirements.','Leave requests, overtime approvals, and salary changes must be reviewed by authorized managers.','The Agent must not claim that a request has been approved unless approval has actually been recorded.']},agent:{section:'SECTION 10 · HR AGENT OPERATIONAL RULES',title:'HR Agent Operational Rules',intro:'The Agent follows these steps when processing employee requests.',icon:'✦',items:['Overtime: ask for basic salary, overtime hours, category, and recorded approval; apply the relevant sample policy multiplier; show the calculation and final amount in OMR.','Leave balance: ask for opening balance, accrued leave, and leave days taken; calculate and display the remaining calendar days.','Attendance: ask for clock-in, clock-out, and break duration; calculate total working hours and identify late arrival against the approved schedule.','Policy questions: search approved policy documents, answer from the relevant policy, explain conditions and approval requirements, and refer unclear or exceptional cases to HR.','Restrictions: never invent employee data, never approve requests automatically, never use unverified legal rates, distinguish sample rules from legal requirements, and show calculation steps for financial amounts.']}};
let currentPolicyKey='';
function openPolicy(key){const data=policyContent[key];if(!data)return;currentPolicyKey=key;document.getElementById('policyModalIcon').textContent=data.icon;document.getElementById('policyModalSection').textContent=data.section;document.getElementById('policyModalTitle').textContent=data.title;document.getElementById('policyModalIntro').textContent=data.intro;const body=document.getElementById('policyModalBody');body.replaceChildren();data.items.forEach((item,index)=>{const row=document.createElement('div');row.className='policy-detail-item';const number=document.createElement('b');number.textContent=String(index+1);const text=document.createElement('span');text.textContent=String(item);row.append(number,text);body.append(row)});policyModal.classList.add('open')}
document.querySelector('.policy-modal-close').addEventListener('click',()=>policyModal.classList.remove('open'));policyModal.addEventListener('click',e=>{if(e.target===policyModal)policyModal.classList.remove('open')});document.querySelectorAll('[data-policy]').forEach(el=>el.addEventListener('click',()=>openPolicy(el.dataset.policy)));
document.getElementById('policySearch').addEventListener('input',e=>searchKnowledgeHub(e.target.value));
const authOverlay=document.getElementById('authOverlay');const editorModal=document.getElementById('policyEditorModal');let authToken=localStorage.getItem('peopleflow_token')||'';let currentUser=null;const policyIds={};
async function apiRequest(url,options={}){const headers={'Content-Type':'application/json',...(authToken?{Authorization:`Bearer ${authToken}`}:{})};const request={cache:'no-store',...options,headers};if(options.body&&typeof options.body!=='string')request.body=JSON.stringify(options.body);const response=await fetch(url,request);let body={};try{body=await response.json()}catch{}if(!response.ok)throw new Error(body.error||'Request failed');return body}
function setRoleUI(){const isManagement=Boolean(currentUser&&['hr','admin'].includes(currentUser.role));const isEmployee=Boolean(currentUser&&currentUser.role==='employee');document.querySelectorAll('.admin-only').forEach(el=>el.style.display=isManagement?'inline-flex':'none');document.querySelectorAll('.management-only').forEach(el=>el.style.display=isManagement?(el.classList.contains('view')?'':'flex'):'none');document.querySelectorAll('[data-view="requests"],#newRequestBtn,#newRequestBtn2').forEach(el=>el.style.display=isEmployee?'':'none');const requestsView=document.getElementById('requestsView');if(requestsView)requestsView.style.display=isEmployee?'':'none';const approvalsView=document.getElementById('approvalsView');if(approvalsView)approvalsView.style.display=isManagement?'':'none';const statGrid=document.querySelector('#overviewView .stat-grid');if(statGrid)statGrid.classList.toggle('three-cols',!isManagement);const pendingStat=document.getElementById('pendingApprovalsStat');if(pendingStat)pendingStat.style.display=isManagement?'':'none';const leaveAdminPanel=document.getElementById('leaveAdminPanel');if(leaveAdminPanel)leaveAdminPanel.style.display=isManagement?'':'none';if(currentUser){const names={employee:'Employee',hr:'Human Resources',admin:'Administrator'};const initials=currentUser.name.split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase();document.getElementById('userAvatar').textContent=initials;document.getElementById('topAvatar').textContent=initials;document.getElementById('userName').textContent=currentUser.name;document.getElementById('userRole').textContent=names[currentUser.role]||currentUser.role;}}
async function loadPolicies(){const result=await apiRequest('/api/policies');const byTitle=Object.fromEntries(result.policies.map(policy=>[policy.title,policy]));const mappings=[['salary','Salary & Benefits Policy'],['privacy','Employee Data & Privacy Policy'],['requests','HR Requests & Approvals Policy'],['agent','HR Agent Operational Rules']];mappings.forEach(([key,title])=>{const policy=byTitle[title];if(!policy)return;policyIds[key]=policy.id;policyContent[key]={section:`${policy.section} · ${policy.title.toUpperCase()}`,title:policy.title,intro:policy.summary,icon:policyContent[key]?.icon||'✦',items:Array.isArray(policy.content)?policy.content:[]};});}
function smallButton(text,className=''){const button=document.createElement('button');button.type='button';button.className=`outline-button small ${className}`.trim();button.textContent=text;return button}
function approvalRow(request,{showDecision}){
  const row=document.createElement('div');row.className='approval-row';
  const [bg,symbol]=requestIcon(request.status);
  const icon=document.createElement('div');icon.className=`approval-icon ${bg}`;icon.textContent=symbol;
  const info=document.createElement('div');info.className='approval-info';
  const title=document.createElement('strong');title.textContent=request.type;
  const meta=document.createElement('span');
  meta.textContent=showDecision
    ?`${request.requester_name||'Employee'} · request #${request.id} · ${requestStatusLabels[request.status]||request.status} ${request.decided_at?`on ${formatRequestDateTime(request.decided_at)}`:''}${request.decided_by?` by ${request.decided_by}`:''}`
    :`${request.requester_name||'Employee'} · request #${request.id} · submitted ${formatRequestDate(request.created_at)}`;
  info.append(title,meta);
  const details=smallButton('View details','approval-details-button');details.addEventListener('click',()=>openApprovalDetails(request));
  row.append(icon,info,statusPill(request.status),details);
  if(!showDecision){
    const approve=smallButton('Approve');approve.dataset.requestId=String(request.id);approve.dataset.decision='approved';
    const reject=smallButton('Reject','reject-button');reject.dataset.requestId=String(request.id);reject.dataset.decision='rejected';
    row.append(approve,reject);
  }
  const remove=smallButton('Delete','delete-button');remove.setAttribute('aria-label',`Delete request #${request.id}`);remove.addEventListener('click',()=>deleteRequest(request,remove));
  row.append(remove);
  return row;
}
async function deleteRequest(request,button){
  if(!window.confirm(currentLanguage==='ar'?`حذف الطلب رقم ${request.id} (${window.daleelT(request.type)})؟\nلا يمكن التراجع.`:`Delete request #${request.id} (${request.type}) from ${request.requester_name||'this employee'}?\nThis cannot be undone.`))return;
  button.disabled=true;
  try{await apiRequest(`/api/requests/${request.id}`,{method:'DELETE'});showToast(`Request #${request.id} was deleted.`,'Request deleted');await loadApprovals();await loadRequests()}
  catch(error){button.disabled=false;showToast(error.message)}
}
function updatePendingIndicators(count){
  const approvalCount=document.querySelector('.approval-count strong');if(approvalCount)approvalCount.textContent=String(count).padStart(2,'0');
  const approvalBadge=document.querySelector('.nav-item[data-view="approvals"] em');if(approvalBadge){approvalBadge.textContent=String(count);approvalBadge.style.display=count?'':'none'}
}
async function loadApprovals(){
  if(!currentUser||!['hr','admin'].includes(currentUser.role))return;
  const list=document.querySelector('.approval-list');const history=document.querySelector('.approval-history-list');
  try{
    const {requests}=await apiRequest('/api/requests');
    const pending=requests.filter(request=>request.status==='pending');
    const decided=requests.filter(request=>request.status!=='pending').sort((a,b)=>String(b.decided_at||b.created_at).localeCompare(String(a.decided_at||a.created_at)));
    updatePendingIndicators(pending.length);
    if(list){list.replaceChildren(...pending.map(request=>approvalRow(request,{showDecision:false})));if(!pending.length)list.append(emptyState('No pending requests.'))}
    if(history){history.replaceChildren(...decided.map(request=>approvalRow(request,{showDecision:true})));if(!decided.length)history.append(emptyState('No decisions yet.'))}
  }catch(error){showToast(error.message)}
}
const requestStatusLabels={pending:'Pending review',approved:'Approved',rejected:'Rejected'};
let activeRequestFilter='all';
function formatRequestDate(value){const date=new Date(`${String(value||'').replace(' ','T')}Z`);return Number.isNaN(date.getTime())?String(value||''):date.toLocaleDateString(currentLanguage==='ar'?'ar-OM':'en-GB',{day:'numeric',month:'short',year:'numeric'})}
function formatRequestDateTime(value){const date=new Date(`${String(value||'').replace(' ','T')}Z`);return Number.isNaN(date.getTime())?String(value||''):date.toLocaleString(currentLanguage==='ar'?'ar-OM':'en-GB',{day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})}
function requestReference(request){return `REQ-${String(request.id).padStart(4,'0')}`}
function requestIcon(status){return status==='approved'?['green-bg','✓']:status==='rejected'?['orange-bg','×']:['purple-bg','▤']}
function statusPill(status){const pill=document.createElement('span');pill.className=`status-pill ${status}`;pill.textContent=requestStatusLabels[status]||status;return pill}
function emptyState(text){const p=document.createElement('p');p.className='empty-state';p.textContent=text;return p}
function applyRequestFilter(){document.querySelectorAll('.request-table .table-row').forEach(row=>{const status=row.querySelector('.status-pill')?.classList;row.style.display=activeRequestFilter==='all'||status?.contains(activeRequestFilter)?'grid':'none'})}
function renderRequests(requests){
  const pending=requests.filter(request=>request.status==='pending');
  const counts={all:requests.length,pending:pending.length,approved:requests.filter(r=>r.status==='approved').length,rejected:requests.filter(r=>r.status==='rejected').length};
  const table=document.querySelector('.request-table');
  if(table){const head=table.querySelector('.table-head');table.replaceChildren(...(head?[head]:[]));if(!requests.length)table.append(emptyState('No requests yet.'));requests.forEach(request=>{const row=document.createElement('div');row.className='table-row';const name=document.createElement('div');name.className='request-name';const [bg,symbol]=requestIcon(request.status);const icon=document.createElement('div');icon.className=`activity-icon ${bg}`;icon.textContent=symbol;const title=document.createElement('strong');title.append(document.createTextNode(request.type));const reference=document.createElement('small');reference.textContent=requestReference(request);title.append(reference);name.append(icon,title);const date=document.createElement('span');date.textContent=formatRequestDate(request.created_at);const more=document.createElement('button');more.className='more-btn';more.type='button';more.setAttribute('aria-label','Request details');more.textContent='•••';row.append(name,date,statusPill(request.status),more);table.append(row)})}
  document.querySelectorAll('.filter[data-filter]').forEach(filter=>{const badge=filter.querySelector('span');if(badge)badge.textContent=String(counts[filter.dataset.filter]??0)});
  applyRequestFilter();
  const activity=document.querySelector('.activity-list');
  if(activity){activity.replaceChildren();const recent=requests.slice(0,3);if(!recent.length)activity.append(emptyState('No recent activity.'));recent.forEach(request=>{const row=document.createElement('div');row.className='activity-row';const [bg,symbol]=requestIcon(request.status);const icon=document.createElement('div');icon.className=`activity-icon ${bg}`;icon.textContent=symbol;const copy=document.createElement('div');copy.className='activity-copy';const title=document.createElement('strong');title.textContent=request.type;const meta=document.createElement('span');meta.textContent=[request.requester_name,requestStatusLabels[request.status]||request.status,formatRequestDate(request.created_at)].filter(Boolean).join(' · ');copy.append(title,meta);const arrow=document.createElement('span');arrow.className='row-arrow';arrow.textContent='›';row.append(icon,copy,statusPill(request.status),arrow);activity.append(row)})}
  const stats=document.querySelectorAll('#overviewView .stat-card');
  if(stats[0]){
    // "Open requests" card doubles as the notification: HR sees what awaits review, employees see their total. Clicking opens the right page.
    const isManagement=Boolean(currentUser&&['hr','admin'].includes(currentUser.role));
    stats[0].querySelector('strong').textContent=String(pending.length).padStart(2,'0');
    const small=stats[0].querySelector('small');small.replaceChildren();
    if(isManagement&&pending.length){const note=document.createElement('b');note.className='orange-text';note.textContent=`${pending.length} ${pending.length===1?'request awaits':'requests await'} your review`;small.append(note,document.createTextNode(' · Review →'))}
    else small.textContent=isManagement?'All caught up · View history →':`${requests.length} total requests · View →`;
    stats[0].classList.toggle('needs-review',isManagement&&pending.length>0);
  }
  if(stats[2]){stats[2].querySelector('strong').textContent=String(pending.length).padStart(2,'0');const small=stats[2].querySelector('small');const note=document.createElement('b');note.className=pending.length?'orange-text':'neutral';note.textContent=pending.length?'Needs attention':'All clear';small.replaceChildren(note)}
  const navBadge=document.querySelector('.nav-item[data-view="requests"] em');if(navBadge){navBadge.textContent=String(pending.length);navBadge.style.display=pending.length?'':'none'}
}
async function loadRequests(){if(!currentUser){renderRequests([]);return}try{const result=await apiRequest('/api/requests');renderRequests(result.requests)}catch(error){showToast(error.message)}refreshLive()}
function openApprovalDetails(request){let modal=document.getElementById('approvalDetailsModal');if(!modal){modal=document.createElement('div');modal.id='approvalDetailsModal';modal.className='modal-overlay';document.body.append(modal)}modal.replaceChildren();const box=document.createElement('div');box.className='modal approval-details-modal';const close=document.createElement('button');close.type='button';close.className='modal-close';close.textContent='×';close.addEventListener('click',()=>modal.classList.remove('open'));const eyebrow=document.createElement('div');eyebrow.className='eyebrow';eyebrow.textContent='REQUEST DETAILS';const title=document.createElement('h2');title.textContent=request.type;const requester=document.createElement('p');requester.textContent=`${request.requester_name||'Employee'} · Request #${request.id}`;const list=document.createElement('div');list.className='approval-detail-list';const labels={requestDate:'Work date',startTime:'Start time',endTime:'End time',breakMinutes:'Break minutes',requestNotes:'Reason / notes',leaveType:'Leave type',startDate:'Start date',endDate:'End date',certificatePurpose:'Certificate purpose',requiredBy:'Required by',policyTopic:'Policy topic',requestQuestion:'Question'};const payload=request.payload||{};const addRow=(labelText,value)=>{const row=document.createElement('div');row.className='approval-detail-row';const label=document.createElement('strong');label.textContent=labelText;const text=document.createElement('span');text.textContent=String(value||'-');row.append(label,text);list.append(row)};addRow('Submitted',formatRequestDateTime(request.created_at));addRow('Status',requestStatusLabels[request.status]||request.status);if(request.status!=='pending'){addRow('Decided on',request.decided_at?formatRequestDateTime(request.decided_at):'-');addRow('Decided by',request.decided_by||'-');if(request.decision_note)addRow('HR note',request.decision_note)}const details=Object.entries(payload).filter(([key])=>key!=='source');details.forEach(([key,value])=>addRow(labels[key]||key,value));if(!details.length){const empty=document.createElement('p');empty.className='empty-state';empty.textContent='No request details were recorded. This request was submitted before the form captured details — ask the employee to resubmit it if needed.';list.append(empty)}box.append(close,eyebrow,title,requester,list);modal.append(box);modal.classList.add('open');modal.onclick=event=>{if(event.target===modal)modal.classList.remove('open')}}
async function establishSession(){if(location.protocol==='file:'){authOverlay.classList.remove('open');return}if(!authToken){authOverlay.classList.add('open');return}try{currentUser=(await apiRequest('/api/session')).user;await loadPolicies();await loadApprovals();await loadRequests();authOverlay.classList.remove('open');setRoleUI();applyLanguage(currentLanguage)}catch{localStorage.removeItem('peopleflow_token');authToken='';authOverlay.classList.add('open')}}
document.getElementById('loginForm').addEventListener('submit',async e=>{e.preventDefault();const error=document.getElementById('loginError');error.textContent='';try{const result=await fetch('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:document.getElementById('loginEmail').value,password:document.getElementById('loginPassword').value})});const data=await result.json();if(!result.ok)throw new Error(data.error);authToken=data.token;currentUser=data.user;localStorage.setItem('peopleflow_token',authToken);await loadPolicies();await loadApprovals();await loadRequests();authOverlay.classList.remove('open');setRoleUI();applyLanguage(currentLanguage);showToast('Signed in securely.')}catch(err){error.textContent=err.message}});
function resetRequestWizard(){const options=document.querySelector('.request-options');const wizard=document.getElementById('requestWizard');if(options)options.hidden=false;if(wizard)wizard.remove()}
function requestField(label,id,type='text',extra=''){return `<label>${label}<input id="${id}" type="${type}" ${extra}></label>`}
function openRequestWizard(button){const type=button.dataset.request;const options=document.querySelector('.request-options');if(!options)return;options.hidden=true;let title=type;let fields='';if(type==='Overtime calculation'){title='Overtime calculation';fields=requestField('Work date','requestDate','date','required')+requestField('Start time','startTime','time','required')+requestField('End time','endTime','time','required')+requestField('Break (minutes)','breakMinutes','number','min="0" value="60" required')+requestField('Reason or notes','requestNotes','text','required');}else if(type==='Leave balance'){title='Leave request';fields='<label>Leave type<select id="leaveType" required><option value="annual_leave">Annual leave</option><option value="sick_leave">Sick leave</option><option value="maternity_leave">Maternity leave</option><option value="paternity_leave">Paternity leave</option><option value="marriage_leave">Marriage leave</option><option value="bereavement_leave">Bereavement leave</option><option value="unpaid_leave">Unpaid leave</option></select></label>'+requestField('Start date','startDate','date','required')+requestField('End date','endDate','date','required')+requestField('Reason or notes','requestNotes','text','required');}else if(type==='Salary certificate'){title='Salary certificate request';fields='<label>Certificate purpose<select id="certificatePurpose" required><option value="bank">Bank or finance</option><option value="visa">Visa or travel</option><option value="housing">Housing</option><option value="other">Other</option></select></label>'+requestField('Required by date','requiredBy','date')+requestField('Additional notes','requestNotes','text');}else{title='Policy question';fields='<label>Policy topic<select id="policyTopic" required><option value="leave">Leave and holidays</option><option value="working_hours">Working hours and overtime</option><option value="salary">Salary and benefits</option><option value="contracts">Employment and contracts</option><option value="conduct">Safety and conduct</option></select></label><label>Your question<textarea id="requestQuestion" rows="4" required></textarea></label>';}const wizard=document.createElement('div');wizard.id='requestWizard';wizard.className='request-wizard';wizard.innerHTML=`<div class="eyebrow">REQUEST DETAILS</div><h2>${title}</h2><p>Complete the details below so HR can review your request.</p><form id="guidedRequestForm" class="guided-request-form"><div class="request-fields">${fields}</div><div class="request-wizard-actions"><button type="button" class="outline-button" id="backToRequestTypes">Back</button><button type="submit" class="primary-button">Submit request <span>→</span></button></div><small class="request-form-error" id="requestFormError"></small></form>`;options.parentElement.append(wizard);document.getElementById('backToRequestTypes').addEventListener('click',()=>{wizard.remove();options.hidden=false});document.getElementById('guidedRequestForm').addEventListener('submit',async event=>{event.preventDefault();const payload={};event.currentTarget.querySelectorAll('input[id],select[id],textarea[id]').forEach(field=>{const value=field.value.trim();if(value)payload[field.id]=field.tagName==='SELECT'?(field.selectedOptions[0]?window.daleelEnglish(field.selectedOptions[0]):value):value});payload.source='guided-request';try{await apiRequest('/api/requests',{method:'POST',body:{type,payload}});modal.classList.remove('open');resetRequestWizard();showToast(`${title} request submitted for HR review.`);loadRequests()}catch(error){document.getElementById('requestFormError').textContent=error.message}});}
document.querySelectorAll('[data-request]').forEach(button=>button.addEventListener('click',event=>{event.preventDefault();openRequestWizard(button)}));
function openEditor(){editorModal.classList.add('open');document.getElementById('policyEditorForm').reset();document.getElementById('editPolicyId').value='';document.getElementById('policyEditorTitle').textContent='Add policy';document.getElementById('uploadStatus').textContent=''}
document.getElementById('addPolicyBtn').addEventListener('click',openEditor);document.querySelectorAll('.policy-editor-close').forEach(el=>el.addEventListener('click',()=>editorModal.classList.remove('open')));
document.getElementById('policyEditorForm').addEventListener('submit',async e=>{e.preventDefault();if(!authToken)return;const id=document.getElementById('editPolicyId').value;const payload={title:document.getElementById('editorTitle').value,section:document.getElementById('editorSection').value,summary:document.getElementById('editorSummary').value,version:document.getElementById('editorVersion').value,effectiveDate:document.getElementById('editorDate').value||null,status:document.getElementById('editorStatus')?.value||'draft',content:document.getElementById('editorContent').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)};try{const result=await apiRequest(id?`/api/policies/${id}`:'/api/policies',{method:id?'PATCH':'POST',body:payload});document.getElementById('editPolicyId').value=result.policy.id;showToast(payload.status==='approved'?'Policy approved and knowledge base update recorded.':'Policy saved as a draft for review.','Policy saved');await loadPolicies();loadNotifications()}catch(err){showToast(err.message)}});
document.getElementById('editPolicyBtn').addEventListener('click',async()=>{const data=policyContent[currentPolicyKey];if(!data)return;document.getElementById('editPolicyId').value=policyIds[currentPolicyKey]||'';document.getElementById('policyEditorTitle').textContent='Edit policy';document.getElementById('editorTitle').value=data.title;document.getElementById('editorSection').value=data.section.replace('SECTION ','').split(' · ')[0];document.getElementById('editorVersion').value='1.0';document.getElementById('editorSummary').value=data.intro;const statusField=document.getElementById('editorStatus');if(statusField)statusField.value='approved';document.getElementById('editorContent').value=data.items.join('\n');policyModal.classList.remove('open');editorModal.classList.add('open')});
document.getElementById('uploadPolicyFile').addEventListener('click',async()=>{const file=document.getElementById('policyFile').files[0],id=document.getElementById('editPolicyId').value;if(!file||!id){document.getElementById('uploadStatus').textContent='Save the policy first, then choose a file.';return}if(file.size>10*1024*1024){document.getElementById('uploadStatus').textContent='File must be 10MB or smaller.';return}const reader=new FileReader();reader.onload=async()=>{try{await apiRequest(`/api/policies/${id}/files`,{method:'POST',body:{filename:file.name,mimeType:file.type||({pdf:'application/pdf',doc:'application/msword',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'})[file.name.split('.').pop().toLowerCase()]||'',contentBase64:String(reader.result).split(',')[1]}});document.getElementById('uploadStatus').textContent='File uploaded securely.'}catch(err){document.getElementById('uploadStatus').textContent=err.message}};reader.readAsDataURL(file)});
function logout(){localStorage.removeItem('peopleflow_token');authToken='';currentUser=null;renderRequests([]);notificationState={notifications:[],unreadCount:0};renderNotificationDot();document.getElementById('notificationPanel')?.classList.remove('open');setRoleUI();authOverlay.classList.add('open');document.getElementById('loginPassword').value='';showToast('You have been signed out.');}
document.getElementById('logoutBtn').addEventListener('click',logout);
document.querySelector('.icon-button[aria-label="Search"]').addEventListener('click',()=>{showView('policies');document.getElementById('policySearch').focus();showToast('Search the approved policy library.')});
document.querySelector('.icon-button[aria-label="Notifications"]').addEventListener('click',event=>{event.stopPropagation();toggleNotifications()});
document.querySelectorAll('.filter').forEach(filter=>filter.addEventListener('click',()=>{document.querySelectorAll('.filter').forEach(item=>item.classList.remove('active'));filter.classList.add('active');activeRequestFilter=filter.dataset.filter||'all';applyRequestFilter();}));
function openRequestDetails(row){const name=row.querySelector('.request-name strong');const reference=name?.querySelector('small')?.textContent.trim()||'';const title=name?.firstChild?.textContent.trim()||'Request';const submitted=row.children[1]?.textContent.trim()||'';const status=row.querySelector('.status-pill')?.textContent.trim()||'';const ar=currentLanguage==='ar';const overlay=document.createElement('div');overlay.className='modal-overlay open request-details-overlay';const modal=document.createElement('div');modal.className='modal request-details-modal';const close=document.createElement('button');close.className='modal-close';close.type='button';close.setAttribute('aria-label',ar?'إغلاق':'Close');close.textContent='×';const heading=document.createElement('div');heading.className='eyebrow';heading.textContent=ar?'تفاصيل الطلب':'REQUEST DETAILS';const titleElement=document.createElement('h2');titleElement.textContent=title;const description=document.createElement('p');description.textContent=ar?'معلومات الطلب الحالية':'Current request information';const details=document.createElement('div');details.className='request-detail-list';[[ar?'المرجع':'Reference',reference],[ar?'تاريخ الإرسال':'Submitted',submitted],[ar?'الحالة':'Status',status]].forEach(([label,value])=>{const item=document.createElement('div');const labelElement=document.createElement('strong');labelElement.textContent=label;const valueElement=document.createElement('span');valueElement.textContent=value;item.append(labelElement,valueElement);details.append(item)});const done=document.createElement('button');done.className='primary-button full';done.type='button';done.textContent=ar?'إغلاق':'Close';modal.append(close,heading,titleElement,description,details,done);overlay.append(modal);document.body.append(overlay);const closeDetails=()=>overlay.remove();close.addEventListener('click',closeDetails);done.addEventListener('click',closeDetails);overlay.addEventListener('click',event=>{if(event.target===overlay)closeDetails()});}
document.querySelector('.request-table')?.addEventListener('click',event=>{const button=event.target.closest('.more-btn');if(!button)return;event.stopPropagation();openRequestDetails(button.closest('.table-row'))});
const openRequestsStat=document.getElementById('openRequestsStat');
if(openRequestsStat){const openTarget=()=>showView(currentUser&&['hr','admin'].includes(currentUser.role)?'approvals':'requests');openRequestsStat.addEventListener('click',openTarget);openRequestsStat.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openTarget()}})}
document.querySelector('.approval-list')?.addEventListener('click',async event=>{const button=event.target.closest('button[data-request-id]');if(!button)return;const note=button.closest('.approval-item')?.querySelector('.decision-comment')?.value.trim()||'';button.disabled=true;try{await apiRequest(`/api/requests/${button.dataset.requestId}/approve`,{method:'POST',body:{decision:button.dataset.decision,note}});showToast(button.dataset.decision==='approved'?'Request approved.':'Request rejected.');await loadApprovals();await loadRequests()}catch(error){button.disabled=false;showToast(error.message)}});
document.getElementById('languageSelect')?.addEventListener('change',event=>{applyLanguage(event.target.value);applyViewLanguage()});
applyLanguage(currentLanguage);applyViewLanguage();
// Employee Knowledge Hub: keep company rules and Oman Labour Law in separate, searchable areas.
const legacyOmanLabourLaw = [
  {title:'Leave & Holidays', items:[
    'Annual Leave: at least 30 days of paid annual leave after six months of service. Unused leave may be carried forward up to 30 days, subject to the law. Legal reference: Articles 78 and 81.',
    'Sick Leave: up to 182 days per year with an approved medical certificate. Payment follows the Article 82 schedule.',
    'Maternity Leave: 98 days, with up to 14 days before childbirth on medical recommendation. Legal reference: Article 84.',
    'Paternity Leave: 7 paid days, taken within the first 98 days after the child’s birth. Legal reference: Article 84.',
    'Marriage Leave: 3 paid days. Bereavement, Hajj, exam, public-holiday, and unpaid leave are available under the conditions in Article 84 and Articles 79–80.'
  ]},
  {title:'Working Hours & Overtime', items:[
    'Normal working hours must not exceed 8 actual hours per day or 40 hours per week, with a rest and meal break of at least one hour. Legal reference: Article 70.',
    'During Ramadan, Muslim employees must not exceed 6 actual hours per day or 30 hours per week. Legal reference: Article 70.',
    'Employees are entitled to at least two consecutive paid rest days each week. Legal reference: Article 77.',
    'Overtime compensation is at least 25% above the basic hourly wage during daytime and at least 50% at night. Total daily hours including overtime must not exceed 12. Legal reference: Article 71.'
  ]},
  {title:'Employment, Rights & Conduct', items:[
    'Employment contracts should state the position, salary, working hours, leave, probation, and other conditions. Resignation and termination must follow the contract and applicable law.',
    'Employees have the right to agreed salary, legal leave, a safe workplace, respectful treatment, and a channel for workplace concerns.',
    'Employees must perform assigned duties, follow instructions and working hours, protect company property, maintain professional behaviour, and report safety issues.',
    'Discrimination, harassment, bullying, offensive behaviour, and unsafe conduct are not acceptable. Personal and employment information must be handled confidentially.'
  ]}
];
const omanLabourLaw = window.daleelOmanLabourLaw || legacyOmanLabourLaw;

function buildKnowledgeHub() {
  const view = document.getElementById('policiesView');
  if (!view || document.getElementById('knowledgeHub')) return;
  const grid = view.querySelector('.policy-library-grid');
  if (grid) grid.remove();
  const hub = document.createElement('div'); hub.id = 'knowledgeHub'; hub.className = 'knowledge-hub';
  hub.innerHTML = `<div class="hub-tabs"><button class="hub-tab active" data-hub-tab="company">Company Policies</button><button class="hub-tab" data-hub-tab="law">Oman Labour Law</button></div><div class="hub-panel active" data-hub-panel="company"><div class="hub-section"><h2>Company Policies</h2><p>Approved company rules, organized by department.</p><div class="department-grid"><article><h3>Procurement</h3><p>Follow the approved purchasing process, obtain required approvals, keep supplier records, and protect confidential commercial information.</p></article><article><h3>Finance &amp; Payroll</h3><p>Salary, allowances, deductions, overtime, and salary certificates are handled through the approved HR and finance process.</p></article><article><h3>Human Resources</h3><p>HR manages employee records, leave requests, contracts, and policy updates. Confidential records are accessible only to authorized HR staff.</p></article><article><h3>Workplace Conduct</h3><p>Respect colleagues and customers, follow safety instructions, and report harassment, bullying, discrimination, or unsafe conditions through approved channels.</p></article></div></div></div><div class="hub-panel" data-hub-panel="law"><div class="hub-section"><h2>Oman Labour Law</h2><p>Employee Knowledge Hub · Informational summaries with legal references.</p><div class="law-sections"></div></div></div>`;
  view.append(hub);
  const companyPanel=hub.querySelector('[data-hub-panel="company"]');
  if(companyPanel){companyPanel.innerHTML='<div class="hub-section"><h2>Daleel Employee Policy Handbook</h2><p>Approved company policies and employee guidelines.</p><div class="handbook-sections"></div></div>'; companyPanel.querySelector('.handbook-sections').replaceChildren(...(window.daleelHandbook||[]).map(section=>{const card=document.createElement('article');card.className='law-section handbook-section';card.innerHTML=`<h3>${section.title}</h3>`;const list=document.createElement('div');list.className='law-items';section.items.forEach(item=>{const box=document.createElement('div');box.className='law-item-box';const p=document.createElement('p');p.textContent=item;box.append(p);list.append(box)});card.append(list);return card;}));}
  hub.querySelector('.law-sections').replaceChildren(...omanLabourLaw.map(section => { const card=document.createElement('article'); card.className='law-section'; card.innerHTML=`<h3>${section.title}</h3>`; const list=document.createElement('div'); list.className='law-items'; section.items.forEach(item=>{const box=document.createElement('div'); box.className='law-item-box'; const heading=document.createElement('h4'); heading.textContent=item.title || 'Guideline'; const p=document.createElement('p'); p.textContent=item.text || item; box.append(heading,p); if(item.reference){const ref=document.createElement('small'); ref.textContent=`Legal reference: ${item.reference}`; box.append(ref)} list.append(box)}); card.append(list); return card; }));
  hub.querySelectorAll('.law-section').forEach(card=>{const items=Array.from(card.querySelectorAll('.law-item-box'));items.forEach((item,index)=>{item.hidden=index>0});const more=document.createElement('button');more.type='button';more.className='more-policy-button';more.textContent='More';more.addEventListener('click',()=>{const expanded=more.dataset.expanded==='true';items.forEach((item,index)=>{item.hidden=expanded&&index>0});more.dataset.expanded=String(!expanded);more.textContent=expanded?'More':'Less'});card.append(more)});
  hub.querySelectorAll('[data-hub-tab]').forEach(tab=>tab.addEventListener('click',()=>{const key=tab.dataset.hubTab;hub.querySelectorAll('.hub-tab').forEach(x=>x.classList.toggle('active',x===tab));hub.querySelectorAll('.hub-panel').forEach(x=>x.classList.toggle('active',x.dataset.hubPanel===key));}));
}

function buildChat() {
  if (document.getElementById('chatModal')) return;
  const overlay=document.createElement('div'); overlay.id='chatModal'; overlay.className='modal-overlay'; overlay.innerHTML='<div class="modal chat-modal"><button class="modal-close" type="button">×</button><div class="agent-orb small-orb">✦</div><div class="eyebrow">DALEEL HR AGENT</div><h2>Ask about your HR policies</h2><div class="chat-messages"><div class="chat-message agent">Hello. Ask me about leave, overtime, payroll, or a company policy.</div></div><form class="chat-form"><input aria-label="Chat question" placeholder="Type your question…" required /><button class="primary-button" type="submit">Send</button></form></div>';
  document.body.append(overlay); const close=()=>overlay.classList.remove('open'); overlay.querySelector('.modal-close').addEventListener('click',close); overlay.addEventListener('click',e=>{if(e.target===overlay)close()});
  overlay.querySelector('form').addEventListener('submit',e=>{e.preventDefault();const input=e.target.querySelector('input');const question=input.value.trim();if(!question)return;const messages=overlay.querySelector('.chat-messages');const mine=document.createElement('div');mine.className='chat-message user';mine.textContent=question;messages.append(mine);const answer=document.createElement('div');answer.className='chat-message agent';answer.textContent=getChatAnswer(question);messages.append(answer);input.value='';messages.scrollTop=messages.scrollHeight;});
  document.querySelectorAll('#askAgentBtn,#startChatBtn').forEach(button=>button.addEventListener('click',()=>{overlay.classList.add('open');overlay.querySelector('input').focus();}));
}

// Knowledge content is in English, so common Arabic topic words are mapped to English keywords (chat + library search).
const ARABIC_TOPICS={'أموم':'maternity','ولاد':'maternity','أبو':'paternity','مرض':'sick','سنوي':'annual','زواج':'marriage','وفاة':'bereavement','حج':'hajj','امتحان':'exam','بدون راتب':'unpaid','رمضان':'ramadan','إضافي':'overtime','خصم':'deduction','شهادة':'certificate','عقد':'contract','تجربة':'probation','استقال':'resignation','إنهاء':'termination','سلامة':'safety','تحرش':'harassment','خصوصي':'privacy','مشتريات':'procurement','إجاز':'leave','راتب':'salary','ساعات':'hours'};

function knowledgeText(item) {
  if (typeof item === 'string') return item;
  if (!item || typeof item !== 'object') return '';
  return `${item.title ? `${item.title}: ` : ''}${item.text || ''}${item.reference ? ` (Legal reference: ${item.reference})` : ''}`;
}

function getChatAnswer(question) {
  const q=question.toLowerCase();
  const stopwords=new Set(['the','and','for','what','how','can','are','does','about','with','you','your','have','when','much','many','\u0647\u0644','\u0643\u064a\u0641','\u0639\u0646','\u0641\u064a','\u0645\u0646','\u0639\u0644\u0649','\u0647\u064a','\u0647\u0648','\u0643\u0645','\u0645\u0627\u0630\u0627']);
  const terms=q.split(/[^a-z0-9\u0600-\u06ff]+/).filter(word=>word.length>2&&!stopwords.has(word));
  // Knowledge content is in English, so map common Arabic topic words to their English keywords.
  Object.entries(ARABIC_TOPICS).forEach(([arabic,english])=>{if(q.includes(arabic))terms.push(english,english)});
  const aliases={leave:['leave','annual','sick','maternity','paternity','إجاز','مرض','ولاد','عطلة'],overtime:['overtime','extra','hours','عمل','إضافي','ساعات'],salary:['salary','payroll','deduction','wage','راتب','رواتب','خصم'],procurement:['procurement','purchas','supplier','مشتريات','مورد'],contract:['contract','probation','resignation','termination','عقد','استقال','إنهاء'],safety:['safety','harassment','bullying','discrimination','سلامة','تحرش','تنمر']};
  const matched=Object.entries(aliases).filter(([,words])=>words.some(word=>q.includes(word))).map(([key])=>key);
  const matchedWords=matched.flatMap(key=>aliases[key]);
  // Law items are objects {title,text,reference}; handbook and policy items are strings.
  const sources=[...omanLabourLaw.flatMap(section=>section.items),...(window.daleelHandbook||[]).flatMap(section=>section.items),...Object.values(policyContent).flatMap(policy=>Array.isArray(policy?.items)?policy.items:[])].map(knowledgeText).filter(Boolean);
  const scored=sources.map((text,index)=>{const lower=text.toLowerCase();const score=matchedWords.filter(word=>lower.includes(word)).length*2+terms.filter(term=>lower.includes(term)).length;return {text,score,index}}).filter(entry=>entry.score>0).sort((a,b)=>b.score-a.score||a.index-b.index);
  const results=[...new Set(scored.map(entry=>entry.text))].slice(0,3);
  if(results.length)return results.map(text=>{if(currentLanguage!=='ar')return text;const m=text.match(/^(.*?): (.*?)(?: \(Legal reference: (.*)\))?$/);if(window.daleelArabic[text])return window.daleelArabic[text];if(m&&window.daleelArabic[m[2]])return `${window.daleelArabic[m[1]]||m[1]}: ${window.daleelArabic[m[2]]}${m[3]?`\n${window.daleelArabic[`Legal reference: ${m[3]}`]||m[3]}`:''}`;return text}).join('\n\n');
  if(currentLanguage!=='ar')return 'I can help with leave, overtime, salary, contracts, procurement and safety. Type your question with the topic name.';
  if(q.includes('قانون')||q.includes('labour')||q.includes('labor')||q.includes('policy')||q.includes('سياس'))return 'افتح تبويب قانون العمل العماني أو سياسات الشركة في مكتبة السياسات، أو اكتب اسم الموضوع مثل الإجازة السنوية أو العمل الإضافي وسأعرض لك القاعدة.';
  return 'أقدر أجاوبك عن الإجازات، المرضية، الأمومة، الأبوة، ساعات العمل، العمل الإضافي، الراتب، العقود، المشتريات والسلامة. اكتب سؤالك مع اسم الموضوع أو القسم.';
}

function applyRequestedChanges() {
  const baseApplyLanguage=applyLanguage;
  applyLanguage=(language)=>{baseApplyLanguage(language);const nav=document.querySelector('[data-view="calculators"]');if(nav)nav.lastChild.textContent=language==='ar'?'إدارة الرواتب والإجازات':'Payroll & leave management';const heading=document.querySelector('#calculatorsView h1');if(heading)heading.textContent=language==='ar'?'إدارة الرواتب والإجازات':'Payroll & Leave Management';};
  const baseApplyViewLanguage=applyViewLanguage;
  applyViewLanguage=()=>{baseApplyViewLanguage();const heading=document.querySelector('#calculatorsView h1');if(heading)heading.textContent=currentLanguage==='ar'?'إدارة الرواتب والإجازات':'Payroll & Leave Management';};
  buildKnowledgeHub(); buildChat();
  const calculatorView=document.getElementById('calculatorsView'); if(calculatorView){const heading=calculatorView.querySelector('h1');if(heading)heading.textContent='Payroll & Leave Management';const nav=document.querySelector('[data-view="calculators"]');if(nav)nav.lastChild.textContent='Payroll & leave management';}
  const agentName=document.querySelector('.agent-copy strong'); if(agentName)agentName.textContent='Daleel HR Agent';
  const loginBrand=document.querySelector('#authOverlay .brand strong'); if(loginBrand)loginBrand.textContent='Daleel';
  const editorIntro=document.querySelector('#policyEditorModal p'); if(editorIntro)editorIntro.textContent='Save as a draft for HR review, or approve to publish it to employees.';
}
// ===================== Live features: library search, notifications, preferences, leave & payday =====================
const isManagementUser=()=>Boolean(currentUser&&['hr','admin'].includes(currentUser.role));
const formatDays=value=>Number(value).toLocaleString('en-GB',{maximumFractionDigits:2});

// ---- Policy library search (both Knowledge Hub tabs) ----
function resetLawCard(card){const items=[...card.querySelectorAll('.law-item-box')];items.forEach((item,index)=>{item.hidden=index>0;item.classList.remove('search-hit')});const more=card.querySelector('.more-policy-button');if(more){more.hidden=items.length<2;more.dataset.expanded='false';more.textContent='More'}card.hidden=false}
function searchKnowledgeHub(query){
  const hub=document.getElementById('knowledgeHub');if(!hub)return;
  const q=query.trim().toLowerCase();
  const needles=q?[q,...Object.entries(ARABIC_TOPICS).filter(([arabic])=>q.includes(arabic)).map(([,english])=>english)]:[];
  const counts={};
  hub.querySelectorAll('.hub-panel').forEach(panel=>{
    let matches=0;
    panel.querySelectorAll('.law-section').forEach(card=>{
      if(!q){resetLawCard(card);return}
      const titleMatch=needles.some(needle=>(card.querySelector('h3')?.textContent||'').toLowerCase().includes(needle));
      let cardMatches=0;
      card.querySelectorAll('.law-item-box').forEach(item=>{const hit=titleMatch||needles.some(needle=>item.textContent.toLowerCase().includes(needle));item.hidden=!hit;item.classList.toggle('search-hit',hit);if(hit)cardMatches++});
      const more=card.querySelector('.more-policy-button');if(more)more.hidden=true;
      card.hidden=!cardMatches;matches+=cardMatches;
    });
    counts[panel.dataset.hubPanel]=matches;
    let empty=panel.querySelector('.hub-search-empty');
    if(q&&!matches){if(!empty){empty=emptyState('');empty.classList.add('hub-search-empty');panel.querySelector('.hub-section')?.append(empty)}empty.textContent=`No results for "${query.trim()}" in this section.`;empty.hidden=false}
    else if(empty)empty.hidden=true;
  });
  // If the open tab has no results but the other one does, switch to it.
  const active=hub.querySelector('.hub-panel.active')?.dataset.hubPanel;
  if(q&&active&&!counts[active]){const other=Object.keys(counts).find(key=>counts[key]>0);if(other)hub.querySelector(`[data-hub-tab="${other}"]`)?.click()}
}

// ---- Notifications (bell) ----
let notificationState={notifications:[],unreadCount:0};
function renderNotificationDot(){const dot=document.querySelector('.icon-button.notification i');if(dot)dot.style.display=notificationState.unreadCount?'':'none'}
function ensureNotificationPanel(){
  let panel=document.getElementById('notificationPanel');if(panel)return panel;
  panel=document.createElement('div');panel.id='notificationPanel';panel.className='notification-panel';panel.setAttribute('role','dialog');panel.setAttribute('aria-label','Notifications');
  document.querySelector('.top-actions').append(panel);
  document.addEventListener('click',event=>{if(panel.classList.contains('open')&&!panel.contains(event.target))panel.classList.remove('open')});
  return panel;
}
function renderNotificationPanel(){
  const panel=ensureNotificationPanel();
  const header=document.createElement('div');header.className='notification-header';const heading=document.createElement('strong');heading.textContent='Notifications';const hint=document.createElement('small');hint.textContent='Last 30 days';header.append(heading,hint);
  const list=document.createElement('div');list.className='notification-list';
  if(!notificationState.notifications.length)list.append(emptyState('No notifications in the last 30 days.'));
  notificationState.notifications.forEach(item=>{const row=document.createElement('button');row.type='button';row.className=`notification-item ${item.kind}${item.unread?' unread':''}`;const title=document.createElement('strong');title.textContent=item.title;const message=document.createElement('span');message.textContent=item.message;const time=document.createElement('small');time.textContent=formatRequestDateTime(item.createdAt);row.append(title,message,time);row.addEventListener('click',()=>{panel.classList.remove('open');if(item.view)showView(item.view)});list.append(row)});
  panel.replaceChildren(header,list);
}
async function loadNotifications(){
  if(!currentUser){notificationState={notifications:[],unreadCount:0};renderNotificationDot();return}
  try{notificationState=await apiRequest('/api/notifications');renderNotificationDot();if(document.getElementById('notificationPanel')?.classList.contains('open'))renderNotificationPanel()}catch{}
}
async function toggleNotifications(){
  if(!currentUser)return;
  const panel=ensureNotificationPanel();
  if(panel.classList.contains('open')){panel.classList.remove('open');return}
  await loadNotifications();renderNotificationPanel();panel.classList.add('open');
  if(notificationState.unreadCount){try{await apiRequest('/api/notifications/read',{method:'POST'});notificationState.unreadCount=0;renderNotificationDot()}catch{}}
}

// ---- Settings: notification preferences (saved per user on the server) ----
async function loadPreferences(){if(!currentUser)return;try{const {preferences}=await apiRequest('/api/preferences');const policy=document.getElementById('policyNotificationsToggle');const payslip=document.getElementById('payslipReminderToggle');if(policy)policy.checked=preferences.policyNotifications;if(payslip)payslip.checked=preferences.payslipReminder}catch{}}
[['policyNotificationsToggle','policyNotifications'],['payslipReminderToggle','payslipReminder']].forEach(([id,key])=>document.getElementById(id)?.addEventListener('change',async event=>{
  const input=event.currentTarget;const value=input.checked;
  try{await apiRequest('/api/preferences',{method:'PUT',body:{[key]:value}});showToast(value?'You will receive these notifications.':'These notifications are turned off.','Preferences saved');loadNotifications()}
  catch(error){input.checked=!value;showToast(error.message)}
}));

// ---- Overview cards: leave balance and next payday ----
function setStatValue(card,value,unit){const strong=card.querySelector(':scope > strong');strong.replaceChildren(document.createTextNode(unit?`${value} `:String(value)));if(unit){const small=document.createElement('small');small.textContent=unit;strong.append(small)}}
function renderLeaveCard(card,balance){
  if(!card)return;const note=card.querySelector(':scope > small');
  if(!balance){setStatValue(card,'—','');note.textContent='Not set by HR yet';return}
  setStatValue(card,formatDays(balance.remaining),'days');
  const accrued=document.createElement('b');accrued.className='neutral';accrued.textContent=`+${formatDays(balance.accrued)}`;
  note.replaceChildren(accrued,document.createTextNode(` accrued · ${formatDays(balance.taken)} taken`));
}
function renderPaydayCard(card,payday){
  if(!card||!payday)return;const date=new Date(`${payday.date}T00:00:00Z`);
  setStatValue(card,String(date.getUTCDate()),date.toLocaleDateString(currentLanguage==='ar'?'ar-OM':'en-GB',{month:'short',timeZone:'UTC'}));
  card.querySelector(':scope > small').textContent=payday.daysUntil===0?'Today':`In ${payday.daysUntil} day${payday.daysUntil===1?'':'s'}`;
}
async function loadSummary(){
  if(!currentUser)return;
  try{
    const {leaveBalance,payday}=await apiRequest('/api/me/summary');
    const stats=document.querySelectorAll('#overviewView .stat-card');
    renderLeaveCard(stats[1],leaveBalance);renderPaydayCard(stats[3],payday);
    if(leaveBalance){document.getElementById('openingInput').value=leaveBalance.opening;document.getElementById('accruedInput').value=leaveBalance.accrued;document.getElementById('takenInput').value=leaveBalance.taken;calculateLeave()}
  }catch{}
}

// ---- Payroll & leave management: HR sets employee leave balances ----
function leaveAdminRow(entry){
  const roleNames={employee:'Employee',hr:'Human Resources',admin:'Administrator'};
  const row=document.createElement('form');row.className='leave-admin-row';
  const who=document.createElement('div');who.className='leave-admin-who';const name=document.createElement('strong');name.textContent=entry.name;const meta=document.createElement('span');
  const describe=balance=>`${roleNames[entry.role]||entry.role} · ${balance?`${formatDays(balance.remaining)} days remaining`:'not set yet'}${entry.salary?` · salary OMR ${entry.salary}`:''}`;
  meta.textContent=describe(entry.balance);who.append(name,meta);
  const field=(label,key)=>{const wrap=document.createElement('label');wrap.textContent=label;const input=document.createElement('input');input.type='number';input.min='0';input.max='1000';input.step='0.5';input.name=key;input.required=true;input.value=String(entry.balance?.[key]??0);wrap.append(input);return wrap};
  const save=document.createElement('button');save.type='submit';save.className='outline-button small';save.textContent='Save';
  row.append(who,field('Opening','opening'),field('Accrued','accrued'),field('Taken','taken'),save);
  row.addEventListener('submit',async event=>{
    event.preventDefault();save.disabled=true;
    const values=Object.fromEntries(['opening','accrued','taken'].map(key=>[key,Number(row.elements[key].value)]));
    try{const {balance}=await apiRequest(`/api/leave-balances/${entry.employeeId}`,{method:'PUT',body:values});meta.textContent=describe(balance);showToast(`Leave balance saved for ${entry.name}.`,'Leave balance updated')}
    catch(error){showToast(error.message)}finally{save.disabled=false}
  });
  return row;
}
async function loadLeaveAdmin(){
  const panel=document.getElementById('leaveAdminPanel');if(!panel)return;
  panel.style.display=isManagementUser()?'':'none';if(!isManagementUser())return;
  try{const {balances}=await apiRequest('/api/leave-balances');const list=panel.querySelector('.leave-admin-list');list.replaceChildren(...balances.filter(entry=>entry.employeeId!==currentUser.id).map(leaveAdminRow));if(!list.children.length)list.append(emptyState('No employees found.'))}
  catch(error){showToast(error.message)}
}

// ---- "Need help?" card: employees ask HR a policy question; HR opens the chat ----
function openHelp(){
  if(currentUser&&currentUser.role==='employee'){openModal();const button=document.querySelector('[data-request="Policy question"]');if(button)openRequestWizard(button)}
  else document.getElementById('startChatBtn')?.click();
}
const helpCard=document.getElementById('helpCard');
if(helpCard){helpCard.addEventListener('click',openHelp);helpCard.addEventListener('keydown',event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();openHelp()}})}

function refreshLive(){if(!currentUser)return;loadNotifications();loadSummary();loadPreferences();loadLeaveAdmin()}
setInterval(()=>{if(currentUser)loadNotifications()},60000);

applyRequestedChanges();
establishSession();
