/**
 * CSV Exporters for Evaluation Data
 *
 * Safe for Excel / Google Sheets:
 *  - UTF-8 BOM so names like "Peña" / "Niño" display correctly in Excel
 *  - every text cell is quoted and inner quotes are doubled ("" ) so names/titles can't break the columns
 *  - cells starting with = + - @ get a leading ' so a typed "=1+1" can't run as a formula (CSV injection)
 */

// One text cell, safely quoted
const text = (value) => {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // neutralise spreadsheet formulas
  return `"${s.replace(/"/g, '""')}"`;
};

// One number cell (blank when missing)
const num = (value) => (value === null || value === undefined || value === '' || Number.isNaN(Number(value)) ? '' : String(Number(value)));

const getQuestionRating = (ratings, ratingPath) => ratingPath
  .split('.')
  .reduce((value, key) => value?.[key], ratings);

const RESPONSE_HEADERS = [
  'Response ID',
  'Submitted At',
  'Event ID',
  'Event Title',
  'Is Anonymous',
  'Student ID',
  'Full Name',
  'Department',
  'Year Level',
  'Modality',
  'Program Objectives (1-5)',
  'Program Relevance (1-5)',
  'Program Engagement (1-5)',
  'Program Time Mgmt (1-5)',
  'Speaker Mastery (1-5)',
  'Speaker Delivery (1-5)',
  'Speaker Q&A (1-5)',
  'Logistics Registration (1-5)',
  'Logistics AV Venue (1-5)',
  'Logistics Committee (1-5)',
  'Overall Rating (1-5)',
  'NPS Recommend Score (1-10)',
  'Is ECC Encrypted',
  'Verification Code',
  'Action Status',
  'Highlights',
  'Improvements',
  'Future Topics'
];

/** Builds the CSV text (pure function, no browser needed → easy to test). */
export function buildResponsesCsv(responses, getEventTitle = () => '', questionColumns = []) {
  const rows = responses.map((r) => {
    const rt = r.ratings || {};
    return [
      text(r.id),
      text(r.submittedAt),
      text(r.eventId),
      text(getEventTitle(r.eventId)),
      text(r.isAnonymous ? 'YES' : 'NO'),
      text(r.isAnonymous ? '[REDACTED]' : r.studentId),
      text(r.isAnonymous ? '[ANONYMOUS]' : r.fullName),
      text(r.department),
      text(r.yearLevel),
      text(r.modality),
      num(rt.program?.objectives),
      num(rt.program?.relevance),
      num(rt.program?.activityEngagement),
      num(rt.program?.timeManagement),
      num(rt.speakers?.mastery),
      num(rt.speakers?.delivery),
      num(rt.speakers?.qaHandling),
      num(rt.logistics?.registration),
      num(rt.logistics?.venueAudioVisual),
      num(rt.logistics?.committeeHelpfulness),
      num(rt.overall),
      num(rt.recommendScore),
      text(r.isEncrypted ? 'YES (NIST P-256 ECC)' : 'NO'),
      text(r.verificationCode),
      text(r.actionPlanStatus || 'IN_REVIEW'),
      text(r.isEncrypted ? '[ECC ENCRYPTED]' : r.comments?.highlights),
      text(r.isEncrypted ? '[ECC ENCRYPTED]' : r.comments?.improvements),
      text(r.isEncrypted ? '[ECC ENCRYPTED]' : r.comments?.futureTopics),
      ...questionColumns.map(question => text(
        question.eventId === r.eventId ? getQuestionRating(r.ratings || {}, question.ratingPath) : ''
      ))
    ].join(',');
  });
  return [[...RESPONSE_HEADERS, ...questionColumns.map(question => question.label)].map(text).join(','), ...rows].join('\r\n');
}

const AUDIT_HEADERS = ['Log ID', 'Timestamp', 'Severity', 'Action', 'Actor', 'Role', 'Organization', 'Details'];

export function buildAuditLogsCsv(logs) {
  const rows = logs.map((l) => [
    text(l.id), text(l.timestamp), text(l.severity), text(l.action),
    text(l.actor), text(l.actorRole), text(l.organizationId), text(l.details)
  ].join(','));
  return [AUDIT_HEADERS.map(text).join(','), ...rows].join('\r\n');
}

