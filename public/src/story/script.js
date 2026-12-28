// Every word of the story, and every comment on a race. Plain and short: nobody has time to read while driving.
// STORY is a few sentences on the screen before an event, the first time it is driven; the lines with a colon are captions in the film at the summit.
// COMMENTS come up at the top of the screen while you drive, one line with an icon: { on: trigger, icon, text }. Each comes once per race unless `again` (seconds) lets it back.
// Nobody reads them out. The only things called aloud are the laps (game/race.js).
// Triggers: grid, lead, lost-lead, last, at:0.35 (share of lap 1), at:0.35@2 (lap 2), cp:5.2@2 (control point 5.2 of the road, lap 2),
//           two-left, storm-near, storm-far, cold, sunrise, train, lights:N, drove-on:N
// { on, teach: 'gas' | 'drift' | 'boost' } shows which key or button that is instead, until the first race is won.
export const CAST = {
  nuru: { name: 'Bibi Nuru', color: '#C2451E' },
  zawadi: { name: 'Zawadi', color: '#12B5AE' },
  baraka: { name: 'Baraka', color: '#B5542A' },
  achieng: { name: 'Achieng', color: '#5B3FD0' },
  naserian: { name: 'Naserian', color: '#D9577A' },
  radi: { name: 'Radi', color: '#E8501A' },
  sable: { name: 'Director Sable', color: '#3A3F4A' },
  kivuli: { name: 'Kivuli', color: '#15131F' },
  you: { name: 'You', color: '#E0221B' },
};

export const STORY = {
  'pwani-1':
    'A golden egg has landed in your car. It belongs to the Sunbird, and it only hatches at the top of the mountain. The Rift Rally goes there. Win your way up, and keep the egg warm.',
  'pwani-2': 'Six champions each hold a gold feather. You need all six to reach the summit. Zawadi has the first one. Beat her on her own road.',
  'nyika-1': 'Zawadi gave you her feather, and she is coming along. Baraka has the second one. His road is red dirt, and the car will slide.',
  'nyika-2':
    'A dust storm is coming. Baraka has to close the water pump before it fills with sand. Stay ahead of the dust, and his feather is yours.',
  'jiji-1': 'You have two feathers. The city races at night, on wet roads, in the middle of the traffic. Achieng is the champion here.',
  'jiji-2': 'Achieng has the third feather. She races to music: on every big beat, a ring of sound comes down the road. Drift or boost through it.',
  'ziwa-1':
    'You have three feathers, and somebody is watching you drive: Sable, who runs a company called Eclipse. At the lake, the last car drops out every 22 seconds.',
  'ziwa-2': 'Naserian has the fourth feather. She has heard another car on this road at night. It drives exactly like you.',
  'moto-1':
    'The other car is called Kivuli. It has no driver. Sable built it, and it has been learning from you since the first race. The road goes on through the lava.',
  'moto-2': 'Radi has the fifth feather. Lightning hits this road all the time. Stay off the ground where it glows.',
  'kilele-1':
    'Bibi Nuru, who fixed your car, has the last feather. She once won this race and drove past a car stuck in the snow. Sable was in it. Her egg went cold and never hatched. Keep yours warm.',
  'kilele-2': 'Sable has sent Kivuli to the summit. It knows every corner you have ever taken. Beat it to the top.',
  'nyota-1':
    'The egg has hatched, and the Sunbird has left a road across the stars. Kivuli drives with you now. Everybody is here, and there is nothing left to win.',
  'kilele-2:stop': 'Kivuli is stuck in the snow. You have a rope.',
  'kilele-2:pulled': 'You had already won. You stopped anyway.',
  'kilele-2:hatch': 'The egg never needed speed. It needed warmth.',
  'kilele-2:after': 'This time, Bibi Nuru stops for Sable too.',
};

