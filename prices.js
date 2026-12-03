/* فيش بوك: أسعار الجملة في سوق العبور (وضع التجربة بس).
   الأسعار بتيجي كل يوم من موقع سوق العبور عن طريق دالة prices على السيرفر (ملف 016_fish_prices.sql).
   صاحب التطبيق يقدر يعدّل سعر أي سمكة أو اسمها أو يخفيها من لوحة المالك، والتعديل بيظهر عليه «معدّل من صاحب التطبيق».
   الملف ده بيتحمّل قبل السكريبت الكبير في index.html، وبيستخدم دواله ($ و esc و sbFetch و render و closeSheet) وقت التشغيل بس. */
(function () {
  const css = `
.prh{display:flex;justify-content:space-between;align-items:flex-start;gap:10px}
.prh h2{margin:0}
.prday{font-weight:800;color:var(--ink,#0B2A3F)}
.prwarn{background:#FFF4E0;border:1px solid #F1D29B;color:#6B4A0B;border-radius:14px;padding:10px 14px;font-size:13px;font-weight:700}
.prlist{display:flex;flex-direction:column;gap:0;padding:4px 16px}
.prrow{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:12px 0;border-bottom:1px solid var(--line)}
.prrow:last-child{border-bottom:0}
.prn{min-width:0}.prn strong{display:block;font-size:15px}
.prn .muted{font-size:12px}
.prv{text-align:left;white-space:nowrap;display:flex;flex-direction:column;align-items:flex-end;gap:2px}
.prv b{font-size:16px;direction:ltr;unicode-bidi:isolate}
.prw{font-size:11px;font-weight:800;background:#E8EEF3;color:#24465E;border-radius:6px;padding:1px 6px;margin-inline-start:6px}
.prt{font-size:12px;font-weight:700}
.prt.up{color:#A3360F}.prt.dn{color:#1E7A3A}.prt.eq{color:var(--muted)}
.pred{font-size:11px;font-weight:800;color:#6A3FA0}
.prgh{margin:6px 0 0;font-size:14px;color:var(--muted);padding:0 4px}
.prhid{opacity:.55}
.prfrm{display:flex;flex-direction:column;gap:10px}
.prfrm .two{display:flex;gap:8px}.prfrm .two label{flex:1}
.prfrm label.chk{flex-direction:row;align-items:center;justify-content:flex-start;gap:10px}
.prfrm label.chk input{width:24px;height:24px;min-height:0;flex:none;margin:0;padding:0}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  const P = window.PR = { st: 'new', day: null, prevDay: null, cur: [], prev: {}, edits: {}, grp: 'all', err: '' };
  const GROUPS = [['all', 'الكل'], ['sea', 'سمك بحر'], ['nile', 'نيلي ومزارع'], ['shell', 'جمبري وكابوريا وسبيط']];

  /* التقسيم بالاسم. أسماء السوق نفسها، مش أسماء الغردقة */
  function groupOf(name) {
    const n = String(name);
    if (/جمبر|كابوري|سبيط|كاليمار|سابيا|استاكوز|جندوفل|بلح البحر/.test(n)) return 'shell';
    if (/بلطى|بلطي|قراميط|شيلان|ثعابين|مبروك|بياض|مزارع|بحيره ناصر|بحيرة ناصر|بلدى/.test(n)) return 'nile';
    return 'sea';
  }
  const num = v => (v === null || v === undefined || v === '' ? null : Number(v));
  const fmt = v => { const n = Number(v); return Number.isInteger(n) ? String(n) : n.toFixed(1) };
  function dayName(d) {
    if (!d) return '';
    const x = new Date(d + 'T12:00:00');
    return (typeof WD !== 'undefined' ? WD[x.getDay()] + ' ' : '') + x.getDate() + ' ' + (typeof GM !== 'undefined' ? GM[x.getMonth()] : (x.getMonth() + 1));
  }
  function cairoToday() {
    try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date()) } catch (e) { return new Date().toISOString().slice(0, 10) }
  }
  const missing = e => e && (e.status === 404 || /42P01|PGRST205|PGRST106/.test(String(e.code)));

  async function load() {
    P.st = 'loading';
    try {
      const [rows, eds] = await Promise.all([
        sbFetch('/rest/v1/fish_prices?select=day,name,min,max,pack&order=day.desc,name&limit=400', { noAuth: true }),
        sbFetch('/rest/v1/fish_price_edits?select=*', { noAuth: true }),
      ]);
      const days = [...new Set((rows || []).map(r => r.day))];
      P.day = days[0] || null; P.prevDay = days[1] || null;
      P.cur = (rows || []).filter(r => r.day === P.day && groupOf(r.name) === 'sea');
      P.prev = {}; (rows || []).filter(r => r.day === P.prevDay).forEach(r => { P.prev[r.name] = r });
      P.edits = {}; (eds || []).forEach(e => { P.edits[e.name] = e });
      P.st = 'ok';
    } catch (e) { P.st = missing(e) ? 'none' : 'fail'; P.err = typeof srvErr === 'function' ? srvErr(e) : String(e.message || e) }
    if (typeof view !== 'undefined' && (view === 'prices' || view === 'manage')) { const m = $('#main'), top = m ? m.scrollTop : 0; render(); if (m) m.scrollTop = top }
  }
  window.pricesLoad = load;

  /* السمكة زي ما بتظهر للناس: تعديل صاحب التطبيق فوق سعر الموقع */
  function shown(r) {
    const e = P.edits[r.name] || {};
    const min = num(e.min) ?? Number(r.min), max = num(e.max) ?? Number(r.max);
    const edited = num(e.min) !== null || num(e.max) !== null || !!(e.show_name && e.show_name.trim());
    return { name: r.name, label: (e.show_name && e.show_name.trim()) || r.name, min: Math.min(min, max), max: Math.max(min, max), pack: r.pack || '', edited, hide: !!e.hide, note: e.note || '', grp: groupOf(r.name), raw: r };
  }
  /* الاتجاه بيتحسب من سعر الموقع في اليومين، مش من التعديل */
  function trend(r) {
    const p = P.prev[r.name]; if (!p) return '';
    const a = (Number(r.min) + Number(r.max)) / 2, b = (Number(p.min) + Number(p.max)) / 2;
    const since = 'عن ' + dayName(P.prevDay);
    if (Math.abs(a - b) < 0.5) return `<span class="prt eq">= زي ما هو ${since}</span>`;
    return a > b ? `<span class="prt up">↑ أغلى بـ${fmt(a - b)} ج ${since}</span>` : `<span class="prt dn">↓ أرخص بـ${fmt(b - a)} ج ${since}</span>`;
  }
  const priceHtml = f => `<b>${fmt(f.min)}${f.max !== f.min ? ' – ' + fmt(f.max) : ''}</b>`;

  function rowHtml(f, admin) {
    return `<div class="prrow${f.hide ? ' prhid' : ''}"><div class="prn"><strong>${esc(f.label)}</strong>
      ${f.edited ? '<span class="pred">معدّل من صاحب التطبيق</span> ' : ''}${f.note ? `<span class="muted">${esc(f.note)}</span>` : ''}
      ${admin ? `${f.hide ? '<span class="chip">مخفي عن الناس</span> ' : ''}<span class="muted">${esc(f.label !== f.name ? 'في الموقع: ' + f.name : '')}</span>` : ''}</div>
      <div class="prv"><div><span class="prw">جملة</span>${priceHtml(f)}</div><span class="muted">جنيه للكيلو</span>${admin ? '' : trend(f.raw)}
      ${admin ? `<button class="btn ghost sm" data-act="predit" data-n="${esc(f.name)}">عدّل</button>` : ''}</div></div>`;
  }

  const DAY_LINE = () => `<span class="prday">سعر جملة سوق العبور بالقاهرة يوم ${dayName(P.day)}</span>`;
  const RETAIL_NOTE = '<span class="muted">دي أسعار الجملة لسمك البحر في سوق العبور بالقاهرة. سعر القطاعي في المحلات وأسعار الغردقة أعلى من كده.</span>';

  function statusHtml() {
    if (P.st === 'new') { load(); return '<span class="muted">بنحمّل أسعار الجملة...</span>' }
    if (P.st === 'loading') return '<span class="muted">بنحمّل أسعار الجملة...</span>';
    if (P.st === 'none') return '<span class="muted">أسعار الجملة لسه متفعّلتش على السيرفر. شغّل ملف 016_fish_prices.sql من SQL Editor في Supabase، وبعدين انشر دالة prices.</span><button class="btn ghost" data-act="prload">جرّب تاني</button>';
    if (P.st === 'fail') return `<span class="err" role="alert">${esc(P.err)}</span><button class="btn ghost" data-act="prload">جرّب تاني</button>`;
    if (!P.day) return '<span class="muted">لسه مفيش أسعار متسجلة. أول ما السيرفر يجيبها من موقع سوق العبور هتظهر هنا.</span>';
    return '';
  }

  window.pricesView = function () {
    const s = statusHtml();
    const head = `<div class="sec"><div class="prh"><h2>أسعار سمك البحر النهارده${window.hq?window.hq('whole'):''}</h2>${P.st === 'ok' && P.day ? '<button class="btn ghost sm" data-act="prshare">ابعتها واتساب</button>' : ''}</div>`;
    if (s) return head + s + '</div>';
    const all = P.cur.map(shown).filter(f => !f.hide);
    const list = P.grp === 'all' ? all : all.filter(f => f.grp === P.grp);
    const age = Math.round((Date.parse(cairoToday()) - Date.parse(P.day)) / 864e5);
    const chips = '' && `<div class="fchips" role="group" aria-label="نوع السمك">${GROUPS.map(g => `<button class="fchip" data-act="prgrp" data-g="${g[0]}" aria-pressed="${P.grp === g[0]}">${g[1]}</button>`).join('')}</div>`;
    const body = true ? `<div class="card prlist">${all.map(f => rowHtml(f)).join('') || '<span class="muted">مفيش أصناف النهارده.</span>'}</div>` : P.grp === 'all'
      ? GROUPS.slice(1).map(g => { const xs = list.filter(f => f.grp === g[0]); return xs.length ? `<h3 class="prgh">${g[1]}</h3><div class="card prlist">${xs.map(f => rowHtml(f)).join('')}</div>` : '' }).join('')
      : `<div class="card prlist">${list.map(f => rowHtml(f)).join('') || '<span class="muted">مفيش أصناف هنا النهارده.</span>'}</div>`;
    return head + DAY_LINE() + RETAIL_NOTE
      + (age >= 2 ? `<div class="prwarn">موقع سوق العبور منزّلش أسعار جديدة من يوم ${dayName(P.day)}. دي آخر أسعار جملة متاحة.</div>` : '')
      + chips + '</div>' + body
      + `<div class="sec"><span class="muted">المصدر: موقع سوق العبور (oboormarket.org.eg)، المزاد الصباحي. السعر بالجنيه للكيلو، جملة.</span></div>`;
  };

  /* لوحة المالك: تعديل الأسعار */
  window.pricesAdminHtml = function () {
    const s = statusHtml();
    const head = '<div class="sec"><h2>أسعار جملة سمك البحر (سوق العبور)</h2>';
    if (s) return head + s + '</div>';
    const names = new Set(P.cur.map(r => r.name));
    const extra = Object.keys(P.edits).filter(n => !names.has(n)).map(n => ({ name: n, min: P.edits[n].min ?? 0, max: P.edits[n].max ?? 0, pack: '' }));
    const fs = P.cur.concat(extra).map(shown);
    const ne = fs.filter(f => f.edited).length, nh = fs.filter(f => f.hide).length;
    return head + `<span class="muted">${DAY_LINE()}. اللي بتعدّله بيظهر للناس مكان سعر الموقع ومكتوب عليه «معدّل من صاحب التطبيق». السمكة المخفية مش بتظهر خالص.</span>
      <div><span class="chip">${fs.length} صنف</span> <span class="chip">${ne} معدّل</span> <span class="chip">${nh} مخفي</span></div>
      <div class="card prlist">${fs.map(f => rowHtml(f, true)).join('')}</div></div>`;
  };

  function editSheet(name) {
    const r = P.cur.find(x => x.name === name) || { name, min: '', max: '' }, e = P.edits[name] || {};
    $('#sheet').innerHTML = `<h2>${esc(name)}</h2><span class="muted">سعر الموقع: جملة ${esc(fmt(r.min))} – ${esc(fmt(r.max))} جنيه للكيلو. سيب الخانة فاضية عشان يفضل سعر الموقع.</span>
      <div class="prfrm"><label>الاسم اللي يظهر للناس<input id="prName" maxlength="60" value="${esc(e.show_name || '')}" placeholder="${esc(name)}"></label>
      <div class="two"><label>أقل سعر جملة<input id="prMin" type="number" inputmode="decimal" min="0" step="1" value="${e.min ?? ''}" placeholder="${esc(fmt(r.min))}"></label>
      <label>أعلى سعر جملة<input id="prMax" type="number" inputmode="decimal" min="0" step="1" value="${e.max ?? ''}" placeholder="${esc(fmt(r.max))}"></label></div>
      <label>ملاحظة تظهر تحت الاسم<input id="prNote" maxlength="120" value="${esc(e.note || '')}"></label>
      <label class="chk"><input id="prHide" type="checkbox" ${e.hide ? 'checked' : ''}>اخفي السمكة دي عن الناس</label></div>
      <div class="err" id="prErr" role="alert"></div>
      <div class="rowbtns"><button class="btn" data-act="prsave" data-n="${esc(name)}">احفظ</button>${P.edits[name] ? `<button class="btn ghost" data-act="prreset" data-n="${esc(name)}">رجّع سعر الموقع</button>` : ''}<button class="btn ghost" type="button" data-act="close">رجوع</button></div>`;
    $('#ovl').hidden = false;
  }

  async function save(name, btn) {
    const v = id => $(id).value.trim();
    const mn = v('#prMin'), mx = v('#prMax');
    const body = { name, show_name: v('#prName') || null, min: mn === '' ? null : Number(mn), max: mx === '' ? null : Number(mx), note: v('#prNote'), hide: $('#prHide').checked, updated_at: new Date().toISOString() };
    if ((body.min !== null && !(body.min >= 0)) || (body.max !== null && !(body.max >= 0))) { $('#prErr').textContent = 'اكتب السعر رقم.'; return }
    btn.disabled = true;
    try {
      await sbFetch('/rest/v1/fish_price_edits?on_conflict=name', { method: 'POST', prefer: 'resolution=merge-duplicates,return=minimal', body });
      P.edits[name] = body; closeSheet(); const m = $('#main'), top = m.scrollTop; render(); m.scrollTop = top;
    } catch (e) { btn.disabled = false; $('#prErr').textContent = typeof srvErr === 'function' ? srvErr(e) : String(e.message) }
  }
  async function reset(name, btn) {
    btn.disabled = true;
    try {
      await sbFetch('/rest/v1/fish_price_edits?name=eq.' + encodeURIComponent(name), { method: 'DELETE', prefer: 'return=minimal' });
      delete P.edits[name]; closeSheet(); const m = $('#main'), top = m.scrollTop; render(); m.scrollTop = top;
    } catch (e) { btn.disabled = false; $('#prErr').textContent = typeof srvErr === 'function' ? srvErr(e) : String(e.message) }
  }

  function shareText() {
    const fs = P.cur.map(shown).filter(f => !f.hide);
    const lines = GROUPS.slice(1).map(g => { const xs = fs.filter(f => f.grp === g[0]); return xs.length ? g[1] + ':\n' + xs.map(f => `- ${f.label}: جملة ${fmt(f.min)}${f.max !== f.min ? '–' + fmt(f.max) : ''} ج${f.edited ? ' (معدّل من صاحب التطبيق)' : ''}`).join('\n') : '' }).filter(Boolean);
    return `أسعار جملة سمك البحر في سوق العبور بالقاهرة\nسعر جملة سوق العبور بالقاهرة يوم ${dayName(P.day)} (جنيه للكيلو)\n\n${lines.join('\n\n')}\n\nدي أسعار جملة. سعر القطاعي وأسعار الغردقة أعلى من كده.\nمن تطبيق فيش بوك`;
  }

  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('[data-act]'); if (!a) return;
    const act = a.dataset.act;
    if (act === 'prload') { P.st = 'new'; render() }
    else if (act === 'prgrp') { P.grp = a.dataset.g; const m = $('#main'), top = m.scrollTop; render(); m.scrollTop = top }
    else if (act === 'prshare') { if (P.day) window.open('https://wa.me/?text=' + encodeURIComponent(shareText()), '_blank', 'noopener') }
    else if (act === 'predit') { if (isAdmin()) editSheet(a.dataset.n) }
    else if (act === 'prsave') { if (isAdmin()) save(a.dataset.n, a) }
    else if (act === 'prreset') { if (isAdmin()) reset(a.dataset.n, a) }
  });
})();
