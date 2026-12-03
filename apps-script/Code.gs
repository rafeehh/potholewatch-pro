/**
 * PotholeWatch Kerala — Google Apps Script backend.
 *
 * Everything runs on a free Google account:
 *   - Google Sheet   = the database (and the register admins read)
 *   - Google Drive   = evidence photos
 *   - MailApp        = 6-digit login codes
 *   - Gemini API     = real-photo vs AI-generated check (free tier key)
 *
 * Deploy: Deploy → New deployment → Web app → Execute as "Me",
 *         Who has access "Anyone". Copy the /exec URL into .env as VITE_API_URL.
 *
 * Script properties (Project Settings → Script properties):
 *   ADMIN_EMAILS      comma separated, e.g. "me@gmail.com,council@example.com"
 *   GEMINI_API_KEY    free key from https://aistudio.google.com/apikey
 *   GEMINI_MODEL      optional, default gemini-2.0-flash
 *   SESSION_DAYS      optional, default 30
 */

var SHEETS = {
  reports: {
    name: 'Reports',
    headers: [
      'ID', 'CreatedAt', 'Email', 'Name', 'District', 'Taluk', 'Place', 'Road',
      'HazardType', 'Severity', 'Description', 'Lat', 'Lng', 'Accuracy',
      'PhotoFileId', 'PhotoUrl', 'AiVerdict', 'AiConfidence', 'AiReason',
      'Status', 'Likes', 'AdminNote', 'UpdatedAt',
    ],
  },
  likes: { name: 'Likes', headers: ['ReportID', 'Email', 'CreatedAt'] },
  sessions: { name: 'Sessions', headers: ['TokenHash', 'Email', 'ExpiresAt', 'CreatedAt'] },
  codes: { name: 'Codes', headers: ['Email', 'Code', 'Name', 'ExpiresAt', 'Attempts', 'CreatedAt'] },
};

var KERALA_TALUKS = {
  Thiruvananthapuram: ['Thiruvananthapuram', 'Chirayinkeezhu', 'Neyyattinkara', 'Nedumangad', 'Varkala', 'Kattakada'],
  Kollam: ['Kollam', 'Karunagappally', 'Kunnathur', 'Pathanapuram', 'Kottarakkara', 'Punalur'],
  Pathanamthitta: ['Pathanamthitta', 'Adoor', 'Ranni', 'Kozhencherry', 'Mallappally', 'Thiruvalla'],
  Alappuzha: ['Alappuzha', 'Chengannur', 'Karthikappally', 'Kuttanad', 'Mavelikkara', 'Cherthala'],
  Kottayam: ['Kottayam', 'Changanassery', 'Kanjirappally', 'Meenachil', 'Vaikom'],
  Idukki: ['Devikulam', 'Udumbanchola', 'Peerumade', 'Thodupuzha', 'Idukki'],
  Ernakulam: ['Ernakulam', 'Kanayannur', 'Kochi', 'Paravur', 'Aluva', 'Muvattupuzha', 'Kunnathunad'],
  Thrissur: ['Thrissur', 'Chalakudy', 'Kodungallur', 'Ollur', 'Wadakkanchery'],
  Palakkad: ['Palakkad', 'Alathur', 'Chittur', 'Mannarkkad', 'Ottapalam', 'Pattambi'],
  Malappuram: ['Malappuram', 'Tirur', 'Ponnani', 'Perinthalmanna', 'Nilambur', 'Kondotty', 'Tirurangadi'],
  Kozhikode: ['Kozhikode', 'Koyilandy', 'Vadakara', 'Thamarassery'],
  Wayanad: ['Vythiri', 'Mananthavady', 'Sulthan Bathery'],
  Kannur: ['Kannur', 'Taliparamba', 'Thalassery', 'Iritty', 'Payyanur'],
  Kasaragod: ['Kasaragod', 'Hosdurg', 'Vellarikundu', 'Manjeshwaram'],
};

var HAZARDS = ['pothole', 'manhole', 'collapse', 'debris', 'waterlogging', 'other'];
var SEVERITIES = ['critical', 'medium', 'low'];
var STATUSES = ['pending', 'verified', 'repaired', 'rejected'];

