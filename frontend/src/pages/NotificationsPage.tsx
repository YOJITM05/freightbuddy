import React, { useState } from 'react';
import { CircleAlert, Info, TriangleAlert } from 'lucide-react';
import { acknowledgeNotification, clearAllNotifications, triggerDemoNotification } from '../api/notifications';
import { AlertItem, AlertSummaryResponse } from '../types/notification';
import { Band, Loading, Problem } from '../ui/Band';
import { Choices, Count } from '../ui/motion';
import { toast } from '../ui/toast';
import { clock, plainAlert } from '../lib/format';

interface Props {
  token: string;
  canControl: boolean;
  data: AlertSummaryResponse | null;
  error: string | null;
  refresh: () => Promise<void>;
}

type Filter = 'all' | 'unread' | 'critical' | 'warning';

const LOOK = {
  critical: { icon: CircleAlert, tone: 'bad', label: 'Urgent' },
  warning: { icon: TriangleAlert, tone: 'late', label: 'Warning' },
  info: { icon: Info, tone: 'info', label: 'Update' },
} as const;

export const NotificationsPage: React.FC<Props> = ({ token, canControl, data, error, refresh }) => {
  const [filter, setFilter] = useState<Filter>('all');
  const [busy, setBusy] = useState<string | null>(null);

  if (!data) return error ? <Problem text={error} onRetry={refresh} /> : <Loading text="Loading your alerts" />;

  const run = async (name: string, job: () => Promise<unknown>, done: string, failed: string) => {
    setBusy(name);
    try {
      await job();
      await refresh();
      if (done) toast(done);
    } catch {
      toast(failed, true);
    } finally {
      setBusy(null);
    }
  };

  const match = (a: AlertItem, f: Filter) => f === 'all' || (f === 'unread' ? !a.is_read : a.severity === f);
  const count = (f: Filter) => data.alerts.filter((a) => match(a, f)).length;
  const shown = data.alerts.filter((a) => match(a, filter));

  return (
    <>
      <Band
        title={data.unread_count ? <><Count value={data.unread_count} /> unread {data.unread_count === 1 ? 'alert' : 'alerts'}</> : 'No unread alerts'}
        lead="Stops, delays and changed arrival times, newest first."
        action={canControl && (
          <button type="button" className="btn btn--amber" disabled={busy !== null} aria-busy={busy === 'demo'} onClick={() => run('demo', () => triggerDemoNotification(token), '', 'The test alert was not sent. Try again.')}>Send a test alert</button>
        )}
      />
      {error && <Problem text={`${error} What you see may be out of date.`} onRetry={refresh} />}
      <div className="tools">
        <Choices<Filter>
          label="Which alerts to show"
          value={filter}
          onChange={setFilter}
          options={[
            { key: 'all', label: 'All', count: count('all') },
            { key: 'unread', label: 'Unread', count: count('unread') },
            { key: 'critical', label: 'Urgent', count: count('critical') },
            { key: 'warning', label: 'Warnings', count: count('warning') },
          ]}
        />
        {data.unread_count > 0 && (
          <button type="button" className="btn btn--line" disabled={busy !== null} aria-busy={busy === 'clear'} onClick={() => run('clear', () => clearAllNotifications(token), 'Your alerts are marked as read.', 'The alerts were not marked as read. Try again.')}>Mark mine as read</button>
        )}
      </div>
      {shown.length === 0 && <div className="empty"><p>{filter === 'all' ? 'Nothing yet. An alert appears here when one of your trains stops or its arrival time changes.' : 'No alerts of this kind.'}</p></div>}
      <ul className="alerts">
        {shown.map((a) => {
          const look = LOOK[a.severity] ?? LOOK.info, Icon = look.icon;
          return (
            <li key={a.id} className={a.is_read ? 'is-read' : ''}>
              <span className={`alerts__icon tone-${look.tone}`}><Icon aria-hidden="true" /></span>
              <div>
                <p className="alerts__meta"><b>{look.label}</b>{a.rake_number && a.rake_number !== 'SYSTEM' && <span>{a.rake_number}</span>}<time dateTime={a.created_at}>{clock(a.created_at)}</time></p>
                <p>{plainAlert(a.message)}</p>
              </div>
              {!a.is_read && <button type="button" className="btn btn--line btn--small" disabled={busy !== null} onClick={() => run(`a${a.id}`, () => acknowledgeNotification(token, a.id), '', 'The alert was not marked as read. Try again.')}>Mark read</button>}
            </li>
          );
        })}
      </ul>
    </>
  );
};
