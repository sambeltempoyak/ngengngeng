/**
 * ngeng ngeng · shared backend
 * A tiny key-value store in this Google Sheet, so votes, seats, chat and the kitty
 * are the same for everyone using the GitHub Pages app.
 *
 * Setup (once):
 * 1. Create a Google Sheet, then Extensions → Apps Script. Paste this file.
 * 2. Project Settings → Script properties → add TRIP_KEY = the group passcode.
 * 3. Deploy → New deployment → Web app. Execute as: Me. Who has access: Anyone.
 * 4. Authorize, copy the /exec URL, and give it to Claude (it goes in SHEET_URL).
 */
const TAB = 'data';

function sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(TAB);
  if (!s) { s = ss.insertSheet(TAB); s.appendRow(['col', 'id', 'json', 'updatedAt']); }
  return s;
}
function ok_(key) { return key && key === PropertiesService.getScriptProperties().getProperty('TRIP_KEY'); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function doGet(e) {
  if (!ok_(e.parameter.key)) return out_({ ok: false, err: 'key' });
  const v = sheet_().getDataRange().getValues().slice(1);
  const rows = [];
  // Shared walks: the light list (col 'walks') rides along with everything else. A walk's route (col 'walkdata')
  // is heavier, so it is only sent when asked for by name: ?col=walkdata&id=...
  const one = e.parameter.col && e.parameter.id;
  v.forEach(r => { if (!r[0]) return; if (one ? (r[0] !== e.parameter.col || String(r[1]) !== e.parameter.id) : r[0] === 'walkdata') return; try { rows.push({ col: r[0], id: String(r[1]), data: JSON.parse(r[2]), at: r[3] }); } catch (x) {} });
  return out_({ ok: true, rows: rows });
}

function doPost(e) {
  let b;
  try { b = JSON.parse(e.postData.contents); } catch (x) { return out_({ ok: false, err: 'json' }); }
  if (!ok_(b.key)) return out_({ ok: false, err: 'key' });
  const cols = ['crew', 'comments', 'poll', 'expenses', 'itin', 'games', 'walks', 'walkdata'];
  if (cols.indexOf(b.col) < 0 || !b.id || String(b.id).length > 40) return out_({ ok: false, err: 'bad' });
  const json = JSON.stringify(b.data || null);
  if (json.length > 40000) return out_({ ok: false, err: 'big' });
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const s = sheet_();
    const v = s.getDataRange().getValues();
    let row = -1;
    for (let i = 1; i < v.length; i++) if (v[i][0] === b.col && String(v[i][1]) === String(b.id)) { row = i + 1; break; }
    if (b.op === 'del') { if (row > 0) s.deleteRow(row); }
    else if (row > 0) s.getRange(row, 1, 1, 4).setValues([[b.col, String(b.id), json, new Date()]]);
    else s.appendRow([b.col, String(b.id), json, new Date()]);
    return out_({ ok: true, id: b.id });
  } finally { lock.releaseLock(); }
}