/* ------------------------------- routing ------------------------------- */

function doGet() {
  return json({ ok: true, service: 'PotholeWatch Kerala', version: 1 });
}

function doPost(e) {
  var request;
  try {
    request = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json({ ok: false, error: { code: 'BAD_JSON', message: 'Malformed request.' } });
  }

  try {
    switch (request.action) {
      case 'auth.request': return json(ok(authRequest(request)));
      case 'auth.verify': return json(ok(authVerify(request)));
      case 'auth.me': return json(ok(authMe(request)));
      case 'posts.list': return json(ok(postsList(request)));
      case 'posts.get': return json(ok(postGet(request)));
      case 'posts.like': return json(ok(postLike(request)));
      case 'posts.create': return json(ok(postCreate(request)));
      case 'admin.list': return json(ok(adminList(request)));
      case 'admin.update': return json(ok(adminUpdate(request)));
      default:
        return json({ ok: false, error: { code: 'UNKNOWN_ACTION', message: 'Unknown action.' } });
    }
  } catch (err) {
    if (err && err.isApi) return json({ ok: false, error: { code: err.code, message: err.message } });
    console.error(err);
    return json({ ok: false, error: { code: 'SERVER_ERROR', message: 'Something went wrong. Try again.' } });
  }
}

function ok(data) {
  data.ok = true;
  return data;
}

function json(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function fail(code, message) {
  var err = new Error(message);
  err.isApi = true;
  err.code = code;
  throw err;
}

/* -------------------------------- sheet -------------------------------- */

function book() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SHEET_ID');
  var ss;
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) {
      ss = SpreadsheetApp.create('PotholeWatch Kerala');
      props.setProperty('SHEET_ID', ss.getId());
    }
  }
  Object.keys(SHEETS).forEach(function (key) {
    var def = SHEETS[key];
    var sheet = ss.getSheetByName(def.name);
    if (!sheet) {
      sheet = ss.insertSheet(def.name);
      sheet.appendRow(def.headers);
      sheet.setFrozenRows(1);
    }
  });
  return ss;
}

function sheetOf(name) {
  return book().getSheetByName(name);
}

function rows(name) {
  var sheet = sheetOf(name);
  var values = sheet.getDataRange().getValues();
  if (values.length < 2) return [];
  var headers = values[0];
  var out = [];
  for (var r = 1; r < values.length; r++) {
    var row = { _row: r + 1 };
    for (var c = 0; c < headers.length; c++) row[String(headers[c])] = values[r][c];
    out.push(row);
  }
  return out;
}

/* -------------------------------- utils -------------------------------- */

function clean(value, max) {
  return String(value === undefined || value === null ? '' : value)
    .replace(/[<>]/g, '')
    .replace(/[\u0000-\u001f]/g, ' ')
    .trim()
    .slice(0, max || 500);
}

function normalizeEmail(value) {
  return clean(value, 120).toLowerCase();
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function nowIso() {
  return new Date().toISOString();
}

function hashToken(token) {
  return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, token)
    .map(function (b) { return (b < 0 ? b + 256 : b).toString(16).padStart(2, '0'); })
    .join('');
}

function adminEmails() {
  return (PropertiesService.getScriptProperties().getProperty('ADMIN_EMAILS') || '')
    .split(',')
    .map(function (value) { return normalizeEmail(value); })
    .filter(Boolean);
}

function sessionFor(token) {
  var t = clean(token, 200);
  if (!t) return null;
  var hashed = hashToken(t);
  var found = rows('Sessions').filter(function (row) {
    return String(row.TokenHash) === hashed;
  })[0];
  if (!found) return null;
  if (new Date(found.ExpiresAt).getTime() < Date.now()) return null;
  return normalizeEmail(found.Email);
}

function requireUser(token) {
  var email = sessionFor(token);
  if (!email) fail('AUTH_REQUIRED', 'Your session expired. Sign in again.');
  return email;
}

function requireAdmin(token) {
  var email = requireUser(token);
  if (adminEmails().indexOf(email) === -1) fail('FORBIDDEN', 'Moderator access only.');
  return email;
}

