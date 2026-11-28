(function (root) {
  'use strict';
  const L = {};
  // ---------- calendar ----------
  function gregToJDN(y, m, d) {
    const a = Math.floor((14 - m) / 12), yy = y + 4800 - a, mm = m + 12 * a - 3;
    return d + Math.floor((153 * mm + 2) / 5) + 365 * yy + Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  }
  function jdnToGreg(j) {
    const a = j + 32044, b = Math.floor((4 * a + 3) / 146097), c = a - Math.floor(146097 * b / 4);
    const d = Math.floor((4 * c + 3) / 1461), e = c - Math.floor(1461 * d / 4), m = Math.floor((5 * e + 2) / 153);
    return { y: 100 * b + d - 4800 + Math.floor(m / 10), m: m + 3 - 12 * Math.floor(m / 10), d: e - Math.floor((153 * m + 2) / 5) + 1 };
  }
  const EPOCH = gregToJDN(2023, 9, 12) - (365 * 2015 + Math.floor(2016 / 4)); // Meskerem 1, 2016 EC
  const isLeap = y => y % 4 === 3;
  const daysInMonth = (y, m) => m < 13 ? 30 : (isLeap(y) ? 6 : 5);
  const yearStart = y => EPOCH + 365 * (y - 1) + Math.floor(y / 4);
  function ethToJDN(y, m, d) { return yearStart(y) + 30 * (m - 1) + d - 1; }
  function jdnToEth(j) {
    let y = Math.floor((j - EPOCH) / 365.25) + 1;
    while (yearStart(y + 1) <= j) y++;
    while (yearStart(y) > j) y--;
    const doy = j - yearStart(y);
    return { y, m: Math.floor(doy / 30) + 1, d: (doy % 30) + 1 };
  }
  const pad = n => String(n).padStart(2, '0');
  const isoToJDN = iso => { const [y, m, d] = iso.split('-').map(Number); return gregToJDN(y, m, d); };
  const jdnToIso = j => { const g = jdnToGreg(j); return g.y + '-' + pad(g.m) + '-' + pad(g.d); };
  const isoToEth = iso => jdnToEth(isoToJDN(iso));
  const ethToIso = (y, m, d) => jdnToIso(ethToJDN(y, m, d));
  function validEth(y, m, d) { return Number.isInteger(y) && m >= 1 && m <= 13 && d >= 1 && d <= daysInMonth(y, m); }
  const addDays = (iso, n) => jdnToIso(isoToJDN(iso) + n);
  function todayIso(now) { const t = now || new Date(); return t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate()); }
  Object.assign(L, { gregToJDN, jdnToGreg, ethToJDN, jdnToEth, isLeap, daysInMonth, isoToEth, ethToIso, validEth, addDays, todayIso, isoToJDN, jdnToIso });

  // ---------- time ----------
  function parseTime(s) {
    if (typeof s !== 'string') return null;
    s = s.trim();
    let m = /^(\d{1,2}):(\d{2})$/.exec(s) || /^(\d{2})(\d{2})$/.exec(s);
    if (!m) return null;
    const h = +m[1], mi = +m[2];
    if (h > 23 || mi > 59) return null;
    return h * 60 + mi;
  }
  const fmtTime = min => pad(Math.floor(min / 60)) + ':' + pad(min % 60);
  const fmt12 = min => { const h = Math.floor(min / 60) % 24, m = min % 60; return ((h % 12) || 12) + ':' + pad(m) + ' ' + (h < 12 ? 'AM' : 'PM'); }; // report clock: 12-hour with AM/PM
  // Ethiopian local clock: the day starts at sunrise, so 06:00 international = 12:00. 7 AM = 1:00, noon = 6:00, 6 PM = 12:00 (night), midnight = 6:00 (night)
  const ETH_LBL = { am: ['ጠዋት', 'ረፋድ', 'ቀን', 'ከሰአት', 'ምሽት', 'ሌሊት'], en: ['Morning', 'Late morning', 'Day', 'Afternoon', 'Evening', 'Night'] };
  // 06-08 morning, 09-11 late morning, 12-15 day, 16-17 afternoon, 18-23 evening, 00-05 night (international hours)
  const ethPart = h => h >= 6 && h < 9 ? 0 : h >= 9 && h < 12 ? 1 : h >= 12 && h < 16 ? 2 : h >= 16 && h < 18 ? 3 : h >= 18 ? 4 : 5;
  const fmtEth = (min, lang) => { const h = Math.floor(min / 60) % 24, m = min % 60; const e = ((h - 6) % 12 + 12) % 12 || 12; return e + ':' + pad(m) + ' ' + (ETH_LBL[lang] || ETH_LBL.en)[ethPart(h)]; };
  // Ethiopian clock entry: hour 1-12 + day/night half -> minutes since midnight (06:00 = 12:00 day, 18:00 = 12:00 night)
  const fromEth = (h, m, half) => { if (!(h >= 1 && h <= 12) || !(m >= 0 && m <= 59) || (half !== 'd' && half !== 'n')) return null; return ((6 + (h % 12) + (half === 'n' ? 12 : 0)) % 24) * 60 + m; };
  const toEth = min => { const H = Math.floor(min / 60) % 24; return { h: ((H - 6) % 12 + 12) % 12 || 12, m: min % 60, half: H >= 6 && H < 18 ? 'd' : 'n' }; };
  const grossMin = (s, e) => (e > s ? e - s : e + 1440 - s); // equal => 24h; callers block end==start
  const fmtHM = min => { min = Math.round(min); return String(Math.floor(min / 60)).padStart(2, '0') + ':' + String(min % 60).padStart(2, '0'); }; // minutes -> hh:mm (hours may exceed 24 in totals)
  const fmtH = min => (Math.round(min / 6) / 10).toFixed(1); // minutes -> hours, 1 decimal
  const hoursToMin = h => Math.round(h * 60);
  function parseHours(s) {
    if (typeof s === 'number') return isFinite(s) && s >= 0 ? s : null;
    s = String(s == null ? '' : s).trim().replace(',', '.');
    if (s === '') return 0;
    if (!/^\d+(\.\d+)?$/.test(s)) return null;
    return parseFloat(s);
  }
  Object.assign(L, { parseTime, fmtTime, fmt12, fmtEth, fromEth, toEth, grossMin, fmtH, fmtHM, hoursToMin, parseHours });

  // ---------- intervals / validation ----------
  function interval(iso, startMin, endMin) {
    const s = isoToJDN(iso) * 1440 + startMin;
    return [s, s + grossMin(startMin, endMin)];
  }
  function overlapping(state, e, ignoreId) {
    const [s, en] = interval(e.date, e.startMin, e.endMin);
    return state.logs.filter(l => l.machineId === e.machineId && l.id !== ignoreId).filter(l => {
      const [s2, e2] = interval(l.date, l.startMin, l.endMin);
      return s < e2 && s2 < en;
    });
  }
  // e: {siteId,machineId,date,startMin,endMin,idleMin,mStart,mEnd}; returns {blocks:[{code,...}],warns:[...]}
  function validate(state, e, ignoreId) {
    const blocks = [], warns = [], st = state.settings;
    if (!e.siteId) blocks.push({ code: 'noSite' });
    if (!e.machineId) blocks.push({ code: 'noMachine' });
    if (!e.date) blocks.push({ code: 'noDate' });
    if (e.startMin == null) blocks.push({ code: 'badStart' });
    if (e.endMin == null) blocks.push({ code: 'badEnd' });
    if (e.idleMin == null || e.idleMin < 0) blocks.push({ code: 'badIdle' });
    if (Array.isArray(e.stops) && e.stops.some(x => !x.code || !(x.min > 0) || (x.code === '7' && !String(x.text || '').trim()))) blocks.push({ code: 'badStop' });
    if (!blocks.length && isMonthClosed(state, e.siteId, e.date)) blocks.push({ code: 'monthClosed' });
    if (blocks.length) return { blocks, warns };
    if (e.startMin === e.endMin) { blocks.push({ code: 'sameTime' }); return { blocks, warns }; }
    const g = grossMin(e.startMin, e.endMin);
    if (e.idleMin > g) blocks.push({ code: 'idleTooBig', gross: g, idle: e.idleMin });
    const ov = overlapping(state, e, ignoreId);
    ov.forEach(l => blocks.push({ code: 'overlap', siteId: l.siteId, date: l.date, startMin: l.startMin, endMin: l.endMin }));
    if (e.personId) {
      const [ps, pe] = interval(e.date, e.startMin, e.endMin);
      state.logs.filter(l => l.personId === e.personId && l.machineId !== e.machineId && l.id !== ignoreId).forEach(l => {
        const [s2, e2] = interval(l.date, l.startMin, l.endMin);
        if (ps < e2 && s2 < pe) blocks.push({ code: 'personOverlap', machineId: l.machineId, date: l.date, startMin: l.startMin, endMin: l.endMin });
      });
    } else warns.push({ code: 'noPersonW' });
    const useMeter = st.useMeter && machineById(state, e.machineId) && machineById(state, e.machineId).meter;
    if (useMeter && (e.mStart != null || e.mEnd != null)) {
      if (e.mStart == null || e.mEnd == null) blocks.push({ code: 'meterIncomplete' });
      else if (e.mEnd < e.mStart) blocks.push({ code: 'meterBackwards' });
      else if (Math.abs((e.mEnd - e.mStart) * 60 - g) > st.meterTol * 60) warns.push({ code: 'meterDiff', meter: e.mEnd - e.mStart, gross: g });
    }
    if (g > st.maxGross * 60) warns.push({ code: 'longShift', gross: g });
    if (!isAssigned(state, e.machineId, e.siteId, e.date)) warns.push({ code: 'notAssigned' });
    return { blocks, warns };
  }
  Object.assign(L, { interval, overlapping, validate });

  // ---------- data helpers ----------
  const machineById = (s, id) => s.machines.find(x => x.id === id);
  const personById = (s, id) => s.people.find(x => x.id === id);
  const siteById = (s, id) => s.sites.find(x => x.id === id);
  const uid = p => p + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  function isAssigned(s, machineId, siteId, iso) {
    return s.assigns.some(a => a.machineId === machineId && a.siteId === siteId && a.from <= iso && (!a.to || a.to >= iso));
  }
  function activeMachines(s, siteId, iso) {
    return s.machines.filter(m => !m.retired && isAssigned(s, m.id, siteId, iso));
  }
  // an assignment of this machine at ANOTHER site that is still running on/after fromIso (a machine can only be at one site)
  function conflictAssign(s, machineId, siteId, fromIso) {
    return s.assigns.find(a => a.machineId === machineId && a.siteId !== siteId && (!a.to || a.to >= fromIso)) || null;
  }
  function addToSite(s, machineId, siteId, fromIso) {
    if (isAssigned(s, machineId, siteId, fromIso)) return false;
    if (conflictAssign(s, machineId, siteId, fromIso)) return false;
    s.assigns.push({ id: uid('a'), siteId, machineId, from: fromIso, to: null });
    return true;
  }
  function removeFromSite(s, machineId, siteId, lastIso) {
    // assignments that start after lastIso vanish completely (e.g. moved twice on the same day); running ones end on lastIso
    s.assigns = s.assigns.filter(a => !(a.machineId === machineId && a.siteId === siteId && a.from > lastIso));
    s.assigns.forEach(a => { if (a.machineId === machineId && a.siteId === siteId && (!a.to || a.to > lastIso) && a.from <= lastIso) a.to = lastIso; });
  }
  function moveMachine(s, machineId, fromSite, toSite, moveIso) {
    removeFromSite(s, machineId, fromSite, addDays(moveIso, -1));
    addToSite(s, machineId, toSite, moveIso);
  }
  function missingLogs(s, siteId, iso) {
    return activeMachines(s, siteId, iso).filter(m => !hasEntry(s, siteId, m.id, iso));
  }
  Object.assign(L, { machineById, personById, siteById, uid, isAssigned, activeMachines, addToSite, removeFromSite, moveMachine, missingLogs, conflictAssign });

  // ---------- person assignments ----------
  const INF = '9999-12-31';
  function cutPA(s, pred, from, to) {
    const cTo = to || INF, res = [];
    s.pa.forEach(a => {
      const aTo = a.to || INF;
      if (!pred(a) || aTo < from || a.from > cTo) { res.push(a); return; }
      if (a.from < from) res.push(Object.assign({}, a, { to: addDays(from, -1) }));
      if (aTo > cTo) res.push(Object.assign({}, a, { id: uid('pa'), from: addDays(cTo, 1) }));
    });
    s.pa = res;
  }
  function assignPerson(s, machineId, personId, from, to) {
    cutPA(s, a => a.machineId === machineId, from, to);
    cutPA(s, a => a.personId === personId, from, to);
    s.pa.push({ id: uid('pa'), machineId, personId, from, to: to || null });
  }
  function leaveCompany(s, personId, date) {
    cutPA(s, a => a.personId === personId, date, null);
    const p = personById(s, personId); if (p) p.left = date;
  }
  function personFor(s, machineId, iso) {
    const a = s.pa.find(x => x.machineId === machineId && x.from <= iso && (!x.to || x.to >= iso));
    if (!a) return null;
    const p = personById(s, a.personId);
    return !p || (p.left && p.left <= iso) ? null : a.personId;
  }
  function missingInMonth(s, siteId, y, m, lastIso) {
    const [a, b] = monthRange(y, m); const end = lastIso && lastIso < b ? lastIso : b; const res = [];
    s.machines.forEach(mc => {
      if (mc.retired) return; const days = [];
      for (let d = a; d <= end; d = addDays(d, 1))
        if (isAssigned(s, mc.id, siteId, d) && !hasEntry(s, siteId, mc.id, d)) days.push(d);
      if (days.length) res.push({ machineId: mc.id, days });
    });
    return res;
  }
  const overlapPA = (a, b) => a.from <= (b.to || INF) && b.from <= (a.to || INF);
  function personBusy(s, personId, from, to, exceptMachineId) {
    const f = { from, to: to || null };
    return s.pa.filter(a => a.personId === personId && a.machineId !== exceptMachineId && overlapPA(a, f));
  }
  function resolveConflicts(s) {
    const dropped = [], keep = [], by = {};
    s.pa.forEach(a => (by[a.personId] = by[a.personId] || []).push(a));
    Object.values(by).forEach(list => {
      list.sort((x, y) => y.from.localeCompare(x.from));
      const kept = [];
      list.forEach(a => { if (kept.some(k => k.machineId !== a.machineId && overlapPA(k, a))) dropped.push(a); else kept.push(a); });
      kept.forEach(k => keep.push(k));
    });
    s.pa = keep; return dropped;
  }
  Object.assign(L, { personBusy, resolveConflicts, cutPA, assignPerson, leaveCompany, personFor, missingInMonth });

  // ---------- logs ----------
  function saveLog(s, e, by, existingId) {
    const v = validate(s, e, existingId);
    if (v.blocks.length) return { ok: false, v };
    const g = grossMin(e.startMin, e.endMin);
    if (Array.isArray(e.stops)) { e = Object.assign({}, e, { idleMin: e.stops.reduce((t, x) => t + x.min, 0), stop: e.stops.length ? e.stops[0].code : '' }); }
    const rec = Object.assign({}, e, { grossMin: g, netMin: g - e.idleMin });
    // a real log replaces a 'no work today' mark for the same equipment, site and day
    if ((s.nowork || []).length) s.nowork = s.nowork.filter(n => !(n.siteId === e.siteId && n.machineId === e.machineId && n.date === e.date));
    const now = new Date().toISOString();
    if (existingId) {
      const i = s.logs.findIndex(l => l.id === existingId);
      const before = s.logs[i];
      if (isMonthClosed(s, before.siteId, before.date)) return { ok: false, v: { blocks: [{ code: 'monthClosed' }], warns: [] } };
      s.logs[i] = Object.assign({}, rec, { id: existingId, by: before.by, ts: before.ts });
      s.history.push({ ts: now, by, action: 'edit', logId: existingId, before: summary(before), after: summary(s.logs[i]) });
    } else {
      rec.id = uid('l'); rec.by = by; rec.ts = now; s.logs.push(rec);
      s.history.push({ ts: now, by, action: 'add', logId: rec.id, after: summary(rec) });
    }
    return { ok: true, v, id: existingId || rec.id };
  }
  function deleteLog(s, id, by) {
    const i = s.logs.findIndex(l => l.id === id); if (i < 0) return false;
    if (isMonthClosed(s, s.logs[i].siteId, s.logs[i].date)) return false;
    s.history.push({ ts: new Date().toISOString(), by, action: 'delete', logId: id, before: summary(s.logs[i]) });
    s.logs.splice(i, 1); return true;
  }
  const summary = l => ({ siteId: l.siteId, machineId: l.machineId, personId: l.personId, date: l.date, start: fmtTime(l.startMin), end: fmtTime(l.endMin), idle: l.idleMin, gross: l.grossMin, net: l.netMin });
  Object.assign(L, { saveLog, deleteLog });

  // ---------- fuel ----------
  function addFuel(s, e, by) {
    s.fuel = s.fuel || [];
    if (!e.siteId || !e.machineId || !e.date) return { ok: false, code: 'noMachine' };
    if (!(e.litres > 0)) return { ok: false, code: 'badLitres' };
    if (isMonthClosed(s, e.siteId, e.date)) return { ok: false, code: 'monthClosed' };
    if (e.litres > 10000) return { ok: false, code: 'tooMuch' };
    const rec = Object.assign({ id: uid('f'), by, ts: new Date().toISOString() }, e);
    s.fuel.push(rec);
    s.history.push({ ts: rec.ts, by, action: 'fuelAdd', logId: rec.id, after: { machineId: e.machineId, date: e.date, litres: e.litres } });
    return { ok: true, id: rec.id };
  }
  function deleteFuel(s, id, by) {
    s.fuel = s.fuel || []; const i = s.fuel.findIndex(f => f.id === id); if (i < 0) return false;
    const f = s.fuel[i]; if (isMonthClosed(s, f.siteId, f.date)) return false; s.history.push({ ts: new Date().toISOString(), by, action: 'fuelDel', logId: id, before: { machineId: f.machineId, date: f.date, litres: f.litres } });
    s.fuel.splice(i, 1); return true;
  }
  function fuelReport(s, siteId, y, m) {
    const [a, b] = monthRange(y, m), by = {};
    (s.fuel || []).filter(f => f.siteId === siteId && f.date >= a && f.date <= b).forEach(f => { by[f.machineId] = (by[f.machineId] || 0) + f.litres; });
    return Object.keys(by).map(id => ({ machineId: id, litres: Math.round(by[id] * 100) / 100 })).sort((p, q) => machineById(s, p.machineId).code.localeCompare(machineById(s, q.machineId).code));
  }
  // entries of this equipment at this site on/after iso (they would be left without an assignment if it left on iso-1)
  function entriesAfter(s, machineId, siteId, iso) { return s.logs.filter(l => l.machineId === machineId && l.siteId === siteId && l.date >= iso).sort((x, y) => x.date < y.date ? -1 : 1); }
  function entriesBefore(s, machineId, siteId, iso) { return s.logs.filter(l => l.machineId === machineId && l.siteId === siteId && l.date < iso).sort((x, y) => x.date < y.date ? -1 : 1); }
  function setAssignFrom(s, assignId, iso) {
    const a = s.assigns.find(x => x.id === assignId); if (!a || (a.to && iso > a.to)) return false; a.from = iso; return true;
  }
  Object.assign(L, { addFuel, deleteFuel, fuelReport, setAssignFrom, entriesAfter, entriesBefore });

  // ---------- no-work days, closing day / month, fuel on the hour screen ----------
  function hasEntry(s, siteId, machineId, iso) {
    return s.logs.some(l => l.siteId === siteId && l.machineId === machineId && l.date === iso) ||
      (s.nowork || []).some(n => n.siteId === siteId && n.machineId === machineId && n.date === iso);
  }
  function noWorkFor(s, siteId, machineId, iso) {
    return (s.nowork || []).find(n => n.siteId === siteId && n.machineId === machineId && n.date === iso) || null;
  }
  function isMonthClosed(s, siteId, iso) {
    if (!iso || !(s.closedMonths || []).length) return false;
    const e = isoToEth(iso);
    return s.closedMonths.some(c => c.siteId === siteId && c.y === e.y && c.m === e.m);
  }
  function setNoWork(s, siteId, machineId, iso, code, by, text) {
    s.nowork = s.nowork || [];
    if (!code || (String(code) === '7' && !String(text || '').trim())) return { ok: false, code: 'noReasonPick' };
    if (isMonthClosed(s, siteId, iso)) return { ok: false, code: 'monthClosed' };
    if (s.logs.some(l => l.siteId === siteId && l.machineId === machineId && l.date === iso)) return { ok: false, code: 'hasLog' };
    s.nowork = s.nowork.filter(n => !(n.siteId === siteId && n.machineId === machineId && n.date === iso));
    s.nowork.push({ id: uid('n'), siteId, machineId, date: iso, code: String(code), text: String(code) === '7' ? String(text).trim() : '', by, ts: new Date().toISOString() });
    s.history.push({ ts: new Date().toISOString(), by, action: 'noWork', logId: machineId, after: { machineId, date: iso, code: String(code) } });
    return { ok: true };
  }
  function clearNoWork(s, siteId, machineId, iso, by) {
    s.nowork = s.nowork || [];
    if (isMonthClosed(s, siteId, iso)) return false;
    const n = s.nowork.length; s.nowork = s.nowork.filter(x => !(x.siteId === siteId && x.machineId === machineId && x.date === iso));
    return s.nowork.length < n;
  }
  function isDayClosed(s, siteId, iso) { return (s.closedDays || []).some(c => c.siteId === siteId && c.date === iso); }
  function closeDay(s, siteId, iso, by) {
    s.closedDays = s.closedDays || [];
    const missing = missingLogs(s, siteId, iso);
    if (missing.length) return { ok: false, missing };
    if (!isDayClosed(s, siteId, iso)) s.closedDays.push({ siteId, date: iso, by, ts: new Date().toISOString() });
    return { ok: true };
  }
  function reopenDay(s, siteId, iso) { s.closedDays = (s.closedDays || []).filter(c => !(c.siteId === siteId && c.date === iso)); }
  function closeMonth(s, siteId, y, m, by, todayIso) {
    s.closedMonths = s.closedMonths || [];
    const [, b] = monthRange(y, m); const last = todayIso && todayIso < b ? todayIso : b;
    const miss = missingInMonth(s, siteId, y, m, last);
    if (miss.length) return { ok: false, missing: miss };
    if (!s.closedMonths.some(c => c.siteId === siteId && c.y === y && c.m === m)) {
      s.closedMonths.push({ siteId, y, m, by, ts: new Date().toISOString() });
      s.history.push({ ts: new Date().toISOString(), by, action: 'monthClose', logId: siteId, after: { siteId, y, m } });
    }
    return { ok: true };
  }
  function reopenMonth(s, siteId, y, m, by, reason) {
    reason = String(reason || '').trim(); if (!reason) return { ok: false, code: 'reasonNeeded' };
    s.closedMonths = (s.closedMonths || []).filter(c => !(c.siteId === siteId && c.y === y && c.m === m));
    s.history.push({ ts: new Date().toISOString(), by, action: 'monthReopen', logId: siteId, after: { siteId, y, m, reason } });
    return { ok: true };
  }
  // fuel fills typed beside the hours: make the day's fuel records equal to `list` (litres)
  function setDayFuel(s, siteId, machineId, iso, list, by) {
    s.fuel = s.fuel || [];
    if (isMonthClosed(s, siteId, iso)) return { ok: false, code: 'monthClosed' };
    const want = list.filter(x => x > 0).slice();
    const have = s.fuel.filter(f => f.siteId === siteId && f.machineId === machineId && f.date === iso);
    const toDel = [];
    have.forEach(f => { const i = want.indexOf(f.litres); if (i >= 0) want.splice(i, 1); else toDel.push(f); });
    toDel.forEach(f => deleteFuel(s, f.id, by));
    for (const l of want) { const r = addFuel(s, { siteId, machineId, date: iso, litres: l }, by); if (!r.ok) return r; }
    return { ok: true };
  }
  function dayFuel(s, siteId, machineId, iso) {
    return (s.fuel || []).filter(f => f.siteId === siteId && f.machineId === machineId && f.date === iso).map(f => f.litres);
  }
  // own average litres per net hour for a machine (all sites), days with both fuel and hours; optionally skipping one date
  function fuelRate(s, machineId, skipIso) {
    const days = {};
    s.logs.filter(l => l.machineId === machineId && l.date !== skipIso).forEach(l => { days[l.date] = (days[l.date] || 0) + l.netMin; });
    let lit = 0, min = 0, n = 0;
    Object.keys(days).forEach(d => {
      const f = (s.fuel || []).filter(x => x.machineId === machineId && x.date === d).reduce((t, x) => t + x.litres, 0);
      if (f > 0 && days[d] > 0) { lit += f; min += days[d]; n++; }
    });
    return n ? { n, lph: lit / (min / 60) } : { n: 0, lph: 0 };
  }
  Object.assign(L, { hasEntry, noWorkFor, isMonthClosed, setNoWork, clearNoWork, isDayClosed, closeDay, reopenDay, closeMonth, reopenMonth, setDayFuel, dayFuel, fuelRate });

  // availability, use of availability and utilisation per machine for a month at a site
  function machineSummary(s, siteId, y, m) {
    const [a, b] = monthRange(y, m); const schedDef = Math.round((s.settings.schedH || 10) * 60);
    const ids = {};
    s.logs.filter(l => l.siteId === siteId && l.date >= a && l.date <= b).forEach(l => { ids[l.machineId] = 1; });
    (s.nowork || []).filter(n => n.siteId === siteId && n.date >= a && n.date <= b).forEach(n => { ids[n.machineId] = 1; });
    const out = [];
    Object.keys(ids).forEach(mid => {
      let days = 0, sched = 0, worked = 0, maint = 0, noOp = 0;
      for (let d = a; d <= b; d = addDays(d, 1)) {
        const ls = s.logs.filter(l => l.siteId === siteId && l.machineId === mid && l.date === d);
        const nw = noWorkFor(s, siteId, mid, d);
        if (!ls.length && !nw) continue;
        if (!ls.length && nw.code === '9') continue;           // holiday / day off: not scheduled
        days++;
        if (!ls.length) { sched += schedDef; if (nw.code === '1' || nw.code === '10') maint += schedDef; continue; }
        const gross = ls.reduce((t, l) => t + l.grossMin, 0);
        sched += Math.max(schedDef, gross); worked += ls.reduce((t, l) => t + l.netMin, 0);
        maint += stopsByReason(ls).filter(x => x.code === '1' || x.code === '10').reduce((t, x) => t + x.min, 0);
      }
      const fuel = (s.fuel || []).filter(f => f.siteId === siteId && f.machineId === mid && f.date >= a && f.date <= b).reduce((t, f) => t + f.litres, 0);
      const avail = sched - maint;
      out.push({ machineId: mid, days, sched, worked, maint, standby: Math.max(0, sched - worked - maint),
        pa: sched ? avail / sched : null, ua: avail > 0 ? worked / avail : null, util: sched ? worked / sched : null,
        litres: Math.round(fuel * 100) / 100, lph: worked > 0 && fuel > 0 ? fuel / (worked / 60) : null });
    });
    return out.filter(x => x.sched > 0).sort((p, q) => machineById(s, p.machineId).code.localeCompare(machineById(s, q.machineId).code));
  }
  Object.assign(L, { machineSummary });

  // ---------- report ----------
  function monthRange(y, m) { return [ethToIso(y, m, 1), ethToIso(y, m, daysInMonth(y, m))]; }
  function monthReport(s, siteId, y, m, only) { const [a, b] = monthRange(y, m); return rangeReport(s, siteId, a, b, only); }
  function rangeReport(s, siteId, a, b, only) {
    const rows = s.logs.filter(l => l.siteId === siteId && l.date >= a && l.date <= b && (!only || only.includes(l.machineId)))
      .sort((p, q) => (machineById(s, p.machineId).code.localeCompare(machineById(s, q.machineId).code)) || p.date.localeCompare(q.date) || p.startMin - q.startMin);
    const groups = [];
    rows.forEach(l => {
      let g = groups.find(x => x.machineId === l.machineId);
      if (!g) { g = { machineId: l.machineId, rows: [], gross: 0, idle: 0, net: 0 }; groups.push(g); }
      g.rows.push(l); g.gross += l.grossMin; g.idle += l.idleMin; g.net += l.netMin;
    });
    // fuel: shown once per equipment and day (on the first entry of that day); subtotal = all fuel of that equipment at this site in the month
    groups.forEach(g => {
      const seen = {}; g.fuel = 0;
      g.rows = g.rows.map(l => { let f = null; if (!seen[l.date]) { seen[l.date] = 1; f = Math.round((s.fuel || []).filter(x => x.siteId === siteId && x.machineId === g.machineId && x.date === l.date).reduce((t, x) => t + x.litres, 0) * 100) / 100; } return Object.assign({}, l, { fuelDay: f }); });
      g.fuel = Math.round((s.fuel || []).filter(x => x.siteId === siteId && x.machineId === g.machineId && x.date >= a && x.date <= b).reduce((t, x) => t + x.litres, 0) * 100) / 100;
    });
    const total = groups.reduce((t, g) => ({ gross: t.gross + g.gross, idle: t.idle + g.idle, net: t.net + g.net, fuel: Math.round((t.fuel + g.fuel) * 100) / 100 }), { gross: 0, idle: 0, net: 0, fuel: 0 });
    const byReason = stopsByReason(rows);
    return { groups, total, byReason, from: a, to: b };
  }
  // totals of stop time per reason code ('' = no reason given)
  function stopsByReason(rows) {
    const m = {};
    rows.forEach(l => {
      const list = Array.isArray(l.stops) ? l.stops : (l.idleMin > 0 ? [{ code: l.stop || '', min: l.idleMin }] : []);
      list.forEach(x => { const tx = x.code === '7' ? String(x.text || '').trim() : ''; const k = (x.code || '') + '|' + tx; m[k] = m[k] || { code: x.code || '', text: tx, min: 0 }; m[k].min += x.min; });
    });
    return Object.keys(m).sort().map(k => m[k]);
  }
  function csvCell(v) { v = String(v == null ? '' : v); return /[",\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
  function reportCsv(s, siteId, y, m, names, only) { const [a, b] = monthRange(y, m); return rangeCsv(s, siteId, a, b, names, only); }
  function rangeCsv(s, siteId, a, b, names, only) {
    const r = rangeReport(s, siteId, a, b, only), fx = v => (v == null || v === 0) ? '' : v;
    const out = [['Date', 'Equipment', 'Operator/Driver', 'Start', 'End', 'Gross (hh:mm)', 'Idle (hh:mm)', 'Net (hh:mm)', 'Fuel (L)'].map(csvCell).join(',')];
    r.groups.forEach(g => {
      const mc = machineById(s, g.machineId);
      g.rows.forEach(l => {
        const e = isoToEth(l.date); const p = personById(s, l.personId);
        out.push([e.d + '/' + e.m + '/' + e.y, mc.code, p ? p.name + (l.sub ? '*' : '') : '', fmtEth(l.startMin, s.settings.lang), fmtEth(l.endMin, s.settings.lang) + (l.endMin <= l.startMin ? ' +1' : ''), fmtHM(l.grossMin), fmtHM(l.idleMin), fmtHM(l.netMin), fx(l.fuelDay)].map(csvCell).join(','));
      });
      out.push(['', mc.code + ' subtotal', '', '', '', fmtHM(g.gross), fmtHM(g.idle), fmtHM(g.net), fx(g.fuel)].map(csvCell).join(','));
    });
    out.push(['', 'TOTAL', '', '', '', fmtHM(r.total.gross), fmtHM(r.total.idle), fmtHM(r.total.net), fx(r.total.fuel)].map(csvCell).join(','));
    return '﻿' + out.join('\r\n');
  }
  Object.assign(L, { monthRange, monthReport, reportCsv, rangeReport, rangeCsv });
  // ---------- site colours: each site gets a colour no other site uses (8 palette colours, then golden-angle hues) ----------
  function nextSiteColor(s) {
    const used = {}; s.sites.forEach(x => { if (x.color != null) used[x.color] = (used[x.color] || 0) + 1; });
    for (let i = 1; i <= 8; i++) if (!used[i]) return i;
    const n = s.sites.filter(x => x.color != null).length;
    return 'h' + Math.round((n * 137.508) % 360);
  }
  function ensureSiteColors(s) { let ch = false; s.sites.forEach(x => { if (x.color == null) { x.color = nextSiteColor(s); ch = true; } }); return ch; }
  Object.assign(L, { nextSiteColor, ensureSiteColors });

  // ---------- daily report ----------
  function dayReport(s, siteId, iso, only) {
    const ids = {};
    activeMachines(s, siteId, iso).forEach(m => { ids[m.id] = 1; });
    s.logs.filter(l => l.siteId === siteId && l.date === iso).forEach(l => { ids[l.machineId] = 1; });
    (s.nowork || []).filter(n => n.siteId === siteId && n.date === iso).forEach(n => { ids[n.machineId] = 1; });
    const rows = Object.keys(ids).map(machineId => {
      const logs = s.logs.filter(l => l.siteId === siteId && l.machineId === machineId && l.date === iso).sort((a, b) => a.startMin - b.startMin);
      const fuel = Math.round((s.fuel || []).filter(f => f.siteId === siteId && f.machineId === machineId && f.date === iso).reduce((t, f) => t + f.litres, 0) * 100) / 100;
      const net = logs.reduce((t, l) => t + l.netMin, 0);
      return { machineId, logs, nowork: noWorkFor(s, siteId, machineId, iso), fuel, gross: logs.reduce((t, l) => t + l.grossMin, 0), idle: logs.reduce((t, l) => t + l.idleMin, 0), net,
        stops: stopsByReason(logs), lph: fuel > 0 && net > 0 ? fuel / (net / 60) : null, notes: logs.map(l => l.notes).filter(Boolean) };
    }).filter(r => machineById(s, r.machineId) && (!only || only.includes(r.machineId))).sort((a, b) => machineById(s, a.machineId).code.localeCompare(machineById(s, b.machineId).code));
    const total = rows.reduce((t, r) => ({ gross: t.gross + r.gross, idle: t.idle + r.idle, net: t.net + r.net, fuel: Math.round((t.fuel + r.fuel) * 100) / 100 }), { gross: 0, idle: 0, net: 0, fuel: 0 });
    return { rows, total, date: iso };
  }
  function dayCsv(s, siteId, iso, only) {
    const r = dayReport(s, siteId, iso, only), lg = s.settings.lang, out = [['Date', 'Equipment', 'Operator/Driver', 'Start', 'End', 'Gross (hh:mm)', 'Idle (hh:mm)', 'Net (hh:mm)', 'Stops', 'Fuel (L)', 'Status'].map(csvCell).join(',')];
    const e = isoToEth(iso), ds = e.d + '/' + e.m + '/' + e.y;
    r.rows.forEach(x => {
      const mc = machineById(s, x.machineId);
      const stopTxt = x.stops.map(z => (z.code || '-') + (z.text ? ' ' + z.text : '') + ' ' + fmtHM(z.min)).join('; ');
      if (!x.logs.length) { out.push([ds, mc.code, '', '', '', '', '', '', '', x.fuel || '', x.nowork ? 'No work (' + x.nowork.code + (x.nowork.text ? ' ' + x.nowork.text : '') + ')' : 'Not logged'].map(csvCell).join(',')); return; }
      x.logs.forEach((l, i) => { const p = personById(s, l.personId);
        out.push([ds, mc.code, p ? p.name + (l.sub ? '*' : '') : '', fmtEth(l.startMin, lg), fmtEth(l.endMin, lg) + (l.endMin <= l.startMin ? ' +1' : ''), fmtHM(l.grossMin), fmtHM(l.idleMin), fmtHM(l.netMin), i === 0 ? stopTxt : '', i === 0 ? (x.fuel || '') : '', ''].map(csvCell).join(','));
      });
    });
    out.push([ds, 'TOTAL', '', '', '', fmtHM(r.total.gross), fmtHM(r.total.idle), fmtHM(r.total.net), '', r.total.fuel || '', ''].map(csvCell).join(','));
    return '﻿' + out.join('\r\n');
  }
  Object.assign(L, { dayReport, dayCsv });

  // ---------- default state ----------
  L.newState = () => ({ v: 1, setup: false, by: '', settings: { company: '', lang: 'am', maxGross: 16, meterTol: 1, schedH: 10, clock: 'eth', useMeter: true, useStop: true, useFuel: true }, sites: [], machines: [], people: [], assigns: [], pa: [], fuel: [], fuelMig: 1, nowork: [], closedDays: [], closedMonths: [], lastBackup: 0, logs: [], history: [] });

  if (typeof module !== 'undefined' && module.exports) module.exports = L; else root.TS = L;
})(typeof window !== 'undefined' ? window : globalThis);
