// All the words in the game: dialogue, notes, missions.
export const TACTICS = {
  plead: { name: 'Plead', hint: 'Cold, lost, frightened. Works on the lonely.', say: ['Please. I have been walking since yesterday and my feet are wet through.', 'I can see your lamp from here. It looks so warm.', 'I only want to stand indoors for a minute. I will not even sit down.', 'There is someone behind me. Please, quickly.'] },
  authority: { name: 'Give orders', hint: 'Officials, rules, paperwork. Works on the dutiful.', say: ['Good evening. Household count. I need everyone at the door, please.', 'Your lamp was reported faulty. I am required to inspect it.', 'This will take one signature. Then I can mark the house as full.', 'You are not on the sheet. We both want that put right.'] },
  lure: { name: 'Stir curiosity', hint: 'Something odd just outside. Works on the nosy.', say: ['There is a light coming up out of the well. You should see the colour.', 'I found a page with your name on it. Dated tomorrow.', 'The road has opened. I can see the junction from your step.', 'Come and look at what the poles are doing.'] },
  whisper: { name: 'Whisper', hint: 'Say nothing clearly. Frays the nerves of the tired.', say: ['...three chairs... three chairs and four of you...', '...it is already inside... under the stairs...', '...we counted you twice...', '...the back door... you never checked the back door...'] },
  mimic: { name: 'Borrow a voice', hint: 'Needs something you have overheard. Devastating on the grieving.', say: ['It is me. I found my way back. Why is the door shut?', 'You said you would leave it open for me.', 'I am so tired. Just let me in and we can sleep.', 'Do you not know my voice?'] },
};
export const REPLY = {
  good: ['...Who is that? Are you hurt?', 'You sound frozen. Wait. Let me think.', 'I... all right. Stay where I can see you.', 'No one else is with you? You are sure?'],
  mid: ['We do not open at night.', 'Come back when it is light.', 'I am listening. That is all I am doing.', 'Say that again. Slower.'],
  bad: ['You are smiling. Why are you smiling?', 'Get away from this house.', 'I know what you are.', 'There is no one by that name here.'],
  open: ['All right. All right, I am coming. Just for a minute.', 'Hold on. I will get the door.', 'God forgive me. Come in, quick.'],
  refuse: ['That is enough. Board it up. Board it all up!', 'Back from the door, everyone. It is one of them.'],
};
export const CALLER_TO_PLAYER = ['I can hear you breathing, {n}.', 'You left something outside, {n}. Come and see.', '{n}. We have a place on the sheet for you.', 'Is it warm in there? It is so cold out here.', 'We only need one of you to come to the door.', 'The others said you would let us in, {n}.', 'Your lamp is getting low, {n}.', 'Good evening. How many are you tonight?'];
export const CALLER_NEAR = ['There you are.', 'Hold still for the count.', 'No need to run.', 'One more.'];