function inKerala(lat, lng) {
  return lat >= 8.1 && lat <= 12.9 && lng >= 74.5 && lng <= 77.6;
}

/* --------------------------- email verification --------------------------- */

function authRequest(request) {
  var email = normalizeEmail(request.email);
  var name = clean(request.name, 60);
  if (!isEmail(email)) fail('BAD_EMAIL', 'Enter a valid email address.');
  if (name.length < 2) fail('BAD_NAME', 'Enter your name.');

  var recent = rows('Codes').filter(function (row) {
    return normalizeEmail(row.Email) === email && Date.now() - new Date(row.CreatedAt).getTime() < 60 * 60 * 1000;
  });
  if (recent.length >= 5) fail('RATE_LIMITED', 'Too many codes requested. Try again in an hour.');

  var code = String(Math.floor(100000 + Math.random() * 900000));
  var expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();

  sheetOf('Codes').appendRow([email, code, name, expires, 0, nowIso()]);

  MailApp.sendEmail({
    to: email,
    subject: 'Your PotholeWatch Kerala code: ' + code,
    body:
      'Hello ' + name + ',\n\n' +
      'Your sign-in code is ' + code + '.\n' +
      'It expires in 10 minutes and can be used once.\n\n' +
      'If you did not request this, ignore this email — nobody can sign in without the code.\n\n' +
      'PotholeWatch Kerala',
  });

  return { sent: true };
}

function authVerify(request) {
  var email = normalizeEmail(request.email);
  var code = clean(request.code, 8).replace(/\D/g, '');
  if (!isEmail(email) || code.length !== 6) fail('BAD_CODE', 'Enter the 6-digit code.');

  var all = rows('Codes');
  var matches = all.filter(function (row) {
    return normalizeEmail(row.Email) === email && String(row.Code) === code;
  });
  if (!matches.length) fail('BAD_CODE', 'That code is not valid.');

  var entry = matches[matches.length - 1];
  var attempts = Number(entry.Attempts) || 0;
  if (attempts >= 5) fail('TOO_MANY_ATTEMPTS', 'Too many attempts. Request a new code.');
  if (new Date(entry.ExpiresAt).getTime() < Date.now()) fail('EXPIRED', 'That code expired. Request a new one.');

  var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  var days = Number(PropertiesService.getScriptProperties().getProperty('SESSION_DAYS')) || 30;
  sheetOf('Sessions').appendRow([
    hashToken(token),
    email,
    new Date(Date.now() + days * 86400000).toISOString(),
    nowIso(),
  ]);

  sheetOf('Codes').getRange(entry._row, 5).setValue(attempts + 1);

  var user = {
    email: email,
    name: clean(entry.Name, 60) || 'Resident',
    isAdmin: adminEmails().indexOf(email) !== -1,
  };
  return { token: token, user: user };
}

function authMe(request) {
  var email = requireUser(request.token);
  var known = rows('Codes').filter(function (row) {
    return normalizeEmail(row.Email) === email;
  }).pop();
  return {
    user: {
      email: email,
      name: known ? clean(known.Name, 60) : 'Resident',
      isAdmin: adminEmails().indexOf(email) !== -1,
    },
  };
}

/* -------------------------------- reports -------------------------------- */

function severityWeight(severity) {
  return severity === 'critical' ? 3 : severity === 'medium' ? 2 : 1;
}

