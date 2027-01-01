// The rest of the town: 84 more residents. Sixteen bodies are modelled once and shared; each
// person then gets their own skin, hair, clothes, hat, voice and temperament, so a crowd costs
// little more than the sixteen. Importing this file adds everyone to RESIDENTS and TALK.
import { RESIDENTS, flatCap, brimHat, knitHat, glasses, kerchief } from './cast.js';
import { TALK } from './script.js';
import { rng } from './util.js';

export const CREWS = {
  L: { name: 'Lampwrights', lead: 'vosse', want: 'oil', job: 'keep the lamps filled', color: '#2f7f72' },
  G: { name: 'Growers', lead: 'agnes', want: 'food', job: 'feed everyone', color: '#6f7d2e' },
  M: { name: 'Menders', lead: 'marek', want: 'plank', job: 'keep doors and windows whole', color: '#9a5a2c' },
  P: { name: 'Pacers', lead: 'ilse', want: 'battery', job: 'walk and measure the land', color: '#3f5f8a' },
};
const CORE = { L: 'vosse otis anselm gideon sunil nell', G: 'agnes joss odile lupe rosa fern silas opal mina', M: 'marek hal kit tansy tomas bram ruth', P: 'ilse pell desmond cass edda jonah' };
for (const k in CORE) for (const id of CORE[k].split(' ')) RESIDENTS[id].crew = k;

// ---------- sixteen shared bodies ----------
const S = { short: 'short', bun: 'bun', long: 'long', bob: 'bob', wild: 'wild', rec: 'receding' };
const coat = { loose: .02, open: 1.12, hem: .6, flare: .03, pockets: 1 }, shirt = { loose: .016, hem: .86 }, work = { loose: .018, hem: .8, pockets: 1 }, dress = { loose: .012, hem: .46, flare: .06, buttons: 1 }, knit = { loose: .022, hem: .82, folds: 1.3 };
export const SHAPES = [
  { h: 1.78, shoulder: 1.05, hair: { style: S.short }, face: { jaw: 1.06, stubble: .5, age: .3 }, top: shirt, legs: { loose: .014 }, belt: 1 },
  { h: 1.65, bust: .03, hip: 1.06, shoulder: .93, hair: { style: S.bun }, face: { jaw: .94, cheek: .4, age: .35 }, top: dress, legs: { skirt: 1, loose: -.004 }, apron: 1 },
  { h: 1.7, gut: .05, shoulder: 1.06, limb: 1.08, neck: 1.12, hair: { style: S.rec }, face: { jaw: 1.08, noseW: 1.2, age: .7 }, top: work, legs: { loose: .016 }, belt: 1 },
  { h: 1.69, bust: .02, shoulder: .94, limb: .95, hair: { style: S.long }, face: { jaw: .93, lips: 1.15, age: .12 }, top: knit, legs: { loose: .01 } },
  { h: 1.84, shoulder: 1.12, limb: 1.06, hair: { style: S.short, hat: 1 }, face: { jaw: 1.12, brow: .6, age: .45 }, top: coat, legs: { loose: .014 }, belt: 1, hat: 'cap', beard: true },
  { h: 1.61, bust: .05, hip: 1.14, shoulder: 1, gut: .03, hair: { style: S.bun, hat: 1 }, face: { cheek: .7, noseW: 1.1, age: .75 }, top: dress, legs: { skirt: 1, loose: -.004 }, apron: 1, hat: 'scarf' },
  { h: 1.74, shoulder: .97, limb: .93, hair: { style: S.wild, thick: .014 }, face: { jaw: .97, nose: .005, freckles: .6, age: .1 }, top: work, legs: { loose: .016 }, belt: 1 },
  { h: 1.71, bust: .025, hip: 1.03, shoulder: .97, hair: { style: S.bob }, face: { jaw: .97, nose: .004, age: .4, browW: .8 }, top: coat, legs: { loose: .012 }, belt: 1 },
  { h: 1.76, shoulder: 1.02, hair: { style: S.short, hat: 1 }, face: { nose: .006, cheek: -.3, age: .95, tired: .6 }, top: knit, legs: { loose: .014 }, hat: 'knit', beard: true },
  { h: 1.8, shoulder: 1, limb: .9, hair: { style: S.rec }, face: { long: 1.06, cheek: -.4, age: .6, tired: .5 }, top: coat, legs: { loose: .01 }, belt: 1, specs: 1 },
  { h: 1.67, bust: .035, hip: 1.05, shoulder: .96, limb: 1.02, hair: { style: S.long, hat: 1 }, face: { cheek: .5, freckles: .8, age: .2 }, top: shirt, legs: { loose: .015 }, belt: 1, hat: 'brim' },
  { h: 1.73, gut: .03, shoulder: 1.08, limb: 1.1, neck: 1.15, hair: { style: S.short }, face: { jaw: 1.12, brow: .8, stubble: .8, age: .35 }, top: shirt, legs: { loose: .018 }, apron: 1, belt: 1 },
  { h: 1.63, bust: .03, hip: 1.02, shoulder: .9, hair: { style: S.bob }, face: { jaw: .9, lips: 1.1, age: .9 }, top: knit, legs: { skirt: 1, loose: -.004 }, specs: 1 },
  { h: 1.87, shoulder: 1.06, limb: .98, hair: { style: S.wild, hat: 1 }, face: { jaw: 1.02, noseW: 1.1, age: .25 }, top: work, legs: { loose: .016 }, belt: 1, hat: 'brim' },
  { h: 1.68, bust: .03, hip: 1.04, shoulder: .98, hair: { style: S.short }, face: { jaw: .98, cheek: .2, age: .5, tired: .4 }, top: work, legs: { loose: .014 }, belt: 1 },
  { h: 1.72, shoulder: .99, limb: .96, hair: { style: S.short, hat: 1 }, face: { jaw: .98, nose: .004, age: .05 }, top: shirt, legs: { loose: .014 }, hat: 'cap' },
];

