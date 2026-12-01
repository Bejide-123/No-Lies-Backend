import type { ModeId } from '../shared';
import { EXTRA } from './extra';

/*
  HOW TO EDIT THIS FILE
  - Each mode has groups: [tag, lines]. The tag becomes the question's category.
  - Start a line with 🔞 to mark it ADULT (hidden unless the room allows it).
  - Would You Rather: two options separated by " | "
  - Rank It: four options separated by " | ". For a custom instruction, write
    "instruction :: a | b | c | d".
  - IDs are generated from position (mlt-001, mlt-002...). So ONLY ADD NEW
    LINES AT THE END of a mode's last group, or add a new group at the end of
    the mode's list. Never reorder or delete lines, or ids will shift.
    To retire a question, replace the line with an empty string ''.
*/

type Group = [tag: string, lines: string[]];
interface ModeBank {
  mode: ModeId;
  prefix: string;
  groups: Group[];
}

export interface SeedQuestion {
  id: string;
  mode: ModeId;
  text: string;
  options: string[];
  rating: 'GENERAL' | 'ADULT';
  tags: string[];
}

const BANK: ModeBank[] = [
  // ───────────────────────── 1. MOST LIKELY TO ─────────────────────────
  {
    mode: 'MOST_LIKELY_TO',
    prefix: 'mlt',
    groups: [
      ['friends', [
        `Who is most likely to disappear from the group chat for a whole month?`,
        `Who is most likely to accidentally leak a secret?`,
        `Who is most likely to become famous?`,
        `Who is most likely to get married first?`,
        `Who is most likely to flirt their way out of trouble?`,
        `Who is most likely to send a six-minute voice note?`,
        `Who is most likely to reply with just "lol" and nothing else?`,
        `Who is most likely to forget your birthday?`,
        `Who is most likely to borrow money and "forget"?`,
        `Who is most likely to become a billionaire?`,
        `Who is most likely to say "I'm on my way" while still in bed?`,
        `Who is most likely to start gossip and act innocent?`,
        `Who is most likely to cry at a movie?`,
        `Who is most likely to get lost with Google Maps open?`,
        `Who is most likely to be late to their own wedding?`,
      ]],
      ['campus', [
        `Who is most likely to carry over a course and act like it's nothing?`,
        `Who is most likely to sleep through an exam?`,
        `Who is most likely to spend the whole semester allowance in one week?`,
        `Who is most likely to become a lecturer's favourite?`,
        `Who is most likely to say "the lecturer didn't teach us this" after every test?`,
        `Who is most likely to start reading the night before the exam?`,
        `Who is most likely to copy an assignment and still get it wrong?`,
        `Who is most likely to become class rep and disappear?`,
        `Who is most likely to become SUG president?`,
        `Who is most likely to skip class and still ask for the notes?`,
        `Who is most likely to graduate with a first class?`,
        `Who is most likely to get an extra year?`,
        `Who is most likely to cook indomie at 3am in the hostel?`,
        `Who is most likely to be the last to submit every group assignment?`,
        `Who is most likely to be caught sleeping in a lecture?`,
      ]],
      ['naija', [
        `Who is most likely to japa first?`,
        `Who is most likely to start a side hustle, tell everyone, then quit in two weeks?`,
        `Who is most likely to shout when NEPA takes light in the middle of a match?`,
        `Who is most likely to start a jollof rice argument and refuse to lose?`,
        `Who is most likely to overspend at an owambe?`,
        `Who is most likely to run after a danfo that is already moving?`,
        `Who is most likely to join a "business opportunity" that is clearly a pyramid scheme?`,
        `Who is most likely to say "sapa has caught me" every month?`,
        `Who is most likely to arrive at the party an hour before it ends?`,
        `Who is most likely to turn into their Naija parent?`,
        `Who is most likely to post on Status and say they are offline?`,
        `Who is most likely to survive Lagos traffic without losing their mind?`,
        `Who is most likely to take the last piece of chicken at an event?`,
        `Who is most likely to say they'll cook and order food instead?`,
        `Who is most likely to become the next big Afrobeats artist?`,
      ]],
      ['relationships', [
        `Who is most likely to date two people without either knowing?`,
        `Who is most likely to go back to an ex?`,
        `Who is most likely to have a secret relationship?`,
        `Who is most likely to ghost someone after a great first date?`,
        `Who is most likely to stay in a situationship for years?`,
        `Who is most likely to text their ex at 2am?`,
        `Who is most likely to fall in love with their best friend?`,
        `Who is most likely to get jealous over nothing?`,
        `Who is most likely to catch feelings first?`,
        `🔞 Who is most likely to have a friends-with-benefits situation?`,
        `🔞 Who is most likely to have kissed someone in this room?`,
        `🔞 Who is most likely to have a crush on someone in this room?`,
        `🔞 Who is most likely to send a risky text to the wrong person?`,
      ]],
    ],
  },

  // ───────────────────────── 2. PREDICT THE GROUP ─────────────────────────
  {
    mode: 'PREDICT_THE_GROUP',
    prefix: 'ptg',
    groups: [
      ['friends', [
        `Who in this group would survive longest on a deserted island?`,
        `Who would spend their last ₦10,000 on food?`,
        `Who is the biggest procrastinator?`,
        `Who would win a reality TV show?`,
        `Who would accidentally become a meme?`,
        `Who would last longest without their phone?`,
        `Who would cry first at a wedding?`,
        `Who would start a business that actually works?`,
        `Who would be the best at keeping a secret?`,
        `Who would be the first to cancel plans?`,
        `Who would be the best at planning a surprise party?`,
        `Who would give the worst advice?`,
      ]],
      ['campus', [
        `Who would be the first to graduate with a first class?`,
        `Who would get caught cheating in an exam?`,
        `Who would become a professor?`,
        `Who would lend you their notes and never ask for them back?`,
        `Who would still be in school after the extra year?`,
        `Who would argue with a lecturer over a score?`,
      ]],
      ['naija', [
        `Who would be the first to move abroad?`,
        `Who would become a politician?`,
        `Who would win Big Brother Naija?`,
        `Who would be the first to build a house?`,
        `Who would be the first to buy a car?`,
        `Who would host the best owambe?`,
        `Who would run for governor one day?`,
        `Who would never pay back a loan?`,
        `Who would lend you money and never stop reminding you?`,
      ]],
      ['relationships', [
        `Who would forgive a cheating partner?`,
        `Who would still be single at 35?`,
        `Who would marry for money?`,
        `Who would have a destination wedding?`,
        `🔞 Who would be most likely to have a secret situationship?`,
        `🔞 Who would be most likely to kiss someone at a party and pretend it never happened?`,
      ]],
    ],
  },

  // ───────────────────────── 3. WHO KNOWS WHO ─────────────────────────
  {
    mode: 'WHO_KNOWS_WHO',
    prefix: 'wkw',
    groups: [
      ['friends', [
        `What's their biggest pet peeve?`,
        `What's their dream country to visit?`,
        `What's their biggest insecurity?`,
        `What's their go-to comfort food?`,
        `What's their biggest relationship red flag?`,
        `What is one thing they could never forgive?`,
        `What's their biggest fear?`,
        `What's their most-played song right now?`,
        `What's their go-to excuse when they're late?`,
        `What's the first thing they do when they wake up?`,
        `What would they spend ₦1 million on first?`,
        `What's their dream job?`,
        `What's their love language?`,
      ]],
      ['campus', [
        `What's their biggest academic struggle?`,
        `Which course do they hate the most?`,
        `What's their most embarrassing moment in school?`,
        `What's their biggest regret in school so far?`,
        `What's the worst grade they've ever got?`,
      ]],
      ['naija', [
        `What's their opinion on jollof rice?`,
        `What do they do when sapa hits?`,
        `What's their favourite Nigerian food?`,
        `Which Nigerian celebrity would they love to meet?`,
        `What do they do when NEPA takes light?`,
      ]],
      ['relationships', [
        `What's their ideal first date?`,
        `What's the first thing they notice about someone?`,
        `🔞 What's their biggest turn-on?`,
        `🔞 Would they rather have a casual fling or a serious relationship?`,
        `🔞 Have they ever had a crush on someone in their friendship circle?`,
        `🔞 What's their biggest turn-off?`,
      ]],
    ],
  },

  // ───────────────────────── 4. HOT TAKES (rate 1-5) ─────────────────────────
  {
    mode: 'HOT_TAKES',
    prefix: 'ht',
    groups: [
      ['friends', [
        `Being attractive makes life significantly easier.`,
        `Money is more important than passion.`,
        `It's okay to ghost someone who annoys you.`,
        `Voice notes are better than texting.`,
        `It's fine to cancel plans at the last minute.`,
        `You should never lend money to friends.`,
        `Social media makes people fake.`,
        `Leaving someone on "seen" should be illegal.`,
      ]],
      ['campus', [
        `Group assignments are a scam.`,
        `A degree is not necessary to succeed.`,
        `SIWES is a waste of time.`,
        `Hostel life is better than living at home.`,
        `Attendance should not count for marks.`,
        `Everyone should learn a tech skill, whatever their course.`,
        `Reading all night before an exam actually works.`,
      ]],
      ['naija', [
        `Nigerian jollof is better than Ghanaian jollof.`,
        `Japa is the only way to make it.`,
        `Owambe is overrated.`,
        `Detty December is overrated.`,
        `Naija parents are too strict.`,
        `Naija music is the best in the world.`,
        `Spending big at owambes is a waste of money.`,
      ]],
      ['relationships', [
        `University relationships rarely last.`,
        `Your partner should have access to your phone.`,
        `Having opposite-sex best friends while in a relationship is perfectly fine.`,
        `You can genuinely love someone and still cheat on them.`,
        `The man should always pay on the first date.`,
        `It's okay to split the bill on a first date.`,
        `Long-distance relationships never work.`,
        `🔞 Having a body count shouldn't matter in a relationship.`,
        `🔞 Casual hookups are better than complicated relationships.`,
        `🔞 It's possible to be physically attracted to someone without having feelings for them.`,
      ]],
    ],
  },

  // ───────────────────────── 5. WOULD YOU RATHER ─────────────────────────
  {
    mode: 'WOULD_YOU_RATHER',
    prefix: 'wyr',
    groups: [
      ['friends', [
        `Be rich but unknown | Be famous but broke`,
        `Lose your phone for a month | Lose all your social media accounts`,
        `Have your search history exposed | Have your camera roll exposed`,
        `Never use social media again | Never watch movies again`,
        `Know when you'll die | Know how you'll die`,
        `Have your parents read all your chats | Have your friends read all your DMs`,
        `Always be 10 minutes late | Always be 30 minutes early`,
        `Have a rewind button for your life | Have a pause button for your life`,
      ]],
      ['campus', [
        `Carry over one course | Repeat the whole semester`,
        `Have your CGPA made public | Have your bank balance made public`,
        `Have a lecturer as your parent | Have your parent as your lecturer`,
        `Sit an exam you didn't read for | Present a project you didn't prepare for`,
        `Live in a noisy hostel for a year | Commute three hours every day`,
        `Have a lecturer who never shows up | Have a lecturer who never lets you go home`,
        `Cook every meal yourself for a year | Eat only mama put for a year`,
        `Be class rep for a year | Submit every group assignment alone`,
      ]],
      ['naija', [
        `Have free data forever but no light | Have light forever but no data`,
        `Japa tomorrow and miss home | Stay in Nigeria and thrive`,
        `Attend every owambe in town | Never attend one again`,
        `Eat jollof every day | Never eat jollof again`,
        `Be stuck in Lagos traffic for five hours | Walk for three hours in the sun`,
        `Take danfo everywhere | Take okada everywhere`,
        `Eat suya every day | Eat shawarma every day`,
        `Pay ₦100,000 for a Detty December ticket | Stay home and sleep`,
        `Have Naija parents track your location | Have your siblings read your chats`,
        `Fix NEPA for a year | Get free data for a year`,
      ]],
      ['relationships', [
        `Date someone extremely attractive but boring | Date someone average-looking but hilarious`,
        `Date someone who is always late | Date someone who always cancels`,
        `Have your partner read your DMs | Have your partner know your passwords`,
        `Have an ex show up at your wedding | Not be invited to theirs`,
        `Be the one who loves more | Be the one who is loved more`,
        `Have a quiet wedding | Have an owambe people talk about for years`,
        `🔞 Have your most embarrassing intimate moment exposed | Have your biggest crush revealed`,
        `🔞 Date someone with amazing chemistry but terrible communication | Date someone with amazing communication but no physical chemistry`,
        `🔞 Have your partner know every person you've ever kissed | Have your partner know every person you've ever had a crush on`,
      ]],
    ],
  },

  // ───────────────────────── 6. NEVER HAVE I EVER ─────────────────────────
  {
    mode: 'NEVER_HAVE_I_EVER',
    prefix: 'nhie',
    groups: [
      ['campus', [
        `Never have I ever pretended to be sick to avoid attending class.`,
        `Never have I ever had a crush on a lecturer.`,
        `Never have I ever submitted an assignment I copied word for word.`,
        `Never have I ever slept through a lecture.`,
        `Never have I ever pretended to understand what the lecturer was saying.`,
        `Never have I ever failed a course.`,
        `Never have I ever asked my parents for money for "textbooks" I didn't buy.`,
        `Never have I ever cried because the power went off before I saved my work.`,
        `Never have I ever eaten food from the hostel fridge that wasn't mine.`,
        `Never have I ever signed attendance for someone who wasn't there.`,
        `Never have I ever read a whole textbook the night before an exam.`,
      ]],
      ['friends', [
        `Never have I ever had a crush on a friend's sibling.`,
        `Never have I ever stalked someone's social media for over an hour.`,
        `Never have I ever sent a message and immediately regretted it.`,
        `Never have I ever lied about my relationship status.`,
        `Never have I ever sent a message to the wrong person.`,
        `Never have I ever muted a group chat the second I was added.`,
        `Never have I ever screenshotted a chat to show a friend.`,
        `Never have I ever forgotten someone's name right after they told me.`,
        `Never have I ever laughed at a joke I didn't understand.`,
        `Never have I ever lied about being busy to avoid hanging out.`,
        `Never have I ever worn the same outfit two days in a row and hoped no one noticed.`,
        `Never have I ever borrowed something and never returned it.`,
      ]],
      ['naija', [
        `Never have I ever taken more jollof than I could finish at an owambe.`,
        `Never have I ever said "I'm on my way" while still at home.`,
        `Never have I ever used "sapa" as an excuse to skip an outing.`,
        `Never have I ever fought for the last piece of chicken at an event.`,
        `Never have I ever pretended to have no data to avoid a video call.`,
        `Never have I ever run for a danfo and still missed it.`,
        `Never have I ever lied to my parents about where I was.`,
        `Never have I ever eaten suya at 2am.`,
      ]],
      ['relationships', [
        `Never have I ever liked an old photo while stalking someone.`,
        `Never have I ever texted my ex after saying I was over them.`,
        `🔞 Never have I ever kissed more than one person in 24 hours.`,
        `🔞 Never have I ever had a secret hookup.`,
        `🔞 Never have I ever sent a risky picture.`,
        `🔞 Never have I ever been attracted to two people in the same friendship group.`,
      ]],
    ],
  },

  // ───────────────────────── 7. RED OR GREEN FLAG ─────────────────────────
  {
    mode: 'RED_GREEN_FLAG',
    prefix: 'rgf',
    groups: [
      ['relationships', [
        `They still talk to their ex.`,
        `They have a lot of opposite-sex friends.`,
        `They don't post their partner on social media.`,
        `They always split bills equally.`,
        `They remember tiny details about you.`,
        `They need alone time even when they're in a relationship.`,
        `They like all their ex's posts.`,
        `They share their location with you.`,
        `They want you to meet their family within a month.`,
        `They keep their ex's photos.`,
        `They only reply to your messages after six hours.`,
        `They give you one-word replies.`,
        `They post their partner on every occasion.`,
        `They ask for your phone password.`,
        `They always pay for dates.`,
        `They remember your food order.`,
        `🔞 They have a high body count.`,
        `🔞 They enjoy flirting but insist it means nothing.`,
        `🔞 They are still friends with someone they've previously slept with.`,
        `🔞 They want an open relationship.`,
      ]],
      ['friends', [
        `They are nice to you but rude to waiters.`,
        `They are always online but never reply.`,
        `They borrow money often.`,
        `They never pay back what they borrow.`,
        `They apologise first, even when it's not their fault.`,
        `They don't like your friends.`,
        `They are always broke but always at the party.`,
        `They bring snacks without being asked.`,
        `They show up late to everything.`,
      ]],
      ['campus', [
        `They read the group assignment instructions only on submission day.`,
        `They share their notes freely.`,
        `They disappear during group projects.`,
        `They always want to "study together" but never study.`,
      ]],
      ['naija', [
        `They say "I'll call you back" and never do.`,
        `They show up to an owambe uninvited.`,
        `They always ask what you brought when they visit.`,
        `They call their parents every day.`,
      ]],
    ],
  },

  // ───────────────────────── 8. RANK IT (4 options) ─────────────────────────
  {
    mode: 'RANK_IT',
    prefix: 'rnk',
    groups: [
      ['food', [
        `Jollof rice | Fried rice | Amala | Eba`,
        `Suya | Shawarma | Pounded yam | Moi moi`,
        `Puff puff | Chin chin | Meat pie | Gala`,
        `Indomie | Spaghetti | Rice and stew | Beans`,
        `Chapman | Zobo | Malt | Fanta`,
      ]],
      ['social', [
        `Instagram | TikTok | Snapchat | X`,
        `Netflix | YouTube | Spotify | Gaming`,
        `Texting | Voice notes | Phone calls | FaceTime`,
      ]],
      ['life', [
        `Money | Love | Peace of mind | Fame`,
        `Dating | Situationships | Talking stages | Being single`,
        `Rank from most to least stressful :: Exams | Sapa | Lagos traffic | NEPA`,
        `Rank from most to least annoying :: Bad network | Power cuts | Fuel price | Traffic`,
        `Rank from best to worst :: Owambe | House party | Club | Beach`,
        `Rank your favourite way to travel, best to worst :: Danfo | Keke | Okada | Uber`,
        `Rank from most to least embarrassing :: Failing a course | Getting ghosted | Being broke | Being caught lying`,
      ]],
      ['campus', [
        `Rank from best to worst :: Early morning lecture | Evening lecture | Online class | Practical session`,
        `Rank from best to worst place to read :: Library | Hostel | Lecture hall | Under a tree`,
        `Rank from most to least important in a lecturer :: Funny | Fair | Helpful | Strict`,
      ]],
      ['relationships', [
        `Rank from most to least important in a partner :: Loyalty | Humour | Looks | Money`,
        `🔞 First date | First kiss | First trip together | Meeting the parents`,
        `🔞 Kissing | Cuddling | Flirting | Deep conversations`,
        `🔞 Physical attraction | Emotional connection | Financial stability | Shared values`,
        `🔞 Looks | Personality | Bedroom chemistry | Financial status`,
      ]],
    ],
  },

  // ───────────────────────── 9. TWO TRUTHS & A LIE (prompt cards) ─────────────────────────
  {
    mode: 'TWO_TRUTHS',
    prefix: 'ttl',
    groups: [
      ['friends', [
        `A time I embarrassed myself in public.`,
        `A celebrity I've met or almost met.`,
        `A strange thing I've done for money.`,
        `A time I got caught doing something I shouldn't.`,
        `A country I've visited or want to visit.`,
        `A secret talent nobody here knows about.`,
        `Something I did in secondary school that I'd never admit.`,
        `A place I got lost in.`,
        `A food I tried that shocked me.`,
      ]],
      ['campus', [
        `A time I almost missed an exam.`,
        `The worst excuse I've given a lecturer.`,
        `Something I did to avoid a class.`,
      ]],
      ['naija', [
        `A Nigerian celebrity I've seen in real life.`,
        `A time something went wrong at an owambe.`,
        `A trip that went badly.`,
      ]],
      ['relationships', [
        `🔞 The most unusual place I've kissed someone.`,
        `🔞 The wildest date I've ever been on.`,
        `🔞 Someone unexpected I've had a crush on.`,
        `🔞 Something romantic I've done that nobody knows about.`,
      ]],
    ],
  },

  // ───────────────────────── 10. LIE DETECTOR ─────────────────────────
  {
    mode: 'LIE_DETECTOR',
    prefix: 'ld',
    groups: [
      ['friends', [
        `Have you ever lied to get out of trouble?`,
        `Have you ever pretended to like someone's gift?`,
        `Have you ever secretly disliked someone in this group?`,
        `Have you ever borrowed something and never returned it?`,
        `Have you ever pretended not to see a friend's call?`,
        `Have you ever blocked someone and unblocked them later?`,
        `Have you ever taken credit for someone else's idea?`,
        `Have you ever faked a phone call to avoid someone?`,
        `Have you ever lied about being busy?`,
        `Have you ever read a message and ignored it on purpose for days?`,
      ]],
      ['campus', [
        `Have you ever cheated in an examination?`,
        `Have you ever lied about your academic performance?`,
        `Have you ever lied about your CGPA?`,
        `Have you ever cried in a lecture hall?`,
        `Have you ever copied someone's assignment?`,
        `Have you ever slept through an exam?`,
      ]],
      ['naija', [
        `Have you ever lied about having no money when you did?`,
        `Have you ever eaten at an owambe you weren't invited to?`,
        `Have you ever lied to your parents about where you were?`,
        `Have you ever pretended to have no data to avoid someone?`,
      ]],
      ['relationships', [
        `Have you ever stalked an ex's page this month?`,
        `🔞 Have you ever lied about your relationship status to get someone's attention?`,
        `🔞 Have you ever kissed someone and regretted it immediately?`,
        `🔞 Have you ever had feelings for two people at the same time?`,
        `🔞 Have you ever kept someone around just for attention?`,
      ]],
    ],
  },

  // ───────────────────────── 11. WHO SAID IT (example confessions) ─────────────────────────
  {
    mode: 'WHO_SAID_IT',
    prefix: 'wsi',
    groups: [
      ['friends', [
        `I've skipped an entire class just because I didn't feel like going.`,
        `I've pretended not to see someone so I wouldn't have to greet them.`,
        `I've lied about being busy because I didn't want to hang out.`,
        `I've secretly judged someone's relationship.`,
        `I've gone through someone's phone when they weren't looking.`,
        `I've rehearsed a conversation in the mirror.`,
        `I've blocked someone and unblocked them a week later.`,
        `I've laughed at a joke I didn't understand.`,
        `I've pretended to love a gift.`,
        `I've made up a story to explain being late.`,
        `I've never read the course outline.`,
      ]],
      ['naija', [
        `I've said "I'm on my way" while still in bed.`,
        `I've lied about having no data to avoid a video call.`,
        `I've borrowed money from two people for the same reason.`,
        `I've gone to an owambe just for the food.`,
      ]],
      ['relationships', [
        `I've had a crush on someone in this group.`,
        `🔞 I've had a crush on two people who know each other.`,
        `🔞 I've kissed someone and never told my friends.`,
        `🔞 I've had a situationship I would never admit publicly.`,
        `🔞 I've entertained someone I knew I would never date.`,
      ]],
    ],
  },

  // ───────────────────────── 12. THINK ALIKE ─────────────────────────
  {
    mode: 'THINK_ALIKE',
    prefix: 'ta',
    groups: [
      ['food', [
        `Name the first Nigerian food that comes to mind.`,
        `Name a Nigerian snack.`,
        `Name a street food.`,
        `Name something you'd eat at an owambe.`,
        `Name a drink you'd order at a party.`,
      ]],
      ['campus', [
        `Name a popular university hangout activity.`,
        `Name a course every student dreads.`,
        `Name something students spend too much money on.`,
        `Name something you'd find in a hostel room.`,
        `Name an excuse students give for missing class.`,
        `Name the first app you open in the morning.`,
        `Name something you can't leave the house without.`,
      ]],
      ['naija', [
        `Name a country everyone wants to visit.`,
        `Name a Nigerian celebrity.`,
        `Name a Nigerian artist.`,
        `Name something every Nigerian child has heard from their parents.`,
        `Name something you do when NEPA takes light.`,
        `Name something you buy when sapa is ending.`,
        `Name a Nigerian city.`,
        `Name a pidgin word everyone knows.`,
        `Name a popular excuse for being late.`,
      ]],
      ['relationships', [
        `Name the biggest red flag in a partner.`,
        `Name the best gift for a partner.`,
        `Name a reason couples break up.`,
        `🔞 Name the biggest turn-on in a potential partner.`,
        `🔞 Name the most common reason people cheat.`,
        `🔞 Name a place where couples might sneak away for privacy.`,
        `🔞 Name one thing that instantly kills romantic attraction.`,
      ]],
    ],
  },
];

