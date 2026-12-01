const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'daleel-test-uploads-'));
process.env.PEOPLEFLOW_EMPLOYEE_PASSWORD='test-only-employee-password';
process.env.PEOPLEFLOW_HR_PASSWORD='test-only-hr-password';
process.env.PEOPLEFLOW_ADMIN_PASSWORD='test-only-admin-password';
process.env.PEOPLEFLOW_DB_FILE=':memory:';
process.env.PEOPLEFLOW_UPLOAD_DIR=uploadDir;
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp, db } = require('../server');

let server;
let base;
const tokens = {};

async function api(path, options={}) {
  const headers = {'Content-Type':'application/json', ...(options.token?{Authorization:`Bearer ${options.token}`}:{})};
  const response = await fetch(`${base}${path}`, {...options, headers, body: options.body===undefined?undefined:(typeof options.body==='string'?options.body:JSON.stringify(options.body))});
  const body = await response.json();
  return {status:response.status, body};
}
async function login(key,email,password){ const result=await api('/api/login',{method:'POST',body:{email,password}}); assert.equal(result.status,200); tokens[key]=result.body.token; }
async function createRequest(type,token=tokens.employee){ const created=await api('/api/requests',{method:'POST',token,body:{type,payload:{}}}); assert.equal(created.status,201); return created.body.request.id; }

test.before(async()=>{ server=createApp(); await new Promise(resolve=>server.listen(0,resolve)); base=`http://127.0.0.1:${server.address().port}`; await login('employee','ahmed@example.com','test-only-employee-password'); await login('hr','hr@example.com','test-only-hr-password'); await login('admin','admin@example.com','test-only-admin-password'); });
test.after(()=>{ server.close(); fs.rmSync(uploadDir,{recursive:true,force:true}); });

test('employee cannot view another employee salary', async()=>{
  const other=db.prepare("SELECT id FROM users WHERE email='hr@example.com'").get().id;
  const result=await api(`/api/employees/${other}/salary`,{token:tokens.employee});
  assert.equal(result.status,403);
});

test('employee cannot approve their own request and HR can approve it', async()=>{
  const created=await api('/api/requests',{method:'POST',token:tokens.employee,body:{type:'annual_leave',payload:{days:2}}});
  assert.equal(created.status,201);
  const own=await api(`/api/requests/${created.body.request.id}/approve`,{method:'POST',token:tokens.employee,body:{decision:'approved'}});
  assert.equal(own.status,403);
  const approved=await api(`/api/requests/${created.body.request.id}/approve`,{method:'POST',token:tokens.hr,body:{decision:'approved'}});
  assert.equal(approved.status,200);
  assert.equal(approved.body.request.status,'approved');
});

test('a decided request cannot be decided again (no 500, no reversal)', async()=>{
  const id=await createRequest('annual_leave');
  const rejected=await api(`/api/requests/${id}/approve`,{method:'POST',token:tokens.hr,body:{decision:'rejected'}});
  assert.equal(rejected.status,200);
  const sameApprover=await api(`/api/requests/${id}/approve`,{method:'POST',token:tokens.hr,body:{decision:'approved'}});
  assert.equal(sameApprover.status,409);
  const otherApprover=await api(`/api/requests/${id}/approve`,{method:'POST',token:tokens.admin,body:{decision:'approved'}});
  assert.equal(otherApprover.status,409);
  assert.equal(db.prepare('SELECT status FROM requests WHERE id=?').get(id).status,'rejected');
  const listed=(await api('/api/requests',{token:tokens.admin})).body.requests.find(r=>r.id===id);
  assert.equal(listed.decided_by,'Daleel HR'); assert.ok(listed.decided_at);
  const own=(await api('/api/requests',{token:tokens.employee})).body.requests.find(r=>r.id===id);
  assert.equal(own.status,'rejected'); assert.ok(own.decided_at);
});