// id | name | role | home | crew | body | weakness | what a Caller can learn | what they say
const PEOPLE = `
abel|Abel Crane|Trims wicks|post|L|0|whisper|Abel hears each wick hiss and has begun to hear words in it.|A clean wick talks less.
bea|Bea Lindqvist|Winds red thread|post|L|1|mimic|Bea's daughter called from the yard once. Bea has never forgiven the lock.|Red goes round three times. I do not ask why three.
corin|Corin Ashdown|Carries oil|post|L|6|authority|Corin signs for every can and would open to anyone with a receipt book.|Full cans on the left. If I drop one, you will hear me cry from here.
dot|Dot Mallory|Counts the lit windows|post|L|12|plead|Dot cannot bear an odd number of chairs filled.|Twenty one lit last night. I liked twenty two better.
emeka|Emeka Obi|Glass cutter|post|L|9|lure|Emeka would walk a mile to see a pane without a flaw in it.|Old glass runs, you know. Slowly, and always towards the trees.
greta|Greta Voll|Washes up|diner|G|5|plead|Greta keeps a plate warm for strangers, out of habit.|Somebody left a tip this morning. It was a button.
hugo|Hugo Salt|Short order cook|diner|G|11|authority|Hugo was inspected once and failed. He still dreams of passing.|Eggs, if there are eggs. There are not eggs.
iris|Iris Bloom|Waits tables|diner|G|3|lure|Iris collects postcards and would trade a great deal for a new one.|The corner booth is taken. No, I do not know by whom.
jory|Jory Penn|Peels potatoes|diner|G|15|mimic|Jory lost a brother in the fog and answers to his whistle.|One potato had a face on it. I boiled it anyway.
lena|Lena Hofer|Shopkeeper|store|M|7|authority|Lena believes that rules are what keep the walls up.|Put it on the slate. We have had the same slate for two years.
milo|Milo Hart|Stacks shelves|store|M|15|lure|Milo cannot leave a box closed.|I turn the labels to face out. In the morning they face in.
nadia|Nadia Petrov|Mends shoes|store|M|14|whisper|Nadia knows every footstep in town and lies awake for the ones she does not know.|Your left heel wears first. So does everyone's here.
osei|Osei Grant|Keeps the accounts|store|M|9|authority|Osei would rather be wrong in ink than right in pencil.|The sums balance only if I leave one of us out.
petra|Petra Lang|Midwife|clinic|G|1|plead|Petra has never refused a knock after midnight in her life.|Nobody has been born here. I find I think about that.
quinn|Quinn Avery|Rolls bandages|clinic|G|14|whisper|Quinn hums to cover the sounds outside, and runs out of songs by three.|Hold still. It only hurts where it hurts.
rafe|Rafe Dunning|Drove the ambulance|clinic|P|0|mimic|Rafe left someone on the road and hears them asking for him.|I know that road by feel. It has one bend too many.
sybil|Sybil Crow|Sits with the sick|clinic|G|12|plead|Sybil thinks loneliness is the only real illness.|I read to them. I change the endings.
tove|Tove Lindgren|Lodger, paints signs|ruth|M|3|lure|Tove once saw a colour in the fog that she cannot mix.|I paint the town name. By Friday the letters have moved closer together.
ulric|Ulric Stone|Lodger, once a judge|ruth|P|9|authority|Ulric still rises when somebody important comes in.|I would like to hear the other side of it. Then I would like to shut the door.
vera|Vera Moss|Mends clocks|rao|M|12|whisper|Vera's clocks all stop at the same knock.|It is ten past. It is usually ten past.
walt|Walt Emery|Strings wire|rao|L|2|lure|Walt is sure that the dead line will ring for him one day.|There is no current in it. So what is it humming with?
xenia|Xenia Roth|Listens for signals|rao|L|7|whisper|Xenia has written down ninety pages of static and is starting to read it.|Page ninety says my name. Page ninety one does not.
yusuf|Yusuf Demir|Sweeps the Long House|long|M|8|authority|Yusuf was told once to keep the step clear for visitors.|Mud by the back door. Nobody here has boots that size.
zora|Zora Finch|Sings in the evenings|long|G|10|lure|Zora would follow a good tune into the trees.|I sing so that we cannot hear them. They have started to hum along.
arlo|Arlo Birch|Chops firewood|long|M|13|lure|Arlo thinks that he can win a fair fight and hopes to be offered one.|That wood bleeds sap the colour of ink.
bruna|Bruna Costa|Cooks for forty|long|G|5|plead|Bruna counts mouths, and one more has never frightened her.|Sit. Eat. Then tell me something cheerful.
cyrus|Cyrus Vane|Plays cards alone|long|P|9|lure|Cyrus has not been dealt a surprise in two years and misses it.|Fifty three in this deck. I have never found the extra one.
della|Della Frost|Keeps the beds|long|G|1|mimic|Della's husband said that he would only be a minute.|Every bed made by eight. One of them is always slept in again by nine.
enzo|Enzo Bianchi|Once a boxer|long|M|11|plead|Enzo cannot stand to hear a child cry, even one that is not there.|Keep your hands up and your curtains down.
freya|Freya North|Draws maps of the house|long|P|3|lure|Freya found one more door on paper than in the walls.|This house is a foot longer inside. I measured with my own feet.
gus|Gus Talbot|Tells the same joke|long|L|2|whisper|Gus laughs loudest when he is most afraid.|Man walks into a town. That is the joke. That is all of it.
hana|Hana Sato|Folds the linen|long|G|14|authority|Hana will do as she is asked by anyone who asks politely.|Fold, and fold again. It will not go past seven. Here it goes to eight.
ivo|Ivo Kral|Lodger, was passing through|bell|P|6|lure|Ivo has a bag packed by the door and only needs a reason.|I am not staying. I have not been staying for a year.
june|June Ashby|Neighbour|bell|G|10|mimic|June talks to her sister through the wall. Her sister never came here.|You look like someone who has just arrived. Do not worry. It passes.
kasper|Kasper Dahlin|Hammers tin|garage|M|11|whisper|Kasper works loud so that he does not have to listen.|Give me a dent and I can take it out. Give me this town and I cannot.
lotte|Lotte Brandt|Strips engines|garage|M|14|authority|Lotte wants a foreman. She is tired of deciding.|Hal says that it runs. I say that it goes.
mabel|Mabel Roy|Polishes the bell|hall|L|12|mimic|Mabel was married in this hall, on a day no one else remembers.|I see my face in it, and somebody over my shoulder.
nico|Nico Farr|Sets out chairs|hall|M|15|plead|Nico always puts out one chair more than he is told to.|Meetings run long when people are frightened. So do I.
orla|Orla Keane|Takes the minutes|hall|P|7|authority|Orla writes down whatever she is told, and then believes it.|It was moved and seconded that we go on living. Carried.
paz|Paz Molina|Teaches sums|school|P|3|lure|Paz would open a door to check an answer.|Six streets. Seven corners. Show your working, I tell them.
ravi|Ravi Nair|Keeps the library box|school|P|9|lure|Ravi is missing the last chapter of everything.|All the books end a page early. I have started to write the pages in.
signe|Signe Holm|Minds the little ones|school|G|10|mimic|Signe counts heads in her sleep and wakes when one is missing.|They play at being us. They are very good at it.
tam|Tam Wicker|Stokes the kiln|kiln|M|13|whisper|Tam says that the fire breathes in when somebody lies.|Stand back. It likes eyebrows.
ursa|Ursa Bell|Cuts clay|kiln|M|14|plead|Ursa presses a thumb in every brick so that someone will know.|The clay here remembers hands. Look. That is not mine.
viggo|Viggo Strand|Lays brick|kiln|M|2|authority|Viggo built a wall where he was told to and has wondered since.|I built it straight. It is the ground that lies.
willa|Willa Dunn|Glazes tile|kiln|M|1|lure|Willa is hunting for the exact white of the fog.|Blue comes out blue. White comes out as someone's face.
axel|Axel Roe|Loads the cart|holub|M|0|plead|Axel once drove past a man who was waving. He thinks of it daily.|Heavy is good. Heavy things stay where you put them.
bibi|Bibi Haddad|Feeds the horse|holub|G|10|whisper|Bibi trusts the horse's ears more than her own.|She will not take an apple from a stranger. You should be so wise.
cato|Cato Wren|Sharpens tools|holub|M|8|authority|Cato answers to a knock with three beats in it, like the foreman's.|A dull blade is how you lose a finger. A sharp one is how you lose a friend.
dora|Dora Arroyo|Kneads at four|mill|G|5|mimic|Dora would know her father's cough anywhere.|The dough rises when they walk by. Then it drops.
elio|Elio Marchetti|Grinds flour|mill|G|11|whisper|Elio hears counting in the turn of the stone.|Forty turns to the sack. At night, someone turns it back.
fay|Fay Underhill|Sells the loaves|mill|G|3|plead|Fay has never said no across a counter.|One each. Two if you look sad. You look sad.
goran|Goran Ilic|Carries sacks|mill|G|13|lure|Goran buried a coin for luck and keeps being told where it is.|Strong back, short memory. It is the way to live here.
hedda|Hedda Blom|Keeps the guest book|inn|L|12|authority|Hedda will open to any guest who can spell their name.|Everyone signs. I do not turn the page after dark.
ike|Ike Lawson|Tends the bar|inn|L|4|plead|Ike never could throw out a man with nowhere to go.|It is mostly water. But then so are you.
jette|Jette Vang|Plays the piano|inn|G|7|lure|Jette can hear the missing key being played outside.|One note is dead. They always know which one.
kofi|Kofi Mensah|Guest, sells maps|inn|P|9|lure|Kofi's stock is worthless now, and he would love a true one.|This one shows a way out. I drew it myself, so no refunds.
lise|Lise Morel|Changes the sheets|inn|G|1|mimic|Lise still sets a place for the man in room two.|Room two asks for towels. Room two is empty.
moss|Moss Tanner|Guest, sleeps badly|inn|P|8|whisper|Moss has not slept a full hour since the autumn.|If I nod off, wake me. If I smile, run.
nils|Nils Ekman|Sells tickets|depot|P|15|authority|Nils is waiting for the order to let passengers through.|Single or return? I am joking. They are all returns.
odette|Odette Pike|Waves the trains in|depot|L|14|mimic|Odette's husband is on the eleven forty. He has been for years.|Stand behind the line, please. It moves.
piers|Piers Holloway|Keeps lost property|depot|P|9|lure|Piers longs to hand one single thing back to its owner.|A glove came in. Left hand. Six fingers. Is it yours?
romy|Romy Farrow|Grooms horses|farrow|G|10|plead|Romy would go out for a hurt animal, lamp or no lamp.|They sleep standing up, in case. I have taken it up myself.
stellan|Stellan Berg|Makes wheels|farrow|M|2|whisper|Stellan hears a wheel turning at night, and it is never one of his.|A good wheel wants to go. Out here it is a cruel thing to make.
thea|Thea Quist|Repairs harness|farrow|M|7|authority|Thea was in service for years and still jumps at a bell.|Leather lasts. I have a strap here that is older than the town admits to being.
ansel|Ansel Reyle|Grinds lenses|survey|P|6|lure|Ansel saw himself through the glass, waving from the far side.|Close one eye. There. Now there are fewer of them.
birgit|Birgit Lund|Carries the chain|survey|P|14|authority|Birgit holds her end until she is told to let go.|Sixty six feet to the chain. It was sixty five yesterday.
caleb|Caleb Frost|Drives the stakes|survey|P|4|plead|Caleb pulled up a stake once, and somebody screamed.|Do not step over the string. Go round. I am asking you nicely.
dagny|Dagny Ness|Inks the sheets|survey|P|12|lure|Dagny is certain that the ink spells something from above.|I leave a blank in every map. It is rude not to.
evan|Evan Prior|Watches from the hill|survey|P|15|whisper|Evan counts their lanterns. They do not carry lanterns.|Fog came up from the west at ten. It was walking.
faye|Faye Marl|Milks the goat|farm|G|10|mimic|Faye's mother used to call her in at dusk, in just that voice.|The goat gives ink some days. We do not drink it on those days.
gil|Gil Barrow|Digs turnips|farm|G|2|plead|Gil gave his coat away once, and it came back empty.|Dig where it is soft. Not where it is soft and warm.
hester|Hester Vine|Pickles everything|farm|G|5|authority|Hester trusts a label. A name badge is a kind of label.|If it stands still, I can pickle it. Keep moving.
ira|Ira Coombe|Scares the crows|farm|G|8|whisper|Ira has not seen a crow since spring, and hears them all night.|No crows now. I still shout. Somebody should.
jude|Jude Marsh|Stacks hay|barn|G|13|lure|Jude would climb anything to see over the fog.|There is a warm patch in the hay. I do not sleep near it.
kirsi|Kirsi Aalto|Spins wool|barn|G|7|mimic|Kirsi spins her sister's coat, for when she gets here.|Pull a thread here and something tightens over at Halt End.
lorne|Lorne Tuck|Mends fences|barn|M|4|authority|Lorne was told to keep one gate open, and nobody took the order back.|I fence it at noon. By dusk I am on the wrong side.
maren|Maren Teague|Plants the graves|lodge|G|1|plead|Maren takes flowers to all eleven, even the two without names.|They like white ones. Do not ask me how I know.
noor|Noor Aziz|Carves letters|lodge|M|14|lure|Noor was asked to carve a name that is still walking about.|I leave the dates off. It saves arguments.
oskar|Oskar Wynn|Tends the gate|lodge|L|8|whisper|Oskar oils the hinge daily, and it squeals only at night.|In is easy. I am here for the other thing.
perla|Perla Weir|Dries fish, when there are fish|boat|G|5|mimic|Perla's son rowed out to look for the far bank.|I salt the racks anyway. Hope keeps, if you salt it.
rune|Rune Halvard|Caulks boats|boat|M|11|lure|Rune wants to see the bottom of that pond more than he wants breakfast.|She floats. That is more than most of us manage.
stig|Stig Olander|Sounds the depth|boat|P|4|authority|Stig reads the line aloud to anybody who asks him for the number.|Nine fathoms on Monday. Today I ran out of rope.
tilda|Tilda Brook|Gathers reeds|boat|G|3|plead|Tilda once pulled a stranger out of the water. He thanked her and walked back in.|Reeds bend away from the jetty. I cut them from the other side.
`.trim().split('\n').map(l => l.split('|'));

