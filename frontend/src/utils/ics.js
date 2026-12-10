// Builds an RFC 5545 calendar file for one interview (default length 1 hour)
const esc = (s = '') => String(s).replace(/([,;\\])/g, '\\$1').replace(/\r?\n/g, '\\n');
const stamp = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');

export const interviewToIcs = ({ id, title, date, time, link, notes, durationMin = 60 }) => {
  const [h, m] = (time || '09:00').split(':').map(Number);
  const start = new Date(date); start.setHours(h, m || 0, 0, 0);
  const end = new Date(start.getTime() + durationMin * 60000);
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hirely//Interview//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT',
    `UID:${id}@hirely`, `DTSTAMP:${stamp(new Date())}`, `DTSTART:${stamp(start)}`, `DTEND:${stamp(end)}`,
    `SUMMARY:${esc(title)}`, `DESCRIPTION:${esc([notes, link && `Join: ${link}`].filter(Boolean).join('\n'))}`, link ? `URL:${link}` : '',
    'BEGIN:VALARM', 'TRIGGER:-PT30M', 'ACTION:DISPLAY', 'DESCRIPTION:Interview in 30 minutes', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR']
    .filter(Boolean).join('\r\n');
};

export const downloadIcs = (event) => {
  const url = URL.createObjectURL(new Blob([interviewToIcs(event)], { type: 'text/calendar;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'interview.ics' });
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};
