/**
 * IIT Bhubaneswar Class of 2026 Yearbook: one-click form builder.
 *
 * HOW TO RUN (2 minutes):
 *  1. Go to https://script.google.com and click "New project".
 *  2. Delete the sample code, paste this whole file, and click Save.
 *  3. Pick "createYearbook" in the function dropdown, then click Run.
 *  4. Approve the permissions (Advanced > Go to project > Allow). It's your own script.
 *  5. Open View > Logs (or Execution log): it prints the form link, the edit link and the sheet link.
 *  6. Add the 4 photo questions by hand (Apps Script can't create file-upload questions).
 *     Titles must match exactly (1 file, images only, 10 MB each):
 *       "Profile Picture" (required). Help text: No AI images and no back shots 😂, only photos with your face visible
 *       "Group photo with your friends" (required)
 *       "Your personal favourite picture" (required)
 *       "One more picture (optional)"
 *     Then in the sheet click Yearbook > Rebuild public tab.
 *  7. In the sheet, go to File > Share > Publish to web, pick the Public_Students tab, choose CSV,
 *     click Publish, and paste that link into yearbook-live.js. Repeat for Public_Testimonials.
 *
 * PRIVACY: phone number, personal Gmail and the sign-in email live ONLY in the private
 * "Form Responses" tabs. The Public_* tabs, which are the only ones you publish, never contain them.
 */

const YB = {
  title: 'IIT Bhubaneswar Class of 2026 Yearbook',
  // Question titles. Public keys on the right are what the website reads.
  q: {
    name:        'Full name (as you want it printed)',
    roll:        'Roll number',
    program:     'Course',
    branch:      'Branch',
    phone:       'Contact number',
    gmail:       'Personal Gmail',
    instagram:   'Instagram',
    snapchat:    'Snapchat',
    x:           'X (Twitter)',
    linkedin:    'LinkedIn',
    github:      'GitHub',
    will_miss:   'What will you miss the most about your college life?',
    nickname:    'Nickname',
    precious_memory:    'Most Precious Memory of College Life',
    life_lesson:        'One of the life lessons you learned in the Institute',
    best_about_batch:   "What's the best thing about your batch?",
    funny_moment:       'Any funny or weird moments you experienced in college life?',
    personality_change: 'What personality change did you observe in yourself before and after college?',
    partners_in_crime:  'Comrade section of shelf - Chapter: Partners in crime',
    confession:         'Any Confession',
    consent:     'Publish my entry on the public yearbook website',
    // Photo uploads: added by hand in the form (Apps Script can't create file-upload questions).
    photo:          'Profile Picture',
    group_photo:    'Group photo with your friends',
    favorite_photo: 'Your personal favourite picture',
    optional_photo: 'One more picture (optional)',
  },
  programs: ['B.Tech', 'Dual Degree', 'M.Tech', 'M.Sc', 'Ph.D'],
  branches: [
    'Computer Science and Engineering',
    'Electronics and Communication Engineering',
    'Electrical Engineering',
    'Civil Engineering',
    'Mechanical Engineering',
    'Metallurgical and Materials Engineering',
    'Infrastructure',
    'Thermal Science and Engineering',
    'Robotics and AI',
    'Other',
  ],
  // Columns that go public, in order. Phone, Gmail and the sign-in email are deliberately absent.
  publicCols: ['timestamp', 'roll', 'name', 'nickname', 'program', 'branch', 'photo', 'group_photo', 'favorite_photo', 'optional_photo',
    'instagram', 'snapchat', 'x', 'linkedin', 'github',
    'will_miss', 'precious_memory', 'life_lesson', 'best_about_batch', 'funny_moment',
    'personality_change', 'partners_in_crime', 'confession'],
  // Anti-impersonation: a card is published only if the signed-in (verified) Google account is the
  // student's institute account, e.g. 22cs01013@iitbbs.ac.in for roll 22CS01013.
  // Set to false if institute emails don't start with the roll number.
  requireRollEmailMatch: true,
  t: { to_roll: "Friend's roll number", from_name: 'Your name', text: 'Your testimonial' },
};