test('only HR or Admin can delete requests, and deletion is audited', async()=>{
  const id=await createRequest('annual_leave');
  await api(`/api/requests/${id}/approve`,{method:'POST',token:tokens.hr,body:{decision:'approved'}});
  const denied=await api(`/api/requests/${id}`,{method:'DELETE',token:tokens.employee});
  assert.equal(denied.status,403);
  const deleted=await api(`/api/requests/${id}`,{method:'DELETE',token:tokens.hr});
  assert.equal(deleted.status,200);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM requests WHERE id=?').get(id).c,0);
  assert.equal(db.prepare('SELECT COUNT(*) c FROM approvals WHERE request_id=?').get(id).c,0);
  assert.equal(db.prepare("SELECT COUNT(*) c FROM audit_logs WHERE action='request_deleted' AND entity_id=?").get(id).c,1);
  const again=await api(`/api/requests/${id}`,{method:'DELETE',token:tokens.hr});
  assert.equal(again.status,404);
});

test('preferences are saved per user and validated', async()=>{
  const initial=await api('/api/preferences',{token:tokens.employee});
  assert.equal(initial.status,200); assert.deepEqual(initial.body.preferences,{policyNotifications:true,payslipReminder:true});
  const updated=await api('/api/preferences',{method:'PUT',token:tokens.employee,body:{payslipReminder:false}});
  assert.deepEqual(updated.body.preferences,{policyNotifications:true,payslipReminder:false});
  const hrView=await api('/api/preferences',{token:tokens.hr});
  assert.equal(hrView.body.preferences.payslipReminder,true,'preferences are per user');
  const bad=await api('/api/preferences',{method:'PUT',token:tokens.employee,body:{policyNotifications:'yes'}});
  assert.equal(bad.status,400);
  await api('/api/preferences',{method:'PUT',token:tokens.employee,body:{payslipReminder:true}});
});

test('notifications report decisions and policy updates, respect preferences, and can be marked read', async()=>{
  const id=await createRequest('Salary certificate');
  await api(`/api/requests/${id}/approve`,{method:'POST',token:tokens.hr,body:{decision:'approved'}});
  await api('/api/policies',{method:'POST',token:tokens.hr,body:{title:`Notify ${Date.now()}`,section:'QA',summary:'s',status:'approved',content:['rule']}});
  let result=await api('/api/notifications',{token:tokens.employee});
  assert.equal(result.status,200);
  assert.ok(result.body.notifications.some(n=>n.kind==='approved'&&n.message.includes(`#${id}`)));
  assert.ok(result.body.notifications.some(n=>n.kind==='policy'));
  assert.ok(result.body.unreadCount>0);
  await api('/api/preferences',{method:'PUT',token:tokens.employee,body:{policyNotifications:false}});
  result=await api('/api/notifications',{token:tokens.employee});
  assert.equal(result.body.notifications.some(n=>n.kind==='policy'),false);
  await api('/api/preferences',{method:'PUT',token:tokens.employee,body:{policyNotifications:true}});
  const read=await api('/api/notifications/read',{method:'POST',token:tokens.employee});
  assert.equal(read.status,200);
  result=await api('/api/notifications',{token:tokens.employee});
  assert.equal(result.body.unreadCount,0);
  const pendingId=await createRequest('Policy question');
  const hr=await api('/api/notifications',{token:tokens.hr});
  assert.ok(hr.body.notifications.some(n=>n.kind==='pending'));
  await api(`/api/requests/${pendingId}`,{method:'DELETE',token:tokens.hr});
});