// ───────────────────────── parser ─────────────────────────

const ADULT_MARK = '🔞';

export function buildQuestions(): SeedQuestion[] {
  const out: SeedQuestion[] = [];
  const seenIds = new Set<string>();

  for (const bank of BANK) {
    let n = 0;
    for (const [tag, lines] of [...bank.groups, ...(EXTRA[bank.mode] ?? [])]) {
      for (const raw of lines) {
        n++;
        let line = raw.trim();
        if (!line) continue; // retired slot: keeps numbering stable

        const rating: SeedQuestion['rating'] = line.startsWith(ADULT_MARK) ? 'ADULT' : 'GENERAL';
        if (rating === 'ADULT') line = line.slice(ADULT_MARK.length).trim();

        let text = line;
        let options: string[] = [];
        const hasCustomText = line.includes(' :: ');

        if (hasCustomText) {
          const [t = '', rest = ''] = line.split(' :: ');
          text = t.trim();
          options = rest.split(' | ').map((s) => s.trim());
        } else if (line.includes(' | ')) {
          options = line.split(' | ').map((s) => s.trim());
        }

        if (options.length) {
          if (bank.mode === 'WOULD_YOU_RATHER') text = 'Would you rather…';
          else if (!hasCustomText) text = 'Rank these from best to worst';
        }

        const id = `${bank.prefix}-${String(n).padStart(3, '0')}`;

        // Sanity checks: fail loudly instead of seeding bad data.
        if (seenIds.has(id)) throw new Error(`Duplicate id ${id}`);
        seenIds.add(id);
        if (bank.mode === 'WOULD_YOU_RATHER' && options.length !== 2)
          throw new Error(`${id}: Would You Rather needs exactly 2 options -> ${raw}`);
        if (bank.mode === 'RANK_IT' && options.length !== 4)
          throw new Error(`${id}: Rank It needs exactly 4 options -> ${raw}`);

        out.push({ id, mode: bank.mode, text, options, rating, tags: [tag] });
      }
    }
  }
  return out;
}