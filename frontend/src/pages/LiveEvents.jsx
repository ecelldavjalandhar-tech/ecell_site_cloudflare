import React, { useCallback, useEffect, useState } from 'react';
import { Radio, CalendarDays } from 'lucide-react';
import { api } from '../services/api';
import EventCard from '../components/EventCard';
import { getEventState } from '../utils/eventStatus';
import { useRealtimeSync, useNowTick } from '../hooks/useRealtimeSync';

export default function LiveEvents() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const nowMs = useNowTick(15000);

  const loadEvents = useCallback(async (silent = false) => {
    const data = await api.getEvents({});
    setEvents(Array.isArray(data) ? data : []);
    if (!silent) setLoading(false);
  }, []);

  useEffect(() => {
    loadEvents(false);
  }, [loadEvents]);

  useRealtimeSync(() => loadEvents(true), { intervalMs: 10000, scopes: ['events', 'registrations'] });

  const liveEvents = events.filter((event) => {
    const state = getEventState(event, nowMs);
    return !state.isCompleted && ['live', 'ongoing'].includes(String(event.status || '').toLowerCase());
  });

  return (
    <div className="min-h-screen pt-28 pb-24">
      <section className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-4 border-b border-slate-200 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <span className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.18em] text-rose-600">
              <Radio className="h-4 w-4 animate-pulse" /> Live now
            </span>
            <h1 className="mt-2 text-3xl font-black text-slate-900 sm:text-4xl">Live Events</h1>
          </div>
          <p className="max-w-md text-sm leading-6 text-slate-500">
            Live sessions, streams and on-campus activities will appear here when they are marked live.
          </p>
        </div>

        {loading ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((item) => <div key={item} className="h-80 animate-pulse rounded-3xl bg-slate-100" />)}
          </div>
        ) : liveEvents.length > 0 ? (
          <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {liveEvents.map((event) => <EventCard key={event.id} event={event} nowMs={nowMs} />)}
          </div>
        ) : (
          <div className="mx-auto max-w-xl rounded-[2rem] border border-slate-200 bg-white p-8 text-center shadow-sm">
            <CalendarDays className="mx-auto h-10 w-10 text-[#a95532]" />
            <h2 className="mt-4 text-xl font-black text-slate-900">No events are live right now</h2>
            <p className="mt-2 text-sm text-slate-500">Check back soon or explore upcoming events and DAV Summit.</p>
          </div>
        )}
      </section>
    </div>
  );
}
