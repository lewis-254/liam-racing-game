// Every word anyone says.
// SCENES play before and after events. RADIO lines play while you drive: { on: trigger, who, mood, text }. Each fires once per race unless `again`.
// Triggers: grid (grid-thumbs instead, for whoever has no gas to press), go, lap:N, final, lead, lost-lead, last, pass, passed, jump, sunbird, nearmiss:N, wall:N, finish, at:0.35 (share of lap 1), at:0.35@2 (lap 2), cp:5.2@2 (control point 5.2 of the road, lap 2),
//           out, two-left, storm-near, storm-far, bass, bass-miss, geyser, geyser-ride, strike, cold, fire, sunrise, shadow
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
const L = (who, mood, text, extra) => ({ who, mood, text, ...extra });

export const SCENES = {
  // ── the garage, after the prologue ─────────────────────────────────────────
  intro: {
    place: 'garage',
    lines: [
      L('nuru', 'neutral', 'Come in, come in. Mind the oil.'),
      L('nuru', 'warm', 'So. A golden egg, on your four flat lanes. And you caught it. In a moving car.'),
      L('nuru', 'neutral', 'The Sunbird lays one every hundred years. It hatches on top of the mountain, or it does not hatch.'),
      L('nuru', 'warm', 'The Rift Rally goes there. From the sea to the snow. Take Farasi, the red one. And belt the egg in.'),
    ],
  },

  // ── Pwani ──────────────────────────────────────────────────────────────────
  'pwani-1:before': {
    place: 'track',
    lines: [
      L('zawadi', 'laugh', 'Is that the old woman\u2019s car? Does it still have floors?'),
      L('nuru', 'stern', 'Bibi, to you.'),
      L('zawadi', 'shock', 'Sorry, Bibi. Bibi, is that an egg?'),
      L('nuru', 'neutral', 'It is a passenger.'),
    ],
  },
  'pwani-1:after': {
    place: 'track',
    lines: [
      L('zawadi', 'shock', 'Okay. Okay. Who taught you that?'),
      L('nuru', 'warm', 'Four flat lanes taught it.'),
      L('zawadi', 'neutral', 'I\u2019ve got the coast feather, you know. The gold one. If you want it, you race me for it. Just us.'),
      L('nuru', 'neutral', 'She will cut the harbour corner. She always does.'),
      L('zawadi', 'stern', 'I can hear you, Bibi.'),
    ],
  },
  'pwani-2:before': {
    place: 'track',
    lines: [
      L('zawadi', 'laugh', 'Same road. No crowd. No excuses.'),
      L('zawadi', 'warm', 'If you sit right behind me, my air pulls you along. I\u2019m telling you because I\u2019m nice.'),
      L('zawadi', 'laugh', 'And because you won\u2019t manage it.'),
    ],
  },
  'pwani-2:after': {
    place: 'track',
    lines: [
      L('zawadi', 'sad', 'Nobody has taken that off me in three years.'),
      L('zawadi', 'warm', 'Here. Feel it, it\u2019s warm. It\u2019s been warm all my life and I never knew what for.'),
      L('zawadi', 'neutral', 'There was a car here last month. Black. No windows. It did one lap behind me, and then it just knew.'),
      L('nuru', 'stern', 'Knew what?'),
      L('zawadi', 'sad', 'My line. My exact line. Then it was gone.'),
      L('zawadi', 'laugh', 'Anyway, I\u2019m coming with you. Somebody has to drive something interesting.'),
    ],
  },

  // ── Nyika ──────────────────────────────────────────────────────────────────
  'nyika-1:before': {
    place: 'track',
    lines: [
      L('baraka', 'neutral', 'You will have heard the saying. Hurry, hurry has no baraka.'),
      L('baraka', 'laugh', 'Well. I am Baraka.'),
      L('zawadi', 'stern', 'He does this to everybody.'),
      L('baraka', 'warm', 'The road here is red, and it moves. Do not fight it. Slide. And be polite to the elephants.'),
      L('baraka', 'neutral', 'You will be racing the evening train as well. The driver is my cousin. He cheats.'),
    ],
  },
  'nyika-1:after': {
    place: 'track',
    lines: [
      L('baraka', 'warm', 'That was good driving. The elephants stopped to look. They never stop to look.'),
      L('baraka', 'neutral', 'You want my feather. It is in the truck, and the truck is at the far pump.'),
      L('baraka', 'shock', 'And that is the biggest dust storm I have seen in my life. Susu, tell them to wait.'),
      L('nuru', 'sad', 'I would. The egg will not.'),
    ],
  },
  'nyika-2:before': {
    place: 'track',
    lines: [
      L('baraka', 'neutral', 'Forty families drink from that pump. If the pipe fills with sand, nobody drinks this week.'),
      L('baraka', 'warm', 'I am going out to close it. I am slow. You are not.'),
      L('nuru', 'stern', 'Stay in front of it and do not look back. It is only weather until it touches you.'),
    ],
  },
  'nyika-2:after': {
    place: 'track',
    lines: [
      L('baraka', 'laugh', 'Closed! Not one spoon of sand!'),
      L('baraka', 'warm', 'Here. My mother wore it in her hat.'),
      L('baraka', 'neutral', 'You could have gone straight up the road, you know. You would have saved a day.'),
      L('nuru', 'sad', 'Yes. Some people would have.'),
      L('baraka', 'sad', 'Are you all right, Susu?'),
      L('nuru', 'stern', 'There is dust in my eye. There is dust in everybody\u2019s eye. Drive.'),
    ],
  },

  // ── Jiji ───────────────────────────────────────────────────────────────────
  'jiji-1:before': {
    place: 'track',
    lines: [
      L('achieng', 'laugh', 'Good evening Jiji! This is Kasi FM, and tonight we have a guest!'),
      L('achieng', 'warm', 'Red car. No sponsors. And in the passenger seat, wearing a seat belt, an egg!'),
      L('zawadi', 'neutral', 'She\u2019s going to talk for the whole race, isn\u2019t she.'),
      L('achieng', 'laugh', 'The WHOLE race, darling!'),
      L('achieng', 'warm', 'And Shosh Nuru! I can hear you frowning. Welcome back to the city!'),
      L('nuru', 'neutral', 'Mind the matatus. They will not mind you.'),
    ],
  },
  'jiji-1:after': {
    place: 'track',
    lines: [
      L('achieng', 'laugh', 'They\u2019re asking for you by name! I told them I don\u2019t know your name. They\u2019ve made one up!'),
      L('achieng', 'stern', 'One thing, though. See that billboard? Eclipse. They want to buy my frequency.'),
      L('achieng', 'neutral', 'They say they have a driver who never gets tired. I said, so does my aunt.'),
      L('achieng', 'warm', 'Come back tomorrow. You, me and the bass.'),
    ],
  },
  'jiji-2:before': {
    place: 'track',
    lines: [
      L('achieng', 'neutral', 'House rules. When the beat drops, a ring comes down the road.'),
      L('achieng', 'warm', 'Drift through it or boost through it. Sit there, and it will sit on you.'),
      L('achieng', 'laugh', 'The feather is on my aerial. Why do you think the signal\u2019s so good?'),
    ],
  },
  'jiji-2:after': {
    place: 'track',
    lines: [
      L('achieng', 'warm', 'Take it. The station will sound strange for a week. I\u2019ll tell them it\u2019s art.'),
      L('sable', 'neutral', 'Good evening. This is no longer Kasi FM.'),
      L('sable', 'neutral', 'My name is Sable. I run a company called Eclipse. I have been watching you drive, and I wanted to thank you.'),
      L('sable', 'warm', 'You have been very useful.'),
      L('achieng', 'shock', 'How is he on my frequency? Sir! How are you on my FREQUENCY?'),
      L('nuru', 'shock', 'Sable.'),
      L('zawadi', 'neutral', 'Bibi? You know him?'),
      L('nuru', 'sad', 'Drive. We will talk at the lake.'),
    ],
  },

  // ── Ziwa ───────────────────────────────────────────────────────────────────
  'ziwa-1:before': {
    place: 'track',
    lines: [
      L('naserian', 'neutral', 'Please don\u2019t rev. They startle.'),
      L('naserian', 'neutral', 'There are one million, two hundred thousand of them. Yesterday there were one million, four hundred.'),
      L('naserian', 'sad', 'The ground is cooling. The birds feel it before my instruments do. I think your passenger is the reason, Koko.'),
      L('nuru', 'sad', 'It is not warm enough. Not yet.'),
      L('naserian', 'warm', 'Then we should warm it. Last car still driving gets the whole shore.'),
    ],
  },
  'ziwa-1:after': {
    place: 'track',
    lines: [
      L('naserian', 'warm', 'Two hundred thousand came back while you were driving. I counted twice.'),
      L('zawadi', 'stern', 'Bibi. You said we would talk at the lake.'),
      L('nuru', 'neutral', 'I did say that.'),
      L('nuru', 'neutral', 'It is a big lake.'),
      L('zawadi', 'stern', 'Bibi.'),
      L('nuru', 'sad', 'Not yet, child.'),
    ],
  },
  'ziwa-2:before': {
    place: 'track',
    lines: [
      L('naserian', 'neutral', 'People say the geysers are random. They mean they haven\u2019t listened.'),
      L('naserian', 'warm', 'Bubbles. Then one second. Then the sky. You may go around them.'),
      L('naserian', 'laugh', 'Or you may go up.'),
    ],
  },
  'ziwa-2:after': {
    place: 'track',
    lines: [
      L('naserian', 'warm', 'My feather. I kept it in a drawer marked \u201Cunexplained\u201D.'),
      L('naserian', 'neutral', 'Something else goes in that drawer now. I left a recorder by the road this morning. It heard two of you.'),
      L('zawadi', 'shock', 'Two?'),
      L('naserian', 'neutral', 'You went past. Eleven minutes later, you went past again. Same gears. Same corner. Same small mistake.'),
      L('naserian', 'sad', 'The second one had no heartbeat.'),
      L('nuru', 'sad', 'Kivuli. The shadow. So he finished it.'),
    ],
  },

  // ── Moto ───────────────────────────────────────────────────────────────────
  'moto-1:before': {
    place: 'track',
    lines: [
      L('radi', 'laugh', 'WELCOME to the gate! On your left, rock! On your right, rock! Underneath, don\u2019t ask!'),
      L('radi', 'shock', 'Kogo! They told me you were dead!'),
      L('nuru', 'warm', 'They told me you had eyebrows.'),
      L('radi', 'laugh', 'There\u2019s a part of the road where there isn\u2019t any road. You\u2019ll want to be going quite fast for that part.'),
    ],
  },
  'moto-1:after': {
    place: 'track',
    lines: [
      L('radi', 'neutral', 'You drive like it, you know. The black one.'),
      L('radi', 'sad', 'No. That\u2019s the wrong way round. It drives like you.'),
      L(
        'radi',
        'sad',
        'I was its first. Two years I drove for Eclipse, and it sat behind me and watched. Every stupid thing it does, it got from me.',
      ),
      L('radi', 'neutral', 'Then Sable stopped calling. It had found somebody better to watch.'),
      L('zawadi', 'neutral', 'Who?'),
      L('radi', 'stern', 'Who do you think? It\u2019s been behind you since the sea.'),
    ],
  },
  'moto-2:before': {
    place: 'track',
    lines: [
      L('radi', 'laugh', 'My feather\u2019s on top of the tall column. Lightning goes there first. So do I!'),
      L('radi', 'warm', 'Where the ground glows, don\u2019t be. That\u2019s the lesson. That\u2019s the entire lesson.', {
        sw: 'Dawa ya moto ni moto',
        en: 'The cure for fire is fire',
      }),
    ],
  },
  'moto-2:after': {
    place: 'track',
    lines: [
      L('radi', 'warm', 'That\u2019s five. There\u2019s one more. Whoever won the summit last should have it.'),
      L('nuru', 'sad', 'I have it.'),
      L(
        'nuru',
        'sad',
        'Forty-one years ago I took an egg up that mountain. I was winning. And forty metres from the top I saw a car off the road, with its lights on.',
      ),
      L('nuru', 'sad', 'I told myself someone else would stop.'),
      L('nuru', 'sad', 'I won. They gave me a cup. The egg went cold in my hands, and I never knew why.'),
      L('zawadi', 'sad', 'Who was in the car?'),
      L('nuru', 'sad', 'A young driver. Very polite. His name was Sable.'),
    ],
  },

  // ── Kilele ─────────────────────────────────────────────────────────────────
  'kilele-1:before': {
    place: 'track',
    lines: [
      L('nuru', 'neutral', 'Here is the sixth feather. I have carried it long enough.'),
      L('nuru', 'neutral', 'It is cold up there and the egg will feel it. Slide, fly, find the fires. What warms you warms the egg.'),
      L('zawadi', 'sad', 'What if we\u2019re too slow?'),
      L('nuru', 'warm', 'Then we are slow together. That is not the worst thing that can happen on a mountain. I have seen the worst thing.'),
    ],
  },
  'kilele-1:after': {
    place: 'track',
    lines: [
      L('sable', 'neutral', 'Forty-one years. You look well, Nuru.'),
      L('nuru', 'sad', 'Sable. I saw your lights.'),
      L('sable', 'neutral', 'I know you did. I saw yours. They didn\u2019t slow down.'),
      L('nuru', 'sad', 'I am sorry.'),
      L('sable', 'sad', 'Eleven hours on that ledge. I wasn\u2019t angry. I just thought: a machine would not have told itself a story about it.'),
      L('sable', 'neutral', 'So I built one. It is very good. It had an excellent teacher.'),
      L('sable', 'neutral', 'The sun is up in an hour. Do bring your egg.'),
    ],
  },
  'kilele-2:before': {
    place: 'track',
    lines: [
      L('nuru', 'neutral', 'It has your line. It has your hands. Every corner you ever took, it took.'),
      L('zawadi', 'shock', 'Then how do you beat it?'),
      L('nuru', 'warm', 'It knows what you did. It does not know what you will do.'),
      L('nuru', 'warm', 'I am going to be quiet now. You do not need me for this part.'),
    ],
  },
  // played when the player has stopped for the lights in the snow
  'kilele-2:stop': {
    place: 'live',
    lines: [
      L('zawadi', 'sad', 'It\u2019s stuck. It\u2019s only a machine. It just looks so stuck.'),
      L('nuru', 'warm', 'There is a rope behind the seat. There has always been a rope behind the seat.'),
    ],
  },
  'kilele-2:pulled': {
    place: 'live',
    lines: [L('sable', 'shock', 'Why would you do that? You had won. It\u2019s a machine.'), L('nuru', 'warm', 'Its lights were on.')],
  },
  'kilele-2:hatch': {
    place: 'live',
    lines: [
      L('nuru', 'shock', 'Oh.'),
      L('nuru', 'sad', 'Oh, you foolish old woman. All those years, I thought it wanted wind.'),
      L('nuru', 'warm', 'It wanted warmth.'),
    ],
  },
  'kilele-2:after': {
    place: 'live',
    lines: [L('sable', 'sad', 'Nobody stopped.'), L('nuru', 'sad', 'I know. I am stopping now.'), L('nuru', 'warm', 'Get in. You will freeze.')],
  },

  // ── Nyota ──────────────────────────────────────────────────────────────────
  'nyota-1:before': {
    place: 'track',
    lines: [
      L('achieng', 'laugh', 'Good morning Jiji! Good morning Nyika! Good morning everybody with a window! Look up! There is a ROAD!'),
      L('baraka', 'shock', 'Is it safe?'),
      L('naserian', 'warm', 'It\u2019s made of light.'),
      L('baraka', 'neutral', 'That is not what I asked.'),
      L('radi', 'laugh', 'My eyebrows are growing back! It\u2019s a sign!'),
      L('zawadi', 'shock', 'It came. Look. Its lights are gold.'),
      L('zawadi', 'warm', 'It learned everything from you.'),
      L('nuru', 'warm', 'Yes. Even that.'),
      L('nuru', 'laugh', 'Go on, then. No egg, no feathers, nobody to beat. Hurry, hurry. Just this once.'),
    ],
  },
  'nyota-1:after': {
    place: 'track',
    lines: [
      L(
        'nuru',
        'warm',
        'Bibi, Susu, Shosh, Koko, Kogo. Everyone on this road calls me grandmother. Five languages. And I never had a grandchild in my life.',
      ),
      L('zawadi', 'warm', 'You\u2019ve got six.'),
      L('zawadi', 'laugh', 'Seven.'),
      L('kivuli', 'gold', 'Again?'),
    ],
  },
};