test('leave balances: HR sets them, employees only read their own, approved annual leave is deducted', async()=>{
  const employeeId=db.prepare("SELECT id FROM users WHERE email='ahmed@example.com'").get().id;
  const hrId=db.prepare("SELECT id FROM users WHERE email='hr@example.com'").get().id;
  const denied=await api(`/api/leave-balances/${employeeId}`,{method:'PUT',token:tokens.employee,body:{opening:99,accrued:0,taken:0}});
  assert.equal(denied.status,403);
  const self=await api(`/api/leave-balances/${hrId}`,{method:'PUT',token:tokens.hr,body:{opening:99,accrued:0,taken:0}});
  assert.equal(self.status,403);
  const invalid=await api(`/api/leave-balances/${employeeId}`,{method:'PUT',token:tokens.hr,body:{opening:-1,accrued:0,taken:0}});
  assert.equal(invalid.status,400);
  const set=await api(`/api/leave-balances/${employeeId}`,{method:'PUT',token:tokens.hr,body:{opening:15,accrued:7.5,taken:4}});
  assert.equal(set.status,200); assert.equal(set.body.balance.remaining,18.5);
  const own=await api('/api/leave-balances',{token:tokens.employee});
  assert.equal(own.body.balances.length,1); assert.equal(own.body.balances[0].employeeId,employeeId);
  const created=await api('/api/requests',{method:'POST',token:tokens.employee,body:{type:'Leave balance',payload:{leaveType:'Annual leave',startDate:'2026-12-20',endDate:'2026-12-22'}}});
  await api(`/api/requests/${created.body.request.id}/approve`,{method:'POST',token:tokens.hr,body:{decision:'approved'}});
  const summary=await api('/api/me/summary',{token:tokens.employee});
  assert.equal(summary.body.leaveBalance.taken,7); assert.equal(summary.body.leaveBalance.remaining,15.5);
  const sick=await api('/api/requests',{method:'POST',token:tokens.employee,body:{type:'Leave balance',payload:{leaveType:'Sick leave',startDate:'2026-12-23',endDate:'2026-12-24'}}});
  await api(`/api/requests/${sick.body.request.id}/approve`,{method:'POST',token:tokens.hr,body:{decision:'approved'}});
  assert.equal((await api('/api/me/summary',{token:tokens.employee})).body.leaveBalance.taken,7,'only annual leave is deducted');
  assert.match(summary.body.payday.date,/^\d{4}-\d{2}-25$/); assert.ok(summary.body.payday.daysUntil>=0&&summary.body.payday.daysUntil<=31);
});

test('request creation validates type and payload', async()=>{
  const noType=await api('/api/requests',{method:'POST',token:tokens.employee,body:{type:42}});
  assert.equal(noType.status,400);
  const badPayload=await api('/api/requests',{method:'POST',token:tokens.employee,body:{type:'x',payload:'not-an-object'}});
  assert.equal(badPayload.status,400);
});

test('overtime cannot be treated as approved without recorded approval', async()=>{
  const result=await api('/api/calculations/overtime',{method:'POST',token:tokens.employee,body:{basicSalary:650,hours:6,multiplier:1.25,approvalRecorded:true}});
  assert.equal(result.status,409);
  const pendingId=await createRequest('Overtime calculation');
  const pending=await api('/api/calculations/overtime',{method:'POST',token:tokens.employee,body:{basicSalary:650,hours:6,multiplier:1.25,requestId:pendingId}});
  assert.equal(pending.status,409);
});

test('overtime approval must belong to the caller and be an overtime request', async()=>{
  const leaveId=await createRequest('annual_leave');
  await api(`/api/requests/${leaveId}/approve`,{method:'POST',token:tokens.hr,body:{decision:'approved'}});
  const wrongType=await api('/api/calculations/overtime',{method:'POST',token:tokens.employee,body:{basicSalary:650,hours:6,requestId:leaveId}});
  assert.equal(wrongType.status,409);
  const hrRequest=await createRequest('Overtime calculation',tokens.hr);
  await api(`/api/requests/${hrRequest}/approve`,{method:'POST',token:tokens.admin,body:{decision:'approved'}});
  const notOwn=await api('/api/calculations/overtime',{method:'POST',token:tokens.employee,body:{basicSalary:650,hours:6,requestId:hrRequest}});
  assert.equal(notOwn.status,409);
});

test('overtime rejects multipliers outside the policy set', async()=>{
  const result=await api('/api/calculations/overtime',{method:'POST',token:tokens.employee,body:{basicSalary:650,hours:6,multiplier:100}});
  assert.equal(result.status,400);
});

test('leave balance calculation returns calendar days', async()=>{
  const result=await api('/api/calculations/leave',{method:'POST',token:tokens.employee,body:{opening:15,accrued:7.5,taken:4}});
  assert.equal(result.status,200); assert.equal(result.body.remaining,18.5); assert.equal(result.body.unit,'calendar_days');
});

