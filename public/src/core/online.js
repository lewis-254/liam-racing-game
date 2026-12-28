// Optional shared times and Endless Dash scores. Uses the same Supabase project as the first game but its own table, which exists only once
// docs/leaderboard.sql has been run. Until then (or offline) every call quietly returns nothing and the game keeps local bests.
import { save } from './save.js';
const URL = 'https://jjvnnrxkavebegxrzwvw.supabase.co/rest/v1',
  KEY =
    'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Impqdm5ucnhrYXZlYmVneHJ6d3Z3Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyNDEyMTMsImV4cCI6MjA5NTgxNzIxM30.audqMxIEb8YEUxM6uRPBkAYBai8OVvrXXcvVnKlJxL4';
let state = 'unknown';
const cache = new Map();
const call = async (path, o = {}) => {
  const ctl = new AbortController(),
    to = setTimeout(() => ctl.abort(), 5000);
  try {
    return await fetch(URL + path, {
      ...o,
      signal: ctl.signal,
      headers: { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' },
    });
  } finally {
    clearTimeout(to);
  }
};
const allowed = () =>
  state !== 'off' && save.data.settings.online !== false && location.hostname !== 'localhost' && !/^(127|192|10)\./.test(location.hostname);
/** The name on the boards. Whoever typed none is a Racer there. */
export const nick = () => (save.data.name?.trim() || 'Racer').slice(0, 12);
export const online = {
  get on() {
    return state === 'on';
  },
  /** best ten on a board: 'dash' or 'trial:pwani' */
  async top(board, n = 10) {
    if (!allowed()) return null;
    try {
      const dir = board === 'dash' ? 'desc' : 'asc',
        r = await call(`/sunbird_scores?select=nickname,value,car&board=eq.${encodeURIComponent(board)}&order=value.${dir}&limit=${n}`);
      if (!r.ok) {
        state = 'off';
        return null;
      }
      state = 'on';
      const list = await r.json();
      cache.set(board, list);
      return list;
    } catch {
      return cache.get(board) || null;
    }
  },
  async submit(board, { value, car }) {
    if (!allowed() || !(value > 0)) return;
    if (state === 'unknown') await online.top(board, 1);
    if (state !== 'on') return;
    try {
      await call('/rpc/sunbird_submit', {
        method: 'POST',
        body: JSON.stringify({ p_board: board, p_nickname: nick(), p_value: value, p_car: car }),
      });
    } catch {
      /* local bests are kept anyway */
    }
  },
};
