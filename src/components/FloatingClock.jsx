import { useEffect } from 'react';
import { mountClock, COMPANY_TIME_ZONE } from '@/lib/sywtc-clock';

/** Shared SYWTC floating clock (the same module every SYWTC app uses): shows the viewer's local time,
 *  lets them pick another timezone (remembered on this device) and shows company time (New York). */
export default function FloatingClock() {
  useEffect(() => { mountClock(); }, []);
  return null;
}

export function easternLongDate(d = new Date()) {
  return new Intl.DateTimeFormat('en-US', { timeZone: COMPANY_TIME_ZONE, weekday: 'long', month: 'long', day: 'numeric' }).format(d);
}