export const RADIO = {
  prologue: [
    { on: 'open', who: 'nuru', mood: 'warm', text: 'Ah. You caught it.' },
    { on: 'sea', who: 'nuru', mood: 'warm', text: 'Look beside you. That is the Indian Ocean. It was there the whole time.' },
    { on: 'yours', who: 'nuru', mood: 'neutral', text: 'Now you. Do not stop.' },
  ],
  'pwani-1': [
    { on: 'grid', who: 'nuru', mood: 'neutral', text: 'Press the gas just as the last light goes out. Not before.' },
    { on: 'grid-thumbs', who: 'nuru', mood: 'neutral', text: 'The car does the gas by itself. You only steer. Wait for the last light.' }, // "the gas" is what makes the display show how to steer (ui/hud.js)
    { on: 'go', who: 'zawadi', mood: 'laugh', text: 'I\u2019m Zawadi. I win here. It\u2019s nothing personal. It\u2019s just what happens.' },
    { on: 'at:0.07', who: 'nuru', mood: 'neutral', text: 'Hold drift and steer. Let the tail swing.' },
    { on: 'at:0.22', who: 'nuru', mood: 'warm', text: 'See the sparks? When they turn gold, let go.' },
    { on: 'at:0.29', who: 'nuru', mood: 'warm', text: 'Listen to me, not to her. Slow into the corner, fast out of it.' },
    { on: 'at:0.42', who: 'nuru', mood: 'neutral', text: 'Drift, and the egg warms. Hold boost, and it spends.' },
    { on: 'at:0.53', who: 'nuru', mood: 'warm', text: 'Haraka haraka haina baraka. Hurry, hurry has no blessing.' },
    { on: 'at:0.64', who: 'nuru', mood: 'neutral', text: 'The harbour is next. There is no bridge. You will be fine.' },
    { on: 'at:0.80', who: 'nuru', mood: 'warm', text: 'Fill the egg right up, then boost. You will like that.' },
    { on: 'at:0.91', who: 'nuru', mood: 'neutral', text: 'An egg like this does not want a nest. It wants wind.' },
    { on: 'pass', who: 'zawadi', mood: 'shock', text: 'Oh, you\u2019re actually fast. Annoying.' },
    { on: 'final', who: 'nuru', mood: 'warm', text: 'Last lap. Breathe.' },
  ],
  'pwani-2': [
    { on: 'go', who: 'zawadi', mood: 'laugh', text: 'Try to keep up. Or don\u2019t.' },
    { on: 'pass', who: 'zawadi', mood: 'shock', text: 'Hey. That\u2019s my line.' },
    { on: 'passed', who: 'zawadi', mood: 'laugh', text: 'Hello again. Goodbye again.' },
    { on: 'at:0.5@2', who: 'nuru', mood: 'neutral', text: 'Now she is thinking about you. Good.' },
    { on: 'final', who: 'zawadi', mood: 'stern', text: 'Last lap. I\u2019m not joking now.' },
  ],
  'nyika-1': [
    { on: 'go', who: 'baraka', mood: 'warm', text: 'After you. No, really. The dust is worse at the back.' },
    { on: 'at:0.12', who: 'nuru', mood: 'neutral', text: 'On dirt the car wants to slide. Let it.' },
    { on: 'jump', who: 'baraka', mood: 'neutral', text: 'Flying is easy. It is the landing people get wrong.' },
    { on: 'train', who: 'baraka', mood: 'laugh', text: 'There is my cousin. Look at him. Shameless.' },
    { on: 'lead', who: 'zawadi', mood: 'laugh', text: 'I can\u2019t see anything back here. Congratulations.' },
    { on: 'final', who: 'baraka', mood: 'warm', text: 'Once more round. The elephants are enjoying it.' },
  ],
  'nyika-2': [
    { on: 'go', who: 'baraka', mood: 'stern', text: 'Go, go. I am right behind you. Well. Behind you.' },
    { on: 'storm-near', who: 'nuru', mood: 'stern', text: 'It is on you. Boost now, think later.', again: 14 },
    { on: 'storm-far', who: 'nuru', mood: 'warm', text: 'Good. That is air you can breathe.' },
    { on: 'cp:16', who: 'baraka', mood: 'laugh', text: 'Pump is closed! Keep going!' },
    { on: 'final', who: 'nuru', mood: 'neutral', text: 'One more. It is getting bigger.' },
  ],
  'jiji-1': [
    { on: 'go', who: 'achieng', mood: 'laugh', text: 'And they\u2019re off! The road is wet, the city is awake!' },
    { on: 'nearmiss:3', who: 'achieng', mood: 'shock', text: 'That was one coat of paint! ONE coat of paint!' },
    { on: 'nearmiss:9', who: 'achieng', mood: 'laugh', text: 'Somebody check the mirrors on that matatu. Does it still have mirrors?' },
    { on: 'lead', who: 'achieng', mood: 'laugh', text: 'Egg car leads! I repeat! Egg! Car! Leads!' },
    { on: 'wall:4', who: 'nuru', mood: 'neutral', text: 'The wall was there last time as well.' },
    { on: 'final', who: 'achieng', mood: 'laugh', text: 'Final lap! Turn me up!' },
  ],
  'jiji-2': [
    { on: 'go', who: 'achieng', mood: 'laugh', text: 'This one\u2019s for everybody who said I should get a real job!' },
    { on: 'bass', who: 'achieng', mood: 'warm', text: 'Wait for it.' },
    { on: 'bass-miss', who: 'achieng', mood: 'laugh', text: 'That\u2019s what the subs are for!' },
    { on: 'pass', who: 'achieng', mood: 'shock', text: 'Okay! Okay, I felt that!' },
    { on: 'final', who: 'achieng', mood: 'warm', text: 'Last song. Make it count.' },
  ],
  'ziwa-1': [
    { on: 'go', who: 'naserian', mood: 'neutral', text: 'Every twenty-two seconds, the last car goes home.' },
    { on: 'out', who: 'naserian', mood: 'neutral', text: 'That\u2019s one.' },
    { on: 'last', who: 'nuru', mood: 'stern', text: 'You do not have to be first. Just not last.' },
    { on: 'birds', who: 'naserian', mood: 'warm', text: 'There they go. I never get used to it.' },
    { on: 'two-left', who: 'naserian', mood: 'warm', text: 'You and me, then.' },
  ],
  'ziwa-2': [
    { on: 'go', who: 'naserian', mood: 'neutral', text: 'Listen first. Then drive.' },
    { on: 'geyser', who: 'naserian', mood: 'neutral', text: 'One second.' },
    { on: 'geyser-ride', who: 'naserian', mood: 'laugh', text: 'Yes. Exactly like that.' },
    { on: 'pass', who: 'naserian', mood: 'neutral', text: 'Interesting.' },
    { on: 'final', who: 'naserian', mood: 'neutral', text: 'Final lap. The ground is in a mood.' },
  ],
  'moto-1': [
    { on: 'go', who: 'radi', mood: 'laugh', text: 'If you can read the warning signs you\u2019re going too slow!' },
    { on: 'jump', who: 'radi', mood: 'laugh', text: 'AND THEY FLY! Kogo, they FLY!' },
    { on: 'lead', who: 'naserian', mood: 'warm', text: 'You\u2019re in front. The rock is approximately nine hundred degrees.' },
    { on: 'final', who: 'radi', mood: 'laugh', text: 'Last lap! Nobody\u2019s even on fire!' },
  ],
  'moto-2': [
    { on: 'go', who: 'radi', mood: 'laugh', text: 'Storm\u2019s here! I ordered it specially!' },
    { on: 'strike', who: 'radi', mood: 'shock', text: 'That one knew my name!' },
    { on: 'pass', who: 'radi', mood: 'laugh', text: 'HA! Do that again!' },
    { on: 'final', who: 'nuru', mood: 'neutral', text: 'He gets careless when he is happy. Wait for it.' },
  ],
  'kilele-1': [
    { on: 'go', who: 'nuru', mood: 'neutral', text: 'Keep it warm. That is all. Keep it warm.' },
    { on: 'cold', who: 'nuru', mood: 'stern', text: 'It is going cold. Drift. Anything.', again: 16 },
    { on: 'fire', who: 'nuru', mood: 'warm', text: 'A fire. Somebody left that for you.' },
    { on: 'at:0.92', who: 'zawadi', mood: 'warm', text: 'Halfway. Don\u2019t look at the view. All right, look at the view.' },
    { on: 'final', who: 'nuru', mood: 'neutral', text: 'I know this part. I know every metre of this part.' },
  ],
  'kilele-2': [
    { on: 'at:0.4', who: 'zawadi', mood: 'shock', text: 'It\u2019s taking YOUR corner. That\u2019s so rude.' },
    { on: 'pass', who: 'zawadi', mood: 'laugh', text: 'Yes! Do something you\u2019ve never done!' },
    { on: 'shadow', who: 'zawadi', mood: 'shock', text: 'Don\u2019t sit behind it. It\u2019s pulling the warmth out of the egg.' },
    { on: 'sunrise', who: 'nuru', mood: 'warm', text: 'Look up.' },
  ],
  'kilele-2:free': [
    { on: 'finish', who: 'zawadi', mood: 'laugh', text: 'You did it! You beat it! You beat YOU!' },
    { on: 'back', who: 'zawadi', mood: 'laugh', text: 'Up here again? Did you drop something?' },
    { on: 'lights:1', who: 'nuru', mood: 'sad', text: 'There is a car off the road.' },
    { on: 'drove-on:1', who: 'nuru', mood: 'sad', text: 'I told myself someone else would stop.' },
    { on: 'lights:2', who: 'nuru', mood: 'warm', text: 'Hold the brake, child.' },
  ],
  'nyota-1': [
    { on: 'go', who: 'achieng', mood: 'laugh', text: 'No prizes! No sponsors! No GROUND!' },
    { on: 'at:0.2', who: 'baraka', mood: 'shock', text: 'I am looking down. I should not have looked down.' },
    { on: 'at:0.45', who: 'naserian', mood: 'warm', text: 'That\u2019s an elephant. In stars. I have no drawer for this.' },
    { on: 'at:0.75', who: 'radi', mood: 'laugh', text: 'I am upside down and I have never been happier!' },
    { on: 'at:0.3@2', who: 'sable', mood: 'warm', text: 'It never took that corner for me. Look at it go.' },
    { on: 'final', who: 'nuru', mood: 'warm', text: 'Take your time. There is no more road after this one.' },
  ],
};
/** "Just drive": no rivals and no clock, only Bibi Nuru telling you about the place. [where on the road, mood, what she says] */
const DRIVES = {
  pwani: [
    ['go', 'warm', 'No flags today. No clock. Only the road and the two of us.'],
    ['cp:1.6', 'warm', 'My mother sold green coconuts on this beach. You drink it, and then you eat the cup.'],
    ['cp:4.1', 'neutral', 'Slow down here if you like. The fish are worth it.'],
    ['cp:6.2', 'neutral', 'The dark patches are reef. Alive, all of it. Older than the fort.'],
    ['cp:7.5', 'neutral', 'Four hundred years old, that gate. It has changed hands nine times. The cats stayed.'],
    ['cp:10.4', 'warm', 'Look at the doors. A good door here takes longer to make than the house.'],
    ['cp:12.2', 'neutral', 'The cloths are kanga. Read the bottom edge. People say things with them they would never say out loud.'],
    ['cp:13.7', 'warm', 'The lighthouse is not there for the ships. It is for the people waiting for the ships.'],
    ['cp:16.8', 'warm', 'From up here you can see everywhere you have been. That is what hills are for.'],
    ['cp:19.6', 'laugh', 'They keep promising to build a bridge there. I hope they never do.'],
    ['cp:3.6@2', 'neutral', 'When I first drove this road it was sand. So was lunch.'],
    ['cp:9.2@2', 'laugh', 'I won my first race here. The prize was a goat. A very good goat.'],
    ['cp:22@2', 'warm', 'Listen to the palms. They clap for everybody. That is why I like them.'],
    ['cp:1@3', 'warm', 'Again? Good. I was hoping you would not ask.'],
  ],
  nyika: [
    ['go', 'warm', 'Windows down. You cannot smell this place through glass.'],
    ['cp:4.2', 'neutral', 'Those rocks are older than anything you have ever touched. Say good morning.'],
    ['cp:7.5', 'laugh', 'That is a baobab. They say it was planted upside down. I say it got dressed in a hurry.'],
    ['cp:9.3', 'warm', 'Zebra. No two are striped the same. They say that about us as well.'],
    ['cp:12.2', 'neutral', 'The tall red heaps are termites. No plans, no foreman, and air conditioning.'],
    ['cp:15.3', 'laugh', 'The airstrip. One aeroplane a week, unless there is a giraffe on it.'],
    ['cp:18', 'neutral', 'The train is not racing. It only looks that way from beside it.'],
    ['cp:22.1', 'warm', 'Elephants. A grandmother leads them, always. I have never met one I did not trust.'],
    ['cp:24.8', 'neutral', 'Red dust gets into everything. I still find it in my good shoes.'],
    ['cp:2.4@2', 'neutral', 'See how flat the trees are underneath? The giraffes do the gardening.'],
    ['cp:10.6@2', 'laugh', 'A gazelle turns faster than you do. Do not feel bad. It has had more practice.'],
    ['cp:19.6@2', 'warm', 'My first train took all night. I did not sleep. I did not want to miss the dark.'],
    ['cp:25@2', 'warm', 'Haba na haba hujaza kibaba. Little by little. That is how you build a road, and also a termite hill.'],
  ],
  jiji: [
    ['go', 'warm', 'Cities are best at night. They stop pretending.'],
    ['cp:1.8', 'neutral', 'That tower is round so that the wind does not have to make up its mind.'],
    ['cp:4', 'warm', 'Every window is somebody still awake. Wave if you like.'],
    ['cp:7.7', 'warm', 'Jacaranda. Purple for one month of the year, and for that month nobody complains about anything.'],
    ['cp:10.2', 'laugh', 'Samosas. If you can smell them, you are already too far past them.'],
    ['cp:11.9', 'neutral', 'Matatus. Somebody painted all of that by hand, and somebody else complained about the music.'],
    ['cp:15.4', 'laugh', 'I learned to drive on this roundabout. I was on it for two hours.'],
    ['cp:18.2', 'neutral', 'Sing in the tunnel. Everybody does. Nobody admits it.'],
    ['cp:21.3', 'warm', 'And up. There. Look at that.'],
    ['cp:2.6@2', 'neutral', 'Penye wengi pana mengi. Where there are many, there is much. Mostly traffic.'],
    ['cp:11@2', 'warm', 'My workshop was behind that shop, before the shop was a shop.'],
    ['cp:16.2@2', 'laugh', 'They call me Shosh here. It sounds like somebody telling you to be quiet. I like it.'],
  ],
  ziwa: [
    ['go', 'warm', 'Softly now. Everything here is asleep, or pretending.'],
    ['cp:3', 'neutral', 'It is only this deep. Ankles. The sky does the rest.'],
    ['cp:4.6', 'laugh', 'They are pink because of what they eat. I ate nothing but carrots for a month once. Nothing.'],
    ['cp:7.4', 'neutral', 'Fever trees. People thought the tree gave you the fever. It was the mosquitoes. Nobody ever apologised to the tree.'],
    ['cp:10.8', 'laugh', 'The white on the rocks is soda. Do not lick it. I say that every time, and every time somebody does.'],
    ['cp:13.4', 'neutral', 'The ground is boiling. You can cook an egg in it in four minutes. Not ours.'],
    ['cp:18', 'warm', 'This is my favourite part. Nothing happens here at all.'],
    ['cp:3.4@2', 'neutral', 'Naserian counts them every morning. She says they look offended.'],
    ['cp:8.4@2', 'warm', 'Smell that? Rain, on the far side of the water. We have an hour.'],
    ['cp:18.6@2', 'warm', 'You can stop, you know. That is the secret of a road.'],
  ],
  moto: [
    ['go', 'laugh', 'Close the window. No, open it. No, close it.'],
    ['cp:.9', 'neutral', 'The pipes carry steam. The steam turns a wheel, and the wheel lights the city. This is where your night light comes from.'],
    ['cp:3.6', 'warm', 'Look at the stripes in the wall. Every one of them was somebody\u2019s ground once.'],
    ['cp:6.6', 'neutral', 'Nobody carved those columns. The rock cooled slowly, and cracked into sixes by itself. Patience does tidy work.'],
    ['cp:12.1', 'laugh', 'You looked down. I told you not to look down. Well. I was going to.'],
    ['cp:14', 'neutral', 'The black glass is obsidian. People made knives from it here before there was anybody to sell them to.'],
    ['cp:17.3', 'laugh', 'That pipe whistles in B flat. Radi tuned it. Nobody asked Radi to.'],
    ['cp:21', 'warm', 'Halfway up, always look back. That is what halfway is for.'],
    ['cp:5.4@2', 'neutral', 'This whole valley is pulling apart. A finger\u2019s width every few years. You are driving on a zip.'],
    ['cp:13@2', 'laugh', 'Radi has crashed at every one of these corners. He gave them names.'],
    ['cp:22@2', 'neutral', 'Dawa ya moto ni moto. People say that just before they do something silly.'],
  ],
  kilele: [
    ['go', 'warm', 'Breathe slowly. There is less of it up here.'],
    ['cp:1.3', 'neutral', 'No walls. The mountain trusts you. Trust it back, a little.'],
    ['cp:5.4', 'neutral', 'Ice on the equator. The first person who said so was called a liar for years.'],
    ['cp:8', 'warm', 'Groundsels. At night they fold up their leaves and put themselves to bed.'],
    ['cp:12.2', 'sad', 'This ice fell as snow before my grandmother\u2019s grandmother. There is less of it every year. Drive gently.'],
    ['cp:15.2', 'laugh', 'Do not steer. Ask.'],
    ['cp:20.7', 'warm', 'Somebody keeps these fires. I never found out who. I always leave wood.'],
    ['cp:24.2', 'neutral', 'Listen. Nothing. That is the mountain holding its breath.'],
    ['cp:2.6@2', 'laugh', 'On a clear morning you can see the ocean from here. That is what I tell people. Nobody has ever checked.'],
    [
      'cp:15.8@2',
      'warm',
      'There is a small green sunbird up here that lives on the lobelias. The real thing. No golden eggs, but very good manners.',
    ],
    ['cp:22.6@2', 'neutral', 'Hakuna marefu yasiyo na ncha. However long the road, it has an end. I used to think that was good news.'],
  ],
  nyota: [
    ['go', 'warm', 'No road signs. I checked.'],
    ['cp:3.2', 'neutral', 'Do not ask what is holding it up. It might start to wonder.'],
    ['cp:6.4', 'laugh', 'My hat is on the ceiling.'],
    ['cp:15.4', 'warm', 'That one is an elephant. I would know that walk anywhere.'],
    ['cp:21', 'neutral', 'When I was small they told me the stars were far away.'],
    ['cp:28.2', 'warm', 'There you are, little one.'],
    ['cp:12@2', 'laugh', 'Naserian says it is made of light. Baraka says it is made of luck. I say thank you, and drive on it.'],
    ['cp:17@2', 'warm', 'No hurry. That is the only rule up here.'],
  ],
};
for (const world in DRIVES) RADIO['stroll:' + world] = DRIVES[world].map(([on, mood, text]) => ({ on, who: 'nuru', mood, text }));

