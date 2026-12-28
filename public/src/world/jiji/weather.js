// What falls from the sky, and where: petals on the way down, nothing at all inside the tunnel, rain everywhere else when it rains.
export function weather(ctx) {
  const rain = ctx.v.weather?.[1] || 0,
    S = at => ctx.track.sAt(at);
  const places = [
    { from: S(7.1), to: S(9.3), falls: { petals: 0.5, ...(rain && { rain }) }, amount: 1 },
    { from: S(17.68), to: S(20.52), falls: null, amount: 0 },
  ];
  const open = rain ? { falls: 'rain', amount: rain } : { falls: null, amount: 0 };
  let now = open;
  ctx.update((dt, time, { player }) => {
    if (!player) return;
    const here = places.find(p => player.s > p.from && player.s < p.to) || open;
    if (here === now) return;
    now = here;
    ctx.fx?.weather(here.falls, here.amount, here === places[1] ? 0.15 : 0.8);
  });
}