function toPost(row, viewerEmail, likeMap) {
  var likes = Number(row.Likes) || 0;
  var created = new Date(row.CreatedAt).getTime();
  var daysOpen = isNaN(created) ? 0 : Math.max(0, (Date.now() - created) / 86400000);
  var rank = Math.round((likes * 3 + severityWeight(String(row.Severity)) + Math.min(daysOpen, 60) * 0.5) * 10) / 10;
  var liked = likeMap ? !!likeMap[String(row.ID) + '|' + viewerEmail] : false;

  return {
    id: String(row.ID),
    createdAt: String(row.CreatedAt),
    reporterName: clean(row.Name, 60),
    reporterEmail: '', // never exposed by the public endpoints
    district: String(row.District),
    taluk: String(row.Talak || row.Taluk || ''),
    place: String(row.Place),
    road: String(row.Road || ''),
    hazardType: HAZARDS.indexOf(String(row.HazardType)) !== -1 ? String(row.HazardType) : 'other',
    severity: SEVERITIES.indexOf(String(row.Severity)) !== -1 ? String(row.Severity) : 'medium',
    description: String(row.Description || ''),
    lat: row.Lat === '' ? null : Number(row.Lat),
    lng: row.Lng === '' ? null : Number(row.Lng),
    accuracy: row.Accuracy === '' ? null : Number(row.Accuracy),
    photoUrl: String(row.PhotoUrl || ''),
    ai: {
      verdict: String(row.AiVerdict || 'unchecked'),
      confidence: Number(row.AiConfidence) || 0,
      reason: String(row.AiReason || ''),
    },
    status: String(row.Status || 'pending'),
    likes: likes,
    liked: liked,
    rank: rank,
    adminNote: clean(row.AdminNote, 300),
  };
}

function likeMap() {
  var map = {};
  rows('Likes').forEach(function (row) {
    map[String(row.ReportID) + '|' + normalizeEmail(row.Email)] = true;
  });
  return map;
}

function publicReports() {
  return rows('Reports').filter(function (row) {
    var status = String(row.Status || 'pending');
    if (status === 'rejected') return false;
    if (String(row.AiVerdict) === 'generated') return false;
    return true;
  });
}

function postsList(request) {
  var viewer = request.token ? sessionFor(request.token) || '' : '';
  var likes = likeMap();
  var list = publicReports()
    .map(function (row) { return toPost(row, viewer, likes); })
    .sort(function (a, b) { return b.rank - a.rank || new Date(b.createdAt) - new Date(a.createdAt); });

  var districts = {};
  list.forEach(function (post) { districts[post.district] = true; });

  return {
    posts: list,
    stats: {
      total: list.length,
      verified: list.filter(function (p) { return p.status === 'verified'; }).length,
      repaired: list.filter(function (p) { return p.status === 'repaired'; }).length,
      pending: list.filter(function (p) { return p.status === 'pending'; }).length,
      likes: list.reduce(function (sum, p) { return sum + p.likes; }, 0),
      districts: Object.keys(districts).length,
    },
  };
}

function postGet(request) {
  var viewer = request.token ? sessionFor(request.token) || '' : '';
  var id = clean(request.id, 40);
  var row = rows('Reports').filter(function (item) { return String(item.ID) === id; })[0];
  if (!row) fail('NOT_FOUND', 'That report does not exist.');
  if (String(row.Status) === 'rejected' || String(row.AiVerdict) === 'generated') {
    fail('HIDDEN', 'This report is not public.');
  }
  return { post: toPost(row, viewer, likeMap()) };
}

function postLike(request) {
  var email = requireUser(request.token);
  var id = clean(request.id, 40);
  var sheet = sheetOf('Likes');
  var all = rows('Likes');
  var index = -1;
  for (var i = 0; i < all.length; i++) {
    if (String(all[i].ReportID) === id && normalizeEmail(all[i].Email) === email) { index = all[i]._row; break; }
  }

  var liked;
  if (index > -1) {
    sheet.deleteRow(index);
    liked = false;
  } else {
    sheet.appendRow([id, email, nowIso()]);
    liked = true;
  }

  var reports = rows('Reports');
  var report = reports.filter(function (row) { return String(row.ID) === id; })[0];
  if (!report) fail('NOT_FOUND', 'That report does not exist.');

  var count = rows('Likes').filter(function (row) { return String(row.ReportID) === id; }).length;
  sheetOf('Reports').getRange(report._row, 21).setValue(count);

  return { liked: liked, likes: count };
}

/* ----------------------------- photo + AI ----------------------------- */