test('attendance calculation returns hours and late arrival', async()=>{
  const result=await api('/api/calculations/attendance',{method:'POST',token:tokens.employee,body:{clockIn:'08:30',clockOut:'17:00',breakMinutes:60,scheduledStart:'08:00'}});
  assert.equal(result.status,200); assert.equal(result.body.hours,7.5); assert.equal(result.body.late,true);
});

test('approved overtime calculation shows OMR steps', async()=>{
  const id=await createRequest('Overtime calculation');
  const approved=await api(`/api/requests/${id}/approve`,{method:'POST',token:tokens.hr,body:{decision:'approved'}});
  assert.equal(approved.status,200);
  const result=await api('/api/calculations/overtime',{method:'POST',token:tokens.employee,body:{basicSalary:650,hours:6,multiplier:1.25,category:'regular_day',requestId:id}});
  assert.equal(result.status,200); assert.equal(result.body.amountOMR,23.44); assert.equal(result.body.unit,'OMR'); assert.equal(result.body.steps.length,3);
});

test('HR and Admin can manage drafts, employees only see approved policies', async()=>{
  const title=`سياسة الاختبار bilingual policy ${Date.now()}`;
  const created=await api('/api/policies',{method:'POST',token:tokens.hr,body:{title,section:'Section QA',summary:'English and العربية',status:'draft',version:'0.1',content:['Draft content']}});
  assert.equal(created.status,201);
  const employeePolicies=await api('/api/policies',{token:tokens.employee});
  assert.equal(employeePolicies.status,200); assert.equal(employeePolicies.body.policies.some(p=>p.title===title),false);
  const hrPolicies=await api('/api/policies',{token:tokens.hr});
  assert.equal(hrPolicies.body.policies.some(p=>p.title===title),true);
  const approved=await api(`/api/policies/${created.body.policy.id}`,{method:'PATCH',token:tokens.admin,body:{status:'approved',version:'1.0',content:['Approved content','محتوى معتمد']}});
  assert.equal(approved.status,200); assert.equal(db.prepare('SELECT COUNT(*) AS count FROM knowledge_base_updates WHERE policy_id=?').get(created.body.policy.id).count,1);
});

test('a new draft does not hide the approved version from employees', async()=>{
  const title=`Draft-over-approved ${Date.now()}`;
  const created=await api('/api/policies',{method:'POST',token:tokens.hr,body:{title,section:'Section QA',summary:'s',status:'approved',version:'1.0',content:['Approved rule']}});
  assert.equal(created.status,201);
  const draft=await api(`/api/policies/${created.body.policy.id}`,{method:'PATCH',token:tokens.hr,body:{status:'draft',version:'2.0',content:['Unreviewed draft rule']}});
  assert.equal(draft.status,200);
  const employeeView=(await api('/api/policies',{token:tokens.employee})).body.policies.find(p=>p.title===title);
  assert.ok(employeeView,'employee should still see the approved version');
  assert.deepEqual(employeeView.content,['Approved rule']);
  assert.equal(employeeView.version,'1.0');
  const hrView=(await api('/api/policies',{token:tokens.hr})).body.policies.find(p=>p.title===title);
  assert.deepEqual(hrView.content,['Unreviewed draft rule']);
});

test('large Arabic payloads survive chunked transfer intact', async()=>{
  const rule='سياسة الموارد البشرية — قاعدة عربية طويلة '.repeat(4000);
  const created=await api('/api/policies',{method:'POST',token:tokens.hr,body:{title:`Arabic ${Date.now()}`,section:'QA',summary:'ع',status:'draft',content:[rule]}});
  assert.equal(created.status,201);
  assert.equal(created.body.policy.content[0],rule);
});