const SKIN = [0xe6c0a4, 0xdcae90, 0xcf9a78, 0xb98260, 0x9a6a4a, 0x7c5038, 0x5f3b29], HAIR = [0x17110e, 0x2a1c16, 0x4a3324, 0x6b4428, 0x8f5a2c, 0xa8834a, 0x8a8478, 0x5a2e1c], EYE = [0x3a2413, 0x5a4632, 0x54685a, 0x4a6478, 0x2c1a0f];
const CLOTH = [0x5b3a34, 0x39505a, 0x5f6a4a, 0x7a5a3a, 0x49405a, 0x6b6250, 0x8a4a34, 0x3c4a3c, 0x70404c, 0x94805a, 0x2f3f54, 0x80857c], LEG = [0x35322c, 0x3a3f4c, 0x4a3f32, 0x5a5040, 0x2c2f33, 0x49423a], HATS = { cap: c => flatCap(c), scarf: c => kerchief(c), knit: c => knitHat(c), brim: (c, r) => brimHat(c, r.pick(CLOTH), r.range(.15, .18)) };
const CREW_TALK = { L: ['Oil first. Then supper.', 'A lamp wants company. So do we.', 'I checked yours on the way past. It will hold.'], G: ['There is less in the pantry than there was.', 'Anything green, you bring to us.', 'Eat slowly and it goes further.'], M: ['Show me a loose board and I will show you how they got in.', 'I need nails. I always need nails.', 'That door sticks. Good. Leave it sticking.'], P: ['Four hundred and ten paces to the corner. It was four hundred.', 'I walked until I met my own footprints.', 'Stay on the road until you know which way is back.'] };
const TIPS = ['The Pacers know every short way. Do them a good turn, and any one of them will walk you across the land.', 'Cast your vote at the notice board on the green. The town does one thing differently every night because of it.', 'If the edge of the fog turns white and flat, get indoors. It rubs out whatever it touches.', 'Seen the same neighbour twice in one morning? Talk to both. Only one of them will make sense.', 'Anselm’s bell at Kiln Row could call every true name in this town at once. Somebody would have to write them all down first.', 'Lamps drink from the common store. If the store runs dry, houses go dark, and nobody tells you which.', 'Leave food or oil at the board. People remember who did.'];