function createYearbook() {
  const ss = SpreadsheetApp.create('Yearbook 2026 - Responses (PRIVATE)');
  const props = PropertiesService.getScriptProperties();
  props.setProperty('SS_ID', ss.getId());

  const f = buildStudentForm_();
  f.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  const t = buildTestimonialForm_();
  t.setDestination(FormApp.DestinationType.SPREADSHEET, ss.getId());
  SpreadsheetApp.flush();
  Utilities.sleep(3000); // let Google create the response tabs

  const studentTab = responseTabFor_(ss, f);
  const testiTab = responseTabFor_(ss, t);
  studentTab.setName('Responses_Students');
  testiTab.setName('Responses_Testimonials');
  addApprovedColumn_(studentTab);
  addApprovedColumn_(testiTab);
  const blank = ss.getSheetByName('Sheet1');
  if (blank) ss.deleteSheet(blank);

  rebuildPublicTabs();
  installMenu_(ss);

  Logger.log('STUDENT FORM (share this):  ' + f.getPublishedUrl());
  Logger.log('STUDENT FORM (edit):        ' + f.getEditUrl());
  Logger.log('TESTIMONIAL FORM (share):   ' + t.getPublishedUrl());
  Logger.log('RESPONSES SHEET (private):  ' + ss.getUrl());
  Logger.log('Next: add the 4 photo upload questions (see step 6), then Yearbook > Rebuild public tab.');
}

function buildStudentForm_() {
  const Q = YB.q;
  const form = FormApp.create(YB.title);
  form.setDescription(
    'Your card on the Class of 2026 yearbook website. Takes 5 minutes.\n' +
    'Sign in with your INSTITUTE Google account (rollnumber@iitbbs.ac.in). Only you can edit your entry, ' +
    'and entries from other accounts will not appear on the site.\n' +
    'Your contact number and personal Gmail stay private, only the yearbook team sees them. ' +
    'Everything else appears on your public card once published.');
  setVerifiedEmail_(form);
  form.setAllowResponseEdits(true);
  form.setLimitOneResponsePerUser(true);
  form.setProgressBar(true);
  form.setConfirmationMessage('You are in the yearbook! 🎓 Your card goes live within a few minutes. Use the edit link to fix anything later.');

  form.addSectionHeaderItem().setTitle('About you');
  form.addTextItem().setTitle(Q.name).setRequired(true)
    .setValidation(FormApp.createTextValidation().requireTextLengthLessThanOrEqualTo(40).build());
  form.addTextItem().setTitle(Q.roll).setRequired(true).setHelpText('Example: 22CS01013')
    .setValidation(FormApp.createTextValidation().requireTextMatchesPattern('^\\s*\\d{2}[A-Za-z]{2}\\d{5}\\s*$')
      .setHelpText('Use the format 22CS01013').build());
  form.addTextItem().setTitle(Q.nickname)
    .setValidation(FormApp.createTextValidation().requireTextLengthLessThanOrEqualTo(20).build());
  form.addListItem().setTitle(Q.program).setRequired(true).setChoiceValues(YB.programs);
  form.addListItem().setTitle(Q.branch).setRequired(true).setChoiceValues(YB.branches);

  form.addSectionHeaderItem().setTitle('Private contact (never published)');
  form.addTextItem().setTitle(Q.phone).setRequired(true).setHelpText('10-digit mobile, optional +91')
    .setValidation(FormApp.createTextValidation().requireTextMatchesPattern('^\\s*(\\+?91[\\s-]?)?[6-9]\\d{9}\\s*$')
      .setHelpText('Enter a valid 10-digit Indian mobile number').build());
  form.addTextItem().setTitle(Q.gmail).setRequired(true).setHelpText('One you will still use after graduation')
    .setValidation(FormApp.createTextValidation().requireTextIsEmail().build());

  form.addSectionHeaderItem().setTitle('Socials (optional, shown on your card)')
    .setHelpText('Just your username or the profile link, either works.');
  [Q.instagram, Q.snapchat, Q.x, Q.linkedin, Q.github].forEach(function (title) {
    form.addTextItem().setTitle(title).setRequired(false);
  });

  form.addSectionHeaderItem().setTitle('Yearbook questions')
    .setHelpText('Same questions as the printed yearbook. Only the first one is required, but more answers make a better card.');
  form.addParagraphTextItem().setTitle(Q.will_miss).setRequired(true).setValidation(maxLen_(400));
  [Q.precious_memory, Q.life_lesson, Q.best_about_batch, Q.funny_moment, Q.personality_change, Q.confession]
    .forEach(function (title) { form.addParagraphTextItem().setTitle(title).setValidation(maxLen_(500)); });
  form.addTextItem().setTitle(Q.partners_in_crime).setHelpText('Names separated by commas');

  form.addCheckboxItem().setTitle(Q.consent).setRequired(true)
    .setChoiceValues(['Yes, publish my entry (name, photo, socials and answers)']);
  return form;
}

