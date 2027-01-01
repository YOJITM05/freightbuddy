/** The server sends UTC times without a zone mark, so the browser would read them as local time. */
export function parseTime(iso: string): Date {
  return new Date(/(Z|[+-]\d\d:?\d\d)$/.test(iso) ? iso : `${iso}Z`);
}

/** "7:45 pm", with the day added when it is not today. */
export function clock(iso?: string | null): string {
  if (!iso) return 'Not known';
  const d = parseTime(iso);
  if (Number.isNaN(d.getTime())) return 'Not known';
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true });
  const today = new Date();
  if (d.toDateString() === today.toDateString()) return time;
  today.setDate(today.getDate() + 1);
  if (d.toDateString() === today.toDateString()) return `${time}, tomorrow`;
  return `${time}, ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`;
}

export function duration(minutes: number): string {
  const m = Math.round(minutes);
  if (m < 60) return `${m} min`;
  const days = Math.floor(m / 1440), h = Math.floor((m % 1440) / 60), rest = m % 60;
  if (days) return h ? `${days} d ${h} h` : `${days} d`;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

/** "2:46 am and 5:50 am, tomorrow": the day is said once when both share it. */
export const both = (a: string, b: string) => {
  const [first, ...day] = clock(a).split(', ');
  const second = clock(b);
  return `${day.join(', ') === second.split(', ').slice(1).join(', ') ? first : clock(a)} and ${second}`;
};

export type Tone = 'good' | 'late' | 'bad';

/** Turns the server's status into words and a colour. The server alone decides what counts as late. */
export function describe(status: string, delayMinutes: number): { tone: Tone; label: string; stopped: boolean } {
  const key = status.toLowerCase();
  const stopped = key === 'halted', onTime = key === 'on time';
  const tone: Tone = stopped ? 'bad' : onTime ? 'good' : 'late';
  const label = stopped ? 'Stopped' : onTime ? 'On time' : `${duration(delayMinutes)} late`;
  return { tone, label, stopped };
}

/** "Western Dedicated Freight Corridor (JNPT–Dadri)" -> name and ends, for narrow screens. */
export function corridor(name: string): { name: string; ends: string } {
  const [, title = name, ends = ''] = name.match(/^(.*?)\s*(?:\((.*)\))?$/) ?? [];
  return { name: title.replace('Dedicated Freight Corridor', 'corridor').replace(/\bDFC\b/, 'corridor'), ends: ends.replace(/–/g, ' to ') };
}

/** Alert text arrives with an emoji and a shouted prefix. Keep only the message. */
export function plainAlert(message: string): string {
  return message.replace(/^[^A-Za-z]*(CONTROL ROOM ALERT|CUSTOMER UPDATE|OPERATIONAL WARNING)\s*:\s*/i, '').replace(/^[^\p{L}\p{N}#]+/u, '').replace(/#(?=[A-Z])/g, '');
}