/** In every race against others. */
export const PLACES = [
  { on: 'lead', icon: 'up', text: 'You are in the lead', again: 25 },
  { on: 'lost-lead', icon: 'down', text: 'You lost the lead', again: 25 },
  { on: 'last', icon: 'down', text: 'You are last', again: 40 },
];
export const COMMENTS = {
  'pwani-1': [
    { on: 'grid', teach: 'gas' },
    { on: 'at:0.07', teach: 'drift' },
    { on: 'at:0.22', icon: 'spark', text: 'Let go when the sparks turn gold' },
    { on: 'at:0.42', teach: 'boost' },
    { on: 'at:0.64', icon: 'jump', text: 'Jump ahead. Keep your speed' },
    { on: 'at:0.80', icon: 'egg', text: 'When the egg is full, boost' },
  ],
  'nyika-1': [
    { on: 'at:0.12', icon: 'slide', text: 'Dirt road. Let the car slide' },
    { on: 'train', icon: 'train', text: 'The evening train' },
  ],
  'nyika-2': [
    { on: 'storm-near', icon: 'storm', text: 'The dust is close. Boost', again: 14 },
    { on: 'storm-far', icon: 'storm', text: 'You are clear of the dust' },
    { on: 'cp:16', icon: 'drop', text: 'The pump is closed' },
  ],
  'jiji-1': [{ on: 'at:0.03', icon: 'slide', text: 'Wet road. Watch the traffic' }],
  'jiji-2': [{ on: 'at:0.03', icon: 'note', text: 'Drift or boost through the rings' }],
  'ziwa-1': [{ on: 'two-left', icon: 'flag', text: 'Only two cars left' }],
  'ziwa-2': [{ on: 'at:0.03', icon: 'drop', text: 'Bubbles mean a geyser is coming' }],
  'moto-1': [],
  'moto-2': [{ on: 'at:0.03', icon: 'bolt', text: 'Lightning strikes where it glows' }],
  'kilele-1': [
    { on: 'at:0.03', icon: 'fire', text: 'Drive past the fires to warm the egg' },
    { on: 'cold', icon: 'snow', text: 'The egg is going cold. Drift', again: 16 },
  ],
  'kilele-2': [{ on: 'sunrise', icon: 'sun', text: 'Sunrise' }],
  'nyota-1': [{ on: 'train', icon: 'train', text: 'The night train' }],
  'kilele-2:free': [
    { on: 'finish', icon: 'flag', text: 'You won. Keep driving' },
    { on: 'lights:1', icon: 'lamp', text: 'A car is off the road' },
    { on: 'drove-on:1', icon: 'lamp', text: 'It is still stuck back there' },
    { on: 'lights:2', icon: 'lamp', text: 'Stop beside the lights' },
  ],
};
/** "Just drive": what it is that you are passing. [where on the road, what it is] */
const SIGHTS = {
  pwani: [
    ['cp:6.2', 'Coral reef under the water'],
    ['cp:7.5', 'The old fort gate'],
    ['cp:13.7', 'The lighthouse'],
    ['cp:19.6', 'Jump over the harbour'],
  ],
  nyika: [
    ['cp:7.5', 'Baobab trees'],
    ['cp:9.3', 'Zebra'],
    ['cp:15.3', 'The airstrip'],
    ['cp:22.1', 'Elephants at the river'],
  ],
  jiji: [
    ['cp:7.7', 'Jacaranda trees in flower'],
    ['cp:11.9', 'The matatu stage'],
    ['cp:15.4', 'The big roundabout'],
    ['cp:18.2', 'The tunnel'],
  ],
  ziwa: [
    ['cp:4.6', 'Flamingos'],
    ['cp:7.4', 'Fever trees'],
    ['cp:13.4', 'Hot springs'],
  ],
  moto: [
    ['cp:.9', 'Steam pipes from the power station'],
    ['cp:6.6', 'Basalt columns'],
    ['cp:14', 'Obsidian: glass from a volcano'],
  ],
  kilele: [
    ['cp:8', 'Giant groundsels'],
    ['cp:12.2', 'The glacier'],
    ['cp:20.7', 'The fires'],
  ],
  nyota: [
    ['cp:6.4', 'The loop'],
    ['cp:15.4', 'An elephant made of stars'],
  ],
};
for (const world in SIGHTS) COMMENTS['stroll:' + world] = SIGHTS[world].map(([on, text]) => ({ on, icon: 'look', text }));

export const CREDITS = [
  ['Turbo Dash: Sunbird', 'A Liam Project'],
  ['It began as', 'four flat lanes and one red car'],
  ['Drivers', 'Zawadi, Baraka, Achieng, Naserian, Radi and you'],
  ['Workshop', 'Bibi Nuru'],
  ['The shadow', 'Kivuli'],
  ['The road', 'Pwani, Nyika, Jiji, Ziwa, Moto, Kilele'],
  ['Everything you saw', 'drawn in code, no pictures'],
  ['Everything you heard', 'played live, no recordings'],
  ['Letters', 'Tac One and Danfo by Afrotype, Barlow by Jeremy Tribby'],
  ['Three-dimensional engine', 'three.js'],
  ['With respect to', 'the Safari Rally, the kanga makers of the coast, and everyone who ever stopped for a stranger on the road'],
];