test('only HR and Admin can create policies and upload approved document types', async()=>{
  const denied=await api('/api/policies',{method:'POST',token:tokens.employee,body:{title:'Nope',section:'X',content:[]}});
  assert.equal(denied.status,403);
  const policy=db.prepare('SELECT id FROM policies LIMIT 1').get().id;
  const file=await api(`/api/policies/${policy}/files`,{method:'POST',token:tokens.hr,body:{filename:'policy.pdf',mimeType:'application/pdf',contentBase64:Buffer.from('%PDF-1.4 test').toString('base64')}});
  assert.equal(file.status,201);
  assert.equal(fs.readdirSync(uploadDir).length,1,'uploads go to the configured directory, not data/uploads');
  const bad=await api(`/api/policies/${policy}/files`,{method:'POST',token:tokens.hr,body:{filename:'secret.exe',mimeType:'application/octet-stream',contentBase64:Buffer.from('x').toString('base64')}});
  assert.equal(bad.status,400);
});

test('upload rejects non-string base64 content with 400', async()=>{
  const policy=db.prepare('SELECT id FROM policies LIMIT 1').get().id;
  const result=await api(`/api/policies/${policy}/files`,{method:'POST',token:tokens.hr,body:{filename:'policy.pdf',mimeType:'application/pdf',contentBase64:12345}});
  assert.equal(result.status,400);
});

test('policy content is protected and HR receives the latest visible version', async()=>{
  const anonymous=await api('/api/policies');
  assert.equal(anonymous.status,401);
  const result=await api('/api/policies',{token:tokens.hr});
  assert.equal(result.status,200);
  const salary=result.body.policies.find(policy=>policy.title==='Salary & Benefits Policy');
  assert.ok(salary);
  assert.ok(salary.content.length>0);
});

test('upload validation rejects mismatched types and unknown policies', async()=>{
  const policy=db.prepare('SELECT id FROM policies LIMIT 1').get().id;
  const mismatch=await api(`/api/policies/${policy}/files`,{method:'POST',token:tokens.hr,body:{filename:'policy.pdf',mimeType:'application/msword',contentBase64:Buffer.from('%PDF-1.4 test').toString('base64')}});
  assert.equal(mismatch.status,400);
  const missing=await api('/api/policies/999999/files',{method:'POST',token:tokens.hr,body:{filename:'policy.pdf',mimeType:'application/pdf',contentBase64:Buffer.from('%PDF-1.4 test').toString('base64')}});
  assert.equal(missing.status,404);
});

test('attendance rejects negative or excessive breaks', async()=>{
  const negative=await api('/api/calculations/attendance',{method:'POST',token:tokens.employee,body:{clockIn:'08:00',clockOut:'17:00',breakMinutes:-1,scheduledStart:'08:00'}});
  assert.equal(negative.status,400);
  const excessive=await api('/api/calculations/attendance',{method:'POST',token:tokens.employee,body:{clockIn:'08:00',clockOut:'09:00',breakMinutes:61,scheduledStart:'08:00'}});
  assert.equal(excessive.status,400);
});

test('static server only exposes public frontend files', async()=>{
  for (const blocked of ['/data/peopleflow.sqlite','/server.js','/package.json','/tests/security.test.js','/scripts/import-omani-law.js','/.venv/pyvenv.cfg','/Employee%20Policy%20Handbook.pdf','/%2e%2e/%2e%2e/windows/win.ini']) {
    const response=await fetch(`${base}${blocked}`);
    assert.equal(response.status,404,`${blocked} must not be served`);
  }
  for (const allowed of ['/','/app.js','/styles.css','/daleel-law.js']) {
    const response=await fetch(`${base}${allowed}`);
    assert.equal(response.status,200,`${allowed} should be served`);
    assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  }
  const html=await fetch(`${base}/`);
  assert.match(html.headers.get('content-security-policy')||'',/default-src 'self'/);
});

test('tokens stop working when the user no longer exists', async()=>{
  const { tokenFor } = require('../server');
  const ghost=tokenFor({id:999999,email:'ghost@example.com',role:'admin'});
  const result=await api('/api/session',{token:ghost});
  assert.equal(result.status,401);
});

test('repeated failed logins are rate limited', async()=>{
  let last;
  for (let i=0;i<11;i++) last=await api('/api/login',{method:'POST',body:{email:'nobody@example.com',password:'wrong'}});
  assert.equal(last.status,429);
});