/** Said anywhere, now and then, when nothing scripted is going on. */
export const CHATTER = {
  wall: ['That was a wall.', 'It is a car, not a spoon. Do not stir.', 'The paint is only paint.', 'Breathe out. Then steer.'],
  spin: ['Round and round. Very pretty.', 'You are facing the wrong way, but you look well.'],
  sunbird: ['There it is.', 'Now fly.', 'Ah, look at you.'],
  perfect: ['Now that is how you leave a place.', 'Clean. Very clean.'],
  flame: ['Listen to it sing.', 'Hold it, hold it. Good.'],
  last: ['There is plenty of road left.', 'Haba na haba. Little by little.'],
  fall: ['Down is not on the map.', 'We will not tell anyone.'],
};
export const CREDITS = [
  ['Turbo Dash: Sunbird', 'A Liam Project'],
  ['It began as', 'four flat lanes and one red car'],
  ['Drivers', 'Zawadi, Baraka, Achieng, Naserian, Radi and you'],
  ['Workshop and radio', 'Bibi Nuru'],
  ['The shadow', 'Kivuli'],
  ['The road', 'Pwani, Nyika, Jiji, Ziwa, Moto, Kilele'],
  ['Everything you saw', 'drawn in code, no pictures'],
  ['Everything you heard', 'played live, no recordings'],
  ['Letters', 'Tac One and Danfo by Afrotype, Barlow by Jeremy Tribby'],
  ['Three-dimensional engine', 'three.js'],
  ['With respect to', 'the Safari Rally, the kanga makers of the coast, and everyone who ever stopped for a stranger on the road'],
  ['', 'Haraka haraka haina baraka'],
];