function buildTestimonialForm_() {
  const T = YB.t;
  const form = FormApp.create('Class of 2026 Yearbook: Write for a friend');
  form.setDescription('Leave a testimonial on a friend\'s yearbook card. It is public, so roast lovingly. 😄');
  setVerifiedEmail_(form);
  form.setAllowResponseEdits(true);
  form.addTextItem().setTitle(T.to_roll).setRequired(true).setHelpText('Example: 22CS01013')
    .setValidation(FormApp.createTextValidation().requireTextMatchesPattern('^\\s*\\d{2}[A-Za-z]{2}\\d{5}\\s*$').build());
  form.addTextItem().setTitle(T.from_name).setRequired(true);
  form.addParagraphTextItem().setTitle(T.text).setRequired(true).setValidation(maxLen_(500));
  return form;
}

/**
 * Builds the Public_* tabs from header names, so the formula still works if questions move
 * or the Photo question is added later. Run again any time from Yearbook > Rebuild public tab.
 */
function rebuildPublicTabs() {
  const ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('SS_ID'));
  const titles = Object.assign({ timestamp: 'Timestamp' }, YB.q);
  writePublic_(ss, 'Responses_Students', 'Public_Students', YB.publicCols, titles,
    [titles.consent, titles.roll]);
  writePublic_(ss, 'Responses_Testimonials', 'Public_Testimonials', ['timestamp', 'to_roll', 'from_name', 'text'],
    Object.assign({ timestamp: 'Timestamp' }, YB.t), [YB.t.text]);
}

function writePublic_(ss, srcName, dstName, keys, titles, mustHave) {
  const src = ss.getSheetByName(srcName);
  const headers = src.getRange(1, 1, 1, src.getLastColumn()).getValues()[0];
  const col = function (title) {
    const i = headers.indexOf(title);
    return i < 0 ? null : columnLetter_(i + 1);
  };
  const ref = function (letter) { return "'" + srcName + "'!" + letter + '2:' + letter; };
  const present = keys.filter(function (k) { return col(titles[k]); });
  const missing = keys.filter(function (k) { return !col(titles[k]); });
  const approved = col('approved');
  const conds = mustHave.map(function (t) { return ref(col(t)) + '<>""'; });
  const emailIdx = headers.map(function (h) { return String(h).toLowerCase(); }).indexOf('email address');
  if (YB.requireRollEmailMatch && dstName === 'Public_Students' && emailIdx >= 0) {
    const e = ref(columnLetter_(emailIdx + 1)), r = ref(col(titles.roll));
    conds.push('LOWER(LEFT(' + e + ',9))=LOWER(TRIM(' + r + '))');
  }
  if (approved) conds.push(ref(approved) + '<>"No"');
  const formula = '=IFERROR(FILTER({' + present.map(function (k) { return ref(col(titles[k])); }).join(',') +
    '},' + conds.join(',') + '),"")';

  let dst = ss.getSheetByName(dstName) || ss.insertSheet(dstName);
  dst.clear();
  dst.getRange(1, 1, 1, present.length).setValues([present]).setFontWeight('bold');
  dst.getRange(2, 1).setFormula(formula);
  dst.setFrozenRows(1);
  if (missing.length) Logger.log(dstName + ': not in the form yet, skipped: ' + missing.join(', '));
}

function addApprovedColumn_(sheet) {
  const last = sheet.getLastColumn();
  const headers = sheet.getRange(1, 1, 1, last).getValues()[0];
  if (headers.indexOf('approved') >= 0) return;
  sheet.getRange(1, last + 1).setValue('approved').setFontWeight('bold').setBackground('#f9dca4')
    .setNote('Leave blank = live on the site. Type No = hidden.');
  sheet.getRange(2, last + 1, 999, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['No', 'Yes'], true).setAllowInvalid(false).build());
}

function responseTabFor_(ss, form) {
  const url = form.getEditUrl().replace(/\/edit.*$/, '');
  const id = form.getId();
  const hit = ss.getSheets().filter(function (s) {
    const u = s.getFormUrl();
    return u && (u.indexOf(id) >= 0 || u.indexOf(url) >= 0);
  })[0];
  if (!hit) throw new Error('Response tab not found yet. Wait 10 seconds and run createYearbook again.');
  return hit;
}

function setVerifiedEmail_(form) {
  try { form.setEmailCollectionType(FormApp.EmailCollectionType.VERIFIED); }
  catch (e) { form.setCollectEmail(true); }
}

function maxLen_(n) {
  return FormApp.createTextValidation().requireTextLengthLessThanOrEqualTo(n).build();
}

function columnLetter_(n) {
  let s = '';
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}

function installMenu_(ss) {
  ScriptApp.newTrigger('onOpenMenu').forSpreadsheet(ss).onOpen().create();
}

function onOpenMenu() {
  SpreadsheetApp.getUi().createMenu('Yearbook')
    .addItem('Rebuild public tab', 'rebuildPublicTabs')
    .addToUi();
}