function parseDataUrl(dataUrl) {
  var match = /^data:image\/(jpeg|jpg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ''));
  if (!match) fail('BAD_PHOTO', 'Attach a JPG, PNG or WebP photo.');
  var bytes = Utilities.base64Decode(match[2]);
  if (bytes.length > 4 * 1024 * 1024) fail('PHOTO_TOO_LARGE', 'That photo is too large. Try a smaller one.');
  return { base64: match[2], mime: 'image/' + (match[1] === 'jpg' ? 'jpeg' : match[1]), bytes: bytes };
}

function aiCheck(base64, mime) {
  var props = PropertiesService.getScriptProperties();
  var key = props.getProperty('GEMINI_API_KEY');
  if (!key) {
    return { verdict: 'unchecked', confidence: 0, reason: 'AI check is not configured yet (no GEMINI_API_KEY).' };
  }
  var model = props.getProperty('GEMINI_MODEL') || 'gemini-2.0-flash';
  var prompt =
    'You are verifying evidence for a pothole reporting app in Kerala, India. ' +
    'Decide whether this image is a REAL photograph taken with a camera of an actual road-surface hazard (pothole, open manhole, collapse, debris, waterlogging). ' +
    'Reject images that look AI-generated or AI-edited (impossible geometry, melted textures, wrong shadows, text artifacts), screenshots (UI chrome, status bars, watermarks), ' +
    'stock or marketing photos, illustrations, or photos of something that is not road damage. ' +
    'Answer with strict JSON only, no markdown: {"isRealPhoto":true|false,"isRoadHazard":true|false,"likelyGenerated":true|false,"confidence":0..1,"reason":"max 25 words"}';

  var payload = {
    contents: [{
      parts: [
        { text: prompt },
        { inline_data: { mime_type: mime, data: base64 } },
      ],
    }],
    generationConfig: { temperature: 0.1, responseMimeType: 'application/json' },
  };

  var url = 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent?key=' + encodeURIComponent(key);
  var response;
  try {
    response = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify(payload),
      muteHttpExceptions: true,
    });
  } catch (err) {
    return { verdict: 'unchecked', confidence: 0, reason: 'AI service could not be reached.' };
  }

  if (response.getResponseCode() !== 200) {
    return { verdict: 'unchecked', confidence: 0, reason: 'AI service returned ' + response.getResponseCode() + '.' };
  }

  var text = '';
  try {
    var body = JSON.parse(response.getContentText());
    text = body.candidates[0].content.parts[0].text || '';
  } catch (err) {
    return { verdict: 'unchecked', confidence: 0, reason: 'AI response could not be read.' };
  }

  var parsed;
  try {
    parsed = JSON.parse(text.replace(/```json|```/g, '').trim());
  } catch (err) {
    return { verdict: 'unchecked', confidence: 0, reason: 'AI response was not valid JSON.' };
  }

  var confidence = Math.max(0, Math.min(1, Number(parsed.confidence) || 0));
  var reason = clean(parsed.reason, 160);
  var verdict;
  if (parsed.likelyGenerated === true || parsed.isRealPhoto === false) {
    verdict = 'generated';
  } else if (parsed.isRoadHazard === true && confidence >= 0.6) {
    verdict = 'real';
  } else {
    verdict = 'suspicious';
  }
  return { verdict: verdict, confidence: confidence, reason: reason };
}

function storePhoto(base64, mime, id) {
  var blob = Utilities.newBlob(Utilities.base64Decode(base64), mime, 'potholewatch-' + id + '.jpg');
  var folderName = 'PotholeWatch Kerala Photos';
  var folders = DriveApp.getFoldersByName(folderName);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return {
    id: file.getId(),
    url: 'https://lh3.googleusercontent.com/d/' + file.getId() + '=w1200',
  };
}

/* ------------------------------ create post ------------------------------ */