// Starts the browser download
function download(csvContent, fileName) {
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * @param responses   the evaluation rows to export
 * @param eventTitle  used for the file name
 * @param getEventTitle optional (eventId) => title, fills the "Event Title" column
 */
export function exportResponsesToCsv(responses, eventTitle = 'Event_Responses', getEventTitle, questionColumns = []) {
  if (!responses || responses.length === 0) {
    alert('No evaluation records available to export. (Check your filters, or wait until students submit evaluations.)');
    return;
  }
  const cleanTitle = String(eventTitle).replace(/[^a-zA-Z0-9_-]/g, '_');
  download(
    buildResponsesCsv(responses, getEventTitle, questionColumns),
    `${cleanTitle}_evaluations_${new Date().toISOString().slice(0, 10)}.csv`
  );
}

export function exportResponsesToPdf(responses, eventTitle = 'Event_Evaluations', getEventTitle = () => '', questionColumns = []) {
  if (!responses || responses.length === 0) {
    alert('No evaluation records available to export.');
    return;
  }

  const plain = (value) => String(value ?? '').normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\x20-\x7E]/g, '?');
  const wrap = (value, width = 88) => {
    const words = plain(value).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    words.forEach((inputWord) => {
      let word = inputWord;
      while (word.length > width) {
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, width));
        word = word.slice(width);
      }
      if (line && `${line} ${word}`.length > width) { lines.push(line); line = word; }
      else line = line ? `${line} ${word}` : word;
    });
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  };
  const lines = [
    plain(eventTitle).replace(/_/g, ' '),
    `${responses.length} evaluation${responses.length === 1 ? '' : 's'} | Generated ${new Date().toLocaleString()}`,
    ''
  ];
  responses.forEach((response, index) => {
    const ratings = response.ratings || {};
    const displayName = response.isAnonymous ? 'Anonymous' : (response.fullName || 'Unknown');
    lines.push(...wrap(`Evaluation ${index + 1} | ${getEventTitle(response.eventId)} | ${response.submittedAt ? new Date(response.submittedAt).toLocaleString() : ''}`));
    lines.push(...wrap(`Student: ${displayName} | ID: ${response.isAnonymous ? 'REDACTED' : (response.studentId || '')} | ${response.department || ''} | ${response.yearLevel || ''}`));
    lines.push(...wrap(`Overall: ${ratings.overall ?? ''}/5 | Recommendation: ${ratings.recommendScore ?? ''}/10 | Modality: ${response.modality || ''}`));
    lines.push(...wrap(`Program ratings (objectives, relevance, engagement, time): ${ratings.program?.objectives ?? ''}, ${ratings.program?.relevance ?? ''}, ${ratings.program?.activityEngagement ?? ''}, ${ratings.program?.timeManagement ?? ''}`));
    lines.push(...wrap(`Speaker ratings (mastery, delivery, Q&A): ${ratings.speakers?.mastery ?? ''}, ${ratings.speakers?.delivery ?? ''}, ${ratings.speakers?.qaHandling ?? ''}`));
    lines.push(...wrap(`Logistics ratings (registration, AV/venue, committee): ${ratings.logistics?.registration ?? ''}, ${ratings.logistics?.venueAudioVisual ?? ''}, ${ratings.logistics?.committeeHelpfulness ?? ''}`));
    questionColumns.filter(question => question.eventId === response.eventId).forEach((question) => {
      lines.push(...wrap(`${question.label}: ${getQuestionRating(ratings, question.ratingPath) || 'Not rated'} / 5`));
    });
    if (response.isEncrypted) lines.push('Written feedback: ECC encrypted (decrypt in the RSO dashboard)');
    else {
      lines.push(...wrap(`Highlights: ${response.comments?.highlights || ''}`));
      lines.push(...wrap(`Improvements: ${response.comments?.improvements || ''}`));
      lines.push(...wrap(`Future topics: ${response.comments?.futureTopics || ''}`));
    }
    lines.push(...wrap(`Feedback encryption: ${response.isEncrypted ? 'ECC encrypted' : 'Not encrypted'} | Review status: ${response.actionPlanStatus || 'IN_REVIEW'} | Verification: ${response.verificationCode || ''}`));
    lines.push('');
  });

  const pages = [];
  let page = [];
  lines.forEach((line) => {
    if (page.length >= 48) { pages.push(page); page = []; }
    page.push(line);
  });
  if (page.length || !pages.length) pages.push(page);
  const escapePdf = (line) => line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${4 + index * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  ];
  pages.forEach((pageLines, index) => {
    const pageObject = 4 + index * 2;
    const contentObject = pageObject + 1;
    const commands = ['BT', '/F1 9 Tf', '50 800 Td', '13 TL'];
    pageLines.forEach((line, lineIndex) => {
      if (lineIndex > 0) commands.push('T*');
      if (lineIndex === 0 && index === 0) commands.push('/F1 15 Tf');
      commands.push(`(${escapePdf(line)}) Tj`);
      if (lineIndex === 0 && index === 0) commands.push('/F1 9 Tf');
    });
    commands.push('ET');
    const stream = commands.join('\n');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObject} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(pdf.length); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach(offset => { pdf += `${String(offset).padStart(10, '0')} 00000 n \n`; });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${String(eventTitle).replace(/[^a-zA-Z0-9_-]/g, '_')}_evaluations_${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAuditLogsToCsv(logs) {
  if (!logs || logs.length === 0) {
    alert('No audit log records available to export.');
    return;
  }
  download(buildAuditLogsCsv(logs), `system_audit_logs_${Date.now()}.csv`);
}
// Builds and downloads a paginated PDF audit report without opening the print dialog.
export function exportAuditLogsToPdf(logs) {
  if (!logs || logs.length === 0) {
    alert('No audit log records available to export.');
    return;
  }

  const plain = (value) => String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\x20-\x7E]/g, '?');
  const wrap = (value, width = 88) => {
    const words = plain(value).split(/\s+/).filter(Boolean);
    const lines = [];
    let line = '';
    words.forEach((inputWord) => {
      let word = inputWord;
      while (word.length > width) {
        if (line) { lines.push(line); line = ''; }
        lines.push(word.slice(0, width));
        word = word.slice(width);
      }
      if (line && `${line} ${word}`.length > width) {
        lines.push(line);
        line = word;
      } else {
        line = line ? `${line} ${word}` : word;
      }
    });
    if (line) lines.push(line);
    return lines.length ? lines : [''];
  };
  const lines = [
    'SYSTEM AUDIT TRAIL',
    `${logs.length} record${logs.length === 1 ? '' : 's'} | Generated ${plain(new Date().toLocaleString())}`,
    ''
  ];
  logs.forEach((log, index) => {
    const timestamp = log.timestamp ? new Date(log.timestamp).toLocaleString() : '';
    lines.push(...wrap(`${index + 1}. ${timestamp} | ${log.severity || ''}`));
    lines.push(...wrap(`Action: ${log.action || ''}`));
    lines.push(...wrap(`Actor: ${log.actor || ''} | Role: ${log.actorRole || ''}`));
    lines.push(...wrap(`Organization: ${log.organizationId || ''}`));
    lines.push(...wrap(`Details: ${log.details || ''}`));
    lines.push('');
  });

  const pages = [];
  let page = [];
  lines.forEach((line) => {
    if (page.length >= 48) {
      pages.push(page);
      page = [];
    }
    page.push(line);
  });
  if (page.length || !pages.length) pages.push(page);

  const pdfEscape = (line) => line.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    `<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, index) => `${4 + index * 2} 0 R`).join(' ')}] >>`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  ];
  pages.forEach((pageLines, index) => {
    const pageObject = 4 + index * 2;
    const contentObject = pageObject + 1;
    const commands = ['BT', '/F1 9 Tf', '50 800 Td', '13 TL'];
    pageLines.forEach((line, lineIndex) => {
      if (lineIndex > 0) commands.push('T*');
      const size = lineIndex === 0 && index === 0 ? 15 : 9;
      if (size !== 9) commands.push(`/F1 ${size} Tf`);
      commands.push(`(${pdfEscape(line)}) Tj`);
      if (size !== 9) commands.push('/F1 9 Tf');
    });
    commands.push('ET');
    const stream = commands.join('\n');
    objects.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObject} 0 R >>`);
    objects.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
  });

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(pdf.length);
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  offsets.slice(1).forEach((offset) => {
    pdf += `${String(offset).padStart(10, '0')} 00000 n \n`;
  });
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `system_audit_logs_${new Date().toISOString().slice(0, 10)}.pdf`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}


