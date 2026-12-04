/**
 * Allenhouse admissions: copies enquiry emails into this Google Sheet.
 *
 * The website (api/submit.js on Vercel) emails every enquiry to the admissions
 * Gmail account with a subject starting "[APSL Enquiry]". Every 5 minutes this
 * script finds new enquiry emails, adds one row per enquiry to the "Enquiries"
 * tab, and labels the email "APSL-saved" so it is never added twice.
 *
 * Setup (once), signed in as the admissions Gmail account:
 * 1. Create a Google Sheet, then Extensions > Apps Script.
 * 2. Replace everything in Code.gs with this file and click Save.
 * 3. Pick "setup" in the function list at the top and click Run.
 *    Allow access to Gmail and Sheets when Google asks.
 * Run "saveEnquiryEmails" any time to copy new emails straight away.
 */

var SHEET_NAME = 'Enquiries';
var LABEL_NAME = 'APSL-saved';
var SEARCH = 'from:me subject:"APSL Enquiry" -label:' + LABEL_NAME;
// The "Label: value" lines written by api/submit.js, in Sheet column order. Ref must stay last.
var FIELDS = ['Submitted at', 'First name', 'Last name', 'Class', 'WhatsApp', 'Email', 'Consent', 'Session', 'Source', 'Page URL', 'Ref'];
var HEADER = ['Submitted at (IST)', 'First name', 'Last name', 'Class', 'WhatsApp', 'Email', 'Consent', 'Session', 'Source', 'Page URL', 'Ref'];

function setup() {
  getSheet();
  ScriptApp.getProjectTriggers().forEach(function (t) {
    if (t.getHandlerFunction() === 'saveEnquiryEmails') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('saveEnquiryEmails').timeBased().everyMinutes(5).create();
  saveEnquiryEmails();
}

function saveEnquiryEmails() {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return; // the previous run is still busy
  try {
    var sheet = getSheet();
    var label = GmailApp.getUserLabelByName(LABEL_NAME) || GmailApp.createLabel(LABEL_NAME);

    var saved = {};
    var last = sheet.getLastRow();
    if (last > 1) {
      sheet.getRange(2, FIELDS.length, last - 1, 1).getValues().forEach(function (r) { saved[r[0]] = true; });
    }

    var threads = GmailApp.search(SEARCH, 0, 100).reverse(); // oldest first
    threads.forEach(function (thread) {
      thread.getMessages().forEach(function (msg) {
        var row = parse(msg.getPlainBody());
        var ref = row && row[row.length - 1];
        if (!ref || saved[ref]) return;
        sheet.appendRow(row.map(safe));
        saved[ref] = true;
      });
      thread.addLabel(label);
    });
  } finally {
    lock.releaseLock();
  }
}

// Turns the email text into one Sheet row, or null if it is not an enquiry email.
function parse(body) {
  var values = {};
  String(body).split(/\r?\n/).forEach(function (line) {
    var m = line.match(/^([A-Za-z ]+):\s*(.*)$/);
    if (m && FIELDS.indexOf(m[1]) !== -1 && !(m[1] in values)) values[m[1]] = m[2].trim();
  });
  if (!values['Ref'] || !values['WhatsApp']) return null;
  values['Submitted at'] = (values['Submitted at'] || '').replace(/\s*IST$/, '');
  return FIELDS.map(function (f) { return values[f] || ''; });
}

function getSheet() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADER);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADER.length).setFontWeight('bold');
  }
  return sh;
}

// Stops text such as "=HYPERLINK(...)" running as a formula, and keeps "+91 ..." as text.
function safe(v) {
  return /^[=+\-@]/.test(v) ? "'" + v : v;
}