// what residents say by day (chat) and when they can tell you something useful (tip)
export const TALK = {
  odile: { chat: ['Coffee is mostly acorn now. Nobody complains, so nobody gets the acorn speech.', 'I was forty minutes from my sister’s wedding. That was two winters ago.', 'You eat before dark or you do not eat. Nobody cooks with the curtains open.'], tip: 'Number Nine has been empty since the family opened the door to a man with a book. There is still a lamp frame in there, if you can stomach it.' },
  pell: { chat: ['I walked east with a ball of string. Came back in from the west, still holding the string. It was one piece.', 'The poles hum on the hour. I have a chart.', 'You ever notice they all have the same name badge? And it is always blank?'], tip: 'That ring of stakes out west in the trees? Ring of eleven. There is brass under the middle stone. I saw it shine, then I heard someone say my name.' },
  ruth: { chat: ['Sit down, dear. You look as though you have been counting things.', 'I taught for thirty one years. I still wake to mark the register.', 'They sound so cold out there. I know. I know. But they do sound cold.'], tip: 'A surveyor boarded in this house once. She wrote that the town was folded, not lost. I thought it was a figure of speech.' },
  sunil: { chat: ['Every frequency is the same voice reading numbers. House numbers. Ours.', 'I do not sleep. I rest my eyes at intervals.', 'If you hear me at the door tonight, it is not me.'], tip: 'There is air moving up the well. Moving air means a second opening. You will want rope. Brandt keeps some at the garage.' },
  vosse: { chat: ['A lamp on the hook, oil in the lamp, door shut. Three things. People die of forgetting one.', 'I do not know why it works. I know what happened in the houses where it did not.', 'If someone goes wandering tonight, you do not follow. You close the door.'], tip: 'I fill two lamps: this office and the Long House. Any other roof, you light yourself. Spare frames turn up in stores and sheds.' },
  cass: { chat: ['Jonah went for firewood three days ago. He had his yellow coat on.', 'I heard him last night. Right under the window. I had my hand on the latch.', 'If he was dead I would know. That is what everyone says, is it not.'], tip: 'He used to talk about a clearing off to the south east, past the garage and a long way in. He said the trees leaned away from it.' },
  hal: { chat: ['I fixed the mail truck. It runs fine. It just does not leave.', 'Do not sneak up on me. Nobody sneak up on me.', 'I keep the back way clear. You should know where your back way is too.'], tip: 'Big drain out past the north east trees. I followed the pipe in once, maybe twenty yards. There was a light on. Who would leave a light on?' },
  jonah: { chat: ['They stood around the tent and asked me how many I was. All night. How many are you.', 'I did not answer. I think that is the only reason.'], tip: 'I saw brass pins like the one in my pack. She set three of them and it all folded up. So pull... no. Put them back where she started. The stone with the map on it.' },
  bram: { chat: ['I dig them six deep. By morning some are four.', 'Nine people buried here. Eleven markers. I only carved nine.', 'You have good boots. Keep them on.'], tip: 'West of here there is a ring of stakes, and the ground in the middle has been lifted more than once. Not by me.' },
  nell: { chat: ['Keep a curtain drawn and you will sleep. Look once and you will not.', 'I made a coat for one of them. I did not know. It paid me in buttons.', 'Red thread is the last thing I would trade. I could not say why.'], tip: 'Old lamp frames turn up in the store and in parlour cupboards. Bring me one and I would tie the thread myself.' },
  otis: { chat: ['Eleven o’clock and all is well. That is what I am paid to say.', 'I walk the street until dusk. Then I walk the hallway.', 'I have a key for every door here. None of them is the door I want.'], tip: 'Be under a lit roof by half past seven. The bell rings a little after six. That is your warning, not your appointment.' },
  lupe: { chat: ['Smell that? Bread means it is morning. That is how I know.', 'He took the east road with two loaves under his arm. I still bake two extra.', 'Eat first. Be frightened after.'], tip: 'Food keeps best in iceboxes. Every kitchen on the street has one, and nobody minds if you ask.' },
  desmond: { chat: ['Brushes, madam? Sir? No. Nobody ever needs a brush.', 'I have driven out of this town forty times. I am getting very good at arriving.', 'There is always an exit. It is a matter of who you talk to.'], tip: 'I saw a pipe in the north eastern trees wide enough to crawl into. I did not crawl into it. I am in brushes.' },
  fern: { chat: ['The moss grows on every side here. It does not know which way north is either.', 'I pick by day and never the same path twice. The path notices.', 'They walk very softly, for people with such heavy shoes.'], tip: 'There is a hollow tree in the south west, warm as a stove inside. I left something shiny alone there. I think it was waiting for someone.' },
  anselm: { chat: ['Once for dusk. Never twice. Twice would be an invitation.', 'The bell has a maker’s mark with no name in it. Just the blank space.', 'I like the sound of a full house. Count us tonight, would you?'], tip: 'Keep two others under your roof and watch them as closely as the door. Most houses here were opened from the inside.' },
  mina: { chat: ['I have bandages and no doctor. So I am the doctor.', 'None of them has a pulse. One let me check. It thought that was funny.', 'If you are bleeding, say so. People here hide it.'], tip: 'If one takes hold of you, fight or burn a flare in its face. They hate the light more than they want you.' },
  wren: { chat: ['Next address was nine Calder Road. I still have the parcel.'], tip: 'Keep to the middle of the street.' }, tobias: { chat: ['A lock is only an argument. Somebody has to keep making it.'], tip: 'Board the back before the front.' }, ines: { chat: ['Animals will not cross the edge of the trees. I should have listened to the horse.'], tip: 'Clean it before you wrap it.' },
};
export const NIGHT_TALK = ['Keep your voice down. They are counting.', 'Did you check the back door?', 'Is the lamp holding?', 'Do not look at them. They like it when you look.', 'How long until morning?'];
export const THANKS = ['Thank you. I will remember it.', 'You did not have to do that.', 'Bless you.'];