function postCreate(request) {
  var email = requireUser(request.token);
  var report = request.report || {};

  var name = clean(report.reporterName, 60);
  if (name.length < 2) fail('BAD_NAME', 'Add your name.');

  var district = clean(report.district, 40);
  var taluk = clean(report.taluk, 60);
  if (!KERALA_TALUKS[district]) fail('BAD_DISTRICT', 'Choose a Kerala district.');
  if (KERALA_TALUKS[district].indexOf(taluk) === -1) fail('BAD_TALUK', 'Choose the taluk inside that district.');

  var place = clean(report.place, 80);
  if (place.length < 2) fail('BAD_PLACE', 'Name the town or locality.');

  var description = clean(report.description, 700);
  if (description.length < 15) fail('BAD_DESCRIPTION', 'Describe the hazard in at least 15 characters.');

  var hazardType = HAZARDS.indexOf(report.hazardType) !== -1 ? report.hazardType : 'other';
  var severity = SEVERITIES.indexOf(report.severity) !== -1 ? report.severity : 'medium';

  var lat = report.lat === null || report.lat === undefined ? null : Number(report.lat);
  var lng = report.lng === null || report.lng === undefined ? null : Number(report.lng);
  if (lat !== null && lng !== null && !inKerala(lat, lng)) {
    fail('OUTSIDE_KERALA', 'This project only accepts reports inside Kerala.');
  }

  var photo = parseDataUrl(report.photo);

  var since = Date.now() - 24 * 3600 * 1000;
  var today = rows('Reports').filter(function (row) {
    return normalizeEmail(row.Email) === email && new Date(row.CreatedAt).getTime() > since;
  });
  if (today.length >= 5) fail('RATE_LIMITED', 'You have filed 5 reports today. Try again tomorrow.');

  var duplicate = rows('Reports').filter(function (row) {
    return String(row.District) === district &&
      String(row.Place).toLowerCase() === place.toLowerCase() &&
      String(row.Status) !== 'rejected' &&
      Date.now() - new Date(row.CreatedAt).getTime() < 14 * 24 * 3600 * 1000;
  })[0];
  if (duplicate) {
    fail('DUPLICATE', 'A recent report already exists for ' + place + '. Open it and back it instead of filing a duplicate.');
  }

  var ai = aiCheck(photo.base64, photo.mime);
  var id = 'PK' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyMMdd') + '-' + Math.floor(1000 + Math.random() * 9000);

  var status;
  if (ai.verdict === 'generated') status = 'rejected';
  else if (ai.verdict === 'real' && ai.confidence >= 0.7) status = 'verified';
  else status = 'pending';

  var stored = storePhoto(photo.base64, photo.mime, id);
  var createdAt = nowIso();

  sheetOf('Reports').appendRow([
    id, createdAt, email, name, district, taluk, place, clean(report.road, 90),
    hazardType, severity, description,
    lat === null ? '' : lat, lng === null ? '' : lng,
    report.accuracy === null || report.accuracy === undefined ? '' : Number(report.accuracy),
    stored.id, stored.url, ai.verdict, ai.confidence, ai.reason,
    status, 0, '', createdAt,
  ]);

  var row = rows('Reports').filter(function (item) { return String(item.ID) === id; })[0];
  return { post: toPost(row, email, likeMap()), ai: ai };
}

/* -------------------------------- admin -------------------------------- */

function adminList(request) {
  requireAdmin(request.token);
  var likes = likeMap();
  var list = rows('Reports').map(function (row) {
    var post = toPost(row, '', likes);
    post.reporterEmail = normalizeEmail(row.Email);
    return post;
  }).sort(function (a, b) { return new Date(b.createdAt) - new Date(a.createdAt); });
  return { posts: list };
}

function adminUpdate(request) {
  var email = requireAdmin(request.token);
  var id = clean(request.id, 40);
  var status = STATUSES.indexOf(request.status) !== -1 ? request.status : null;
  if (!status) fail('BAD_STATUS', 'Unknown status.');
  var note = clean(request.adminNote, 300);

  var row = rows('Reports').filter(function (item) { return String(item.ID) === id; })[0];
  if (!row) fail('NOT_FOUND', 'That report does not exist.');

  var sheet = sheetOf('Reports');
  sheet.getRange(row._row, 20).setValue(status);
  sheet.getRange(row._row, 22).setValue(note);
  sheet.getRange(row._row, 23).setValue(nowIso());

  var updated = rows('Reports').filter(function (item) { return String(item.ID) === id; })[0];
  var post = toPost(updated, email, likeMap());
  post.reporterEmail = normalizeEmail(updated.Email);
  return { post: post };
}
