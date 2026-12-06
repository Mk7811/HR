// Arabic support: translates every interface text (static and dynamic) and restores English when switched back.
(() => {
  const dict = window.daleelArabic || {};
  const types = { 'Overtime calculation': 'حساب العمل الإضافي', 'Leave balance': 'طلب إجازة', 'Salary certificate': 'شهادة راتب', 'Policy question': 'سؤال عن السياسات' };
  const word = value => types[value] || dict[value] || value;
  const patterns = [
    [/^(\d+) total requests · View →$/, m => `${m[1]} طلبات · عرض ←`],
    [/^(\d+) requests? awaits? your review$/, m => `${m[1]} طلبات بانتظار مراجعتك`],
    [/^(\d+) guidelines$/, m => `${m[1]} بنود`],
    [/^In (\d+) days?$/, m => `بعد ${m[1]} يوم`],
    [/^· ([\d.,]+) taken$/, m => `· ${m[1]} مستخدم`],
    [/^accrued · ([\d.,]+) taken$/, m => `مكتسب · ${m[1]} مستخدم`],
    [/^([\d.,]+) days$/, m => `${m[1]} يوم`],
    [/^(.+) · Request #(\d+)$/, m => `${word(m[1])} · طلب رقم ${m[2]}`],
    [/^(.+) · request #(\d+) · submitted (.+)$/, m => `${word(m[1])} · طلب رقم ${m[2]} · أرسل ${m[3]}`],
    [/^(.+) · request #(\d+) · (Approved|Rejected)(?: on (.+?))?(?: by (.+))?$/, m => `${word(m[1])} · طلب رقم ${m[2]} · ${word(m[3])}${m[4] ? ` · ${m[4]}` : ''}${m[5] ? ` · بواسطة ${word(m[5])}` : ''}`],
    [/^(.+) \(request #(\d+)\) was (approved|rejected) by (.+)\.$/, m => `${word(m[1])} (طلب رقم ${m[2]}): ${m[3] === 'approved' ? 'مقبول' : 'مرفوض'} بواسطة ${word(m[4])}.`],
    [/^(\d+) requests? (?:is|are) waiting for your decision\.$/, m => `${m[1]} طلبات بانتظار قرارك.`],
    [/^Salaries will be paid on (\S+) \(in (\d+) days?\)\.$/, m => `تصرف الرواتب في ${m[1]} (بعد ${m[2]} يوم).`],
    [/^(.+) — version (\S+) is now approved\.$/, m => `${word(m[1])} — تم اعتماد الإصدار ${m[2]}.`],
    [/^(.+) request submitted for HR review\.$/, m => `تم إرسال طلب ${word(m[1])} للموارد البشرية.`],
    [/^(Employee|Human Resources|Administrator) · ([\d.,]+) days remaining(.*)$/, m => `${word(m[1])} · المتبقي ${m[2]} يوم${m[3].replace('salary', 'الراتب').replace('OMR', 'ر.ع')}`],
    [/^(Employee|Human Resources|Administrator) · not set yet(.*)$/, m => `${word(m[1])} · لم يحدد بعد${m[2].replace('salary', 'الراتب').replace('OMR', 'ر.ع')}`]
  ];
  patterns.push(
    [/^(Good morning|Good evening|صباح الخير|مساء الخير)[,،] (.+)$/, m => `${m[1]}، ${word(m[2])}`],
    [/^REQ-(\d+)$/, m => `طلب-${m[1]}`],
    [/^OMR ([\d.,]+)$/, m => `${m[1]} ر.ع`],
    [/^(.+) · (Pending review|Approved|Rejected) · (.+)$/, m => `${word(m[1])} · ${word(m[2])} · ${m[3]}`],
    [/^(Approved|Rejected|Pending review) · (.+)$/, m => `${word(m[1])} · ${m[2]}`],
    [/^#(\d+) · (.+?): (.+)$/, m => `#${m[1]} · ${word(m[2])}: ${m[3]}`]
  );
  patterns.push(
    [/^Request #(\d+) was deleted\.$/, m => `تم حذف الطلب رقم ${m[1]}.`],
    [/^Leave balance saved for (.+)\.$/, m => `تم حفظ رصيد إجازات ${word(m[1])}.`],
    [/^No results for "(.*)" in this section\.$/, m => `لا توجد نتائج لـ "${m[1]}" في هذا القسم.`]
  );
  function translate(text) {
    const key = text.trim();
    if (!key) return text;
    let out = types[key] && key !== 'Leave balance' ? types[key] : dict[key];
    if (!out) for (const [pattern, build] of patterns) { const m = key.match(pattern); if (m) { out = build(m); break; } }
    return out ? text.replace(key, () => out) : text;
  }
  const originals = new WeakMap();
  const isArabic = () => document.documentElement.lang === 'ar';
  function apply(store, key, current, write) {
    const saved = originals.get(store) || {};
    const entry = saved[key];
    if (isArabic()) {
      if (entry && entry.ar === current) return;
      const ar = translate(current);
      if (ar !== current) { saved[key] = { en: current, ar }; originals.set(store, saved); write(ar); }
    } else if (entry && entry.ar === current) { delete saved[key]; write(entry.en); }
  }
  function textNode(node) {
    if (node.parentElement?.closest('script,style,textarea,.no-translate')) return;
    apply(node, 'text', node.nodeValue, value => { node.nodeValue = value; });
  }
  function walk(root) {
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1) return;
    for (const el of [root, ...root.querySelectorAll('*')]) {
      for (const name of ['placeholder', 'aria-label']) if (el.hasAttribute(name)) apply(el, name, el.getAttribute(name), value => el.setAttribute(name, value));
      for (const child of el.childNodes) if (child.nodeType === 3) textNode(child);
    }
  }
  new MutationObserver(records => {
    if (records.some(r => r.type === 'attributes' && r.target === document.documentElement)) return walk(document.body);
    for (const record of records) {
      if (record.type === 'characterData') textNode(record.target);
      else if (record.type === 'childList') record.addedNodes.forEach(walk);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ['lang'] });
  walk(document.body);
  window.daleelT = text => isArabic() ? translate(text) : text;
  window.daleelEnglish = el => { const node = el.firstChild; const entry = node && originals.get(node)?.text; return (entry ? entry.en : el.textContent).trim(); };
})();