PEOPLE.forEach(([id, name, role, home, crew, body, weak, secret, line], i) => {
  const r = rng(900 + i * 37), s = SHAPES[body], skin = Math.floor(r() * SKIN.length), old = s.face.age > .6, grey = old ? r.range(.4, .8) : r() < .2 ? .2 : 0, cloth = r.pick(CLOTH), t = () => +r.range(.2, .85).toFixed(2);
  const gear = []; if (s.hat) gear.push(HATS[s.hat](r.pick(CLOTH), r)); if (s.specs) gear.push(glasses(r.pick([0x3a2a1c, 0x8a8a86, 0xa08a50])));
  const top = { ...s.top, color: cloth }; if (!top.open && r() < .3) top.check = r.pick(CLOTH); else if (!top.open && r() < .25) top.stripe = [r.pick(CLOTH), r.range(.04, .08)];
  const p = { brave: t(), trust: t(), curious: t(), lonely: t(), obedient: t() }; p[{ plead: 'trust', authority: 'obedient', lure: 'curious', mimic: 'lonely' }[weak] || 'brave'] = weak === 'whisper' ? .2 : .85;
  RESIDENTS[id] = { name, role, home, crew, ...p, weak, secret, crowd: body, ...s, h: s.h + r.range(-.05, .05), seed: 200 + i, voice: +(s.bust ? r.range(.95, 1.22) : r.range(.7, 1)).toFixed(2), skin: SKIN[skin], eyes: r.pick(EYE), hair: { ...s.hair, color: old ? 0xa39a8c : r.pick(HAIR), grey }, gear, top, under: { color: r.pick([0xd6cdb6, 0x8a9a94, 0xc9bd9c]) }, legs: { ...s.legs, color: r.pick(LEG) }, shoes: 0x241a14, belt: s.belt && 0x2a1b10, apron: s.apron && r.pick([0xc8c0a4, 0x8a8468, 0x6a5238, 0x5a3c28]), grime: r.range(.4, 1.6) };
  const c = CREW_TALK[crew]; TALK[id] = { chat: [line, c[i % 3], c[(i + 1) % 3]], tip: TIPS[i % TIPS.length] };
});
export const CROWD = PEOPLE.map(p => p[0]);