export const NOTES = [
  ['From the field book of E. Ambry', 'June 1911. The valley will not close. I have walked the boundary four times and the last line always misses the first by one pace. The Company wants a town here by autumn, so I have drawn one.'],
  ['Field book, torn page', 'The sheet must have a population, so I have pencilled some in. A man with good manners. An aunt who waits up. A girl for the choir. It is only to satisfy the office. No one will ever come to count them.'],
  ['Field book, water stained', 'To hide the error I folded the sheet along the road and along the creek, and pinned it with three brass pins at the corners. On paper it is perfect. I walked east this evening and arrived from the west.'],
  ['Letter, never posted', 'They came to the boarding house tonight. They were very polite. They asked how many we were, and then they asked whether there was room for one more on the sheet. I recognised the handwriting on their badges. It is mine.'],
  ['Card tacked inside a cupboard', 'Copper, red thread, lamp oil. The thread is what I used to mark finished boundaries. They seem to believe a finished boundary. They do not seem to believe in doors.'],
  ['Last page of the field book', 'The pins must go back to the origin stone, under the well, where the first line was drawn. Then the sheet will open and lie flat. I do not know what happens to the people who were only ever pencil. I do not know which of us that is.'],
];
export const PIN_PLACES = { ring: 'under the centre stone in the ring of stakes, in the western trees', nine: 'somewhere in Number Nine', camp: 'in a pack at the south eastern camp', tunnel: 'in a crate under the town', hollow: 'inside the great hollow tree, far to the south west' };

export const MISSIONS = {
  resident: [
    ['lamp', 'Light a dark house', 'Find a tether lamp, hang it on an empty hook and fill it with oil.', 120],
    ['night1', 'See the morning', 'Stay alive until sunrise. Lamp lit, door shut.', 150],
    ['jonah', 'Three days gone', 'Find Jonah Bellamy in the south eastern forest and walk him indoors.', 220],
    ['ring', 'Stakes in the trees', 'Investigate the ring of stakes in the western forest.', 120],
    ['tunnel', 'Under the well', 'Find rope and climb down the well on the green.', 160],
    ['notes', 'The surveyor’s hand', 'Collect four pages of the field book.', 200, 4],
    ['protect', 'Keep them from the door', 'Reach sunrise with two or more people alive in your building.', 250],
    ['unfold', 'Lay the map flat', 'Set three brass pins in the origin stone beneath the town.', 600, 3],
  ],
  caller: [
    ['find', 'Count the windows', 'Listen near a building until you find people inside.', 100],
    ['talkin', 'Good manners', 'Talk someone into opening a door.', 200],
    ['flee', 'No need to run', 'Catch someone who is running outdoors.', 180],
    ['woods', 'Voices in the trees', 'Find the survivor hiding in the forest.', 180],
    ['mark', 'The marked name', 'Take the person named on tonight’s sheet.', 220],
    ['hunt', 'Home before light', 'Fill the sheet, then be back in the trees by sunrise.', 300],
  ],
};
export const ACHIEVEMENTS = {
  dawn: ['First light', 'Survive a night as a resident.'], lamps: ['Lamplighter', 'Have four buildings lit at once.'], brother: ['Brought home', 'Return Jonah to his sister.'], flat: ['The sheet lies flat', 'Escape Ambry Fold.'], manners: ['Such good manners', 'Be let in three times in one night.'], full: ['A full sheet', 'Complete a hunt before sunrise.'], voice: ['Do you not know my voice?', 'Open a door with a borrowed voice.'], loop: ['East is west', 'Walk out of town and arrive on the other side.'], both: ['Both sides of the door', 'Play as a resident and as a Caller.'],
};
export const LORE_LOAD = ['A finished boundary is the only kind they respect.', 'They only need one of you to come to the door.', 'The poles carry no wires. They hum on the hour.', 'If you hear someone you love outside, count who is inside.'];
