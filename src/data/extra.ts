import type { ModeId } from '../shared';

/*
  EXTRA QUESTIONS (appended after each mode's groups in questions.ts)
  Same format and rules as questions.ts:
  - 🔞 at the start of a line = ADULT (only shown when the room allows 18+)
  - Would You Rather: exactly 2 options separated by " | "
  - Rank It: 4 options separated by " | ", or "instruction :: a | b | c | d"
  - ONLY ADD NEW LINES AT THE END of a mode's list (ids come from position).
  - Starter prompts for Who Said It are tagged 'starter'.
*/

type Group = [tag: string, lines: string[]];

export const EXTRA: Partial<Record<ModeId, Group[]>> = {
  // ───────────── Most Likely To ─────────────
  MOST_LIKELY_TO: [
    ['relationships', [
      `🔞 Who is most likely to have a one-night stand?`,
      `🔞 Who is most likely to be the best kisser in the group?`,
      `🔞 Who is most likely to sneak out of a party with someone?`,
      `🔞 Who is most likely to slide into someone's DMs with a terrible line?`,
      `🔞 Who is most likely to catch feelings after a one-night thing?`,
      `🔞 Who is most likely to get caught in a compromising situation?`,
      `🔞 Who is most likely to hook up with an ex's friend?`,
      `🔞 Who is most likely to say "it's not what it looks like"?`,
      `🔞 Who is most likely to have the most active love life?`,
      `🔞 Who is most likely to fall for someone who's already taken?`,
      `🔞 Who is most likely to have a secret admirer in this room?`,
      `🔞 Who is most likely to hide a relationship from their parents for years?`,
    ]],
  ],

  // ───────────── Predict the Group ─────────────
  PREDICT_THE_GROUP: [
    ['relationships', [
      `🔞 Who would be the first to hook up at a party?`,
      `🔞 Who would be the best kisser?`,
      `🔞 Who would date two people at once for a month?`,
      `🔞 Who would sneak a date into a family event?`,
      `🔞 Who would be the most romantic partner?`,
      `🔞 Who would be the worst at hiding a crush?`,
      `🔞 Who would have a love story they can never tell their parents?`,
      `🔞 Who would get caught sneaking out first?`,
    ]],
  ],

  // ───────────── Who Knows Who ─────────────
  WHO_KNOWS_WHO: [
    ['friends', [
      `What's their most-used excuse?`,
      `What's their most embarrassing nickname?`,
      `What song would they sing at karaoke?`,
      `What's the pettiest thing they've ever done?`,
      `What's their biggest guilty pleasure?`,
      `What's the weirdest food combination they love?`,
      `What's their worst habit?`,
      `Who is their celebrity crush?`,
      `What would their dream wedding look like?`,
      `What's their biggest flex?`,
      `What's the one thing they can't live without?`,
    ]],
    ['relationships', [
      `🔞 Who was their first crush?`,
      `🔞 What's the most daring thing they've done for love?`,
      `🔞 What's their biggest relationship regret?`,
      `🔞 Have they ever dated someone they were embarrassed about?`,
      `🔞 What's their most unforgettable date?`,
      `🔞 What's their kissing style: shy, bold, or all over the place?`,
    ]],
  ],

  // ───────────── Hot Takes ─────────────
  HOT_TAKES: [
    ['relationships', [
      `🔞 One-night stands are fine if everyone is on the same page.`,
      `🔞 Chemistry matters more than compatibility.`,
      `🔞 Sleeping with an ex is never a good idea.`,
      `🔞 You should talk about past partners before getting serious.`,
      `🔞 Flirting with other people while in a relationship is harmless.`,
      `🔞 Friends with benefits always ends badly.`,
      `🔞 Kissing on the first date is expected.`,
      `🔞 Your partner's body count is none of your business.`,
    ]],
  ],

  // ───────────── Would You Rather ─────────────
  WOULD_YOU_RATHER: [
    ['relationships', [
      `🔞 Have your first kiss story told at your wedding | Have your worst date story told at your wedding`,
      `🔞 Be able to read your crush's mind for a day | Be able to make anyone forget one embarrassing moment`,
      `🔞 Date someone amazing your friends hate | Date someone your friends love but you feel nothing for`,
      `🔞 Have a secret relationship for a year | Have a very public relationship for a month`,
      `🔞 Have your ex see all your DMs | Have your crush see all your DMs`,
      `🔞 Never kiss again | Never flirt again`,
      `🔞 Know your partner's body count | Have them know yours`,
      `🔞 Be caught kissing by your parents | Be caught kissing by your lecturer`,
    ]],
  ],

  // ───────────── Never Have I Ever ─────────────
  NEVER_HAVE_I_EVER: [
    ['relationships', [
      `🔞 Never have I ever had a crush on someone I shouldn't.`,
      `🔞 Never have I ever hooked up with someone and regretted it.`,
      `🔞 Never have I ever kissed someone in a public place.`,
      `🔞 Never have I ever sneaked someone into my room.`,
      `🔞 Never have I ever been caught kissing someone.`,
      `🔞 Never have I ever flirted with someone to get something.`,
      `🔞 Never have I ever dated two people at the same time.`,
      `🔞 Never have I ever ended a relationship by text.`,
      `🔞 Never have I ever liked someone my friend was into.`,
      `🔞 Never have I ever deleted messages so my partner wouldn't see.`,
    ]],
  ],

  // ───────────── Red or Green Flag ─────────────
  RED_GREEN_FLAG: [
    ['relationships', [
      `🔞 They flirt openly in front of their partner's friends.`,
      `🔞 They talk about their exes on a first date.`,
      `🔞 They want to hook up on the first date.`,
      `🔞 They are completely open about their past.`,
      `🔞 They refuse to say how many people they've dated.`,
      `🔞 They ask for pictures too early.`,
      `🔞 They always make the first move.`,
      `🔞 They get jealous when you look at someone else.`,
      `🔞 They have never been single for more than a month.`,
      `🔞 They keep a "backup" in their DMs.`,
    ]],
  ],

  // ───────────── Rank It ─────────────
  RANK_IT: [
    ['relationships', [
      `🔞 Rank from most to least attractive trait :: Confidence | Humour | Looks | Intelligence`,
      `🔞 Rank from best to worst date idea :: Cinema | Dinner | House party | Beach`,
      `🔞 Rank from biggest to smallest turn-off :: Bad hygiene | Rudeness | Bad manners | Boasting`,
      `🔞 Rank from most to least romantic :: A surprise trip | A handwritten letter | A late-night call | Cooking for them`,
      `🔞 Rank from best to worst relationship stage :: Talking stage | Situationship | Dating | Marriage`,
    ]],
  ],

  // ───────────── Two Truths & a Lie (prompt cards) ─────────────
  TWO_TRUTHS: [
    ['friends', [
      `Something I've won.`,
      `A famous person I've almost met.`,
      `A job I've had that nobody expects.`,
      `A thing I'm secretly good at.`,
      `A food I refuse to eat.`,
      `A weird fear I have.`,
      `Something I did on a dare.`,
      `A place I've been that most people haven't.`,
    ]],
    ['relationships', [
      `🔞 The longest I've had a crush on someone.`,
      `🔞 A date that went hilariously wrong.`,
      `🔞 Something I did to impress someone.`,
      `🔞 A time I got caught flirting.`,
    ]],
  ],

  // ───────────── Lie Detector ─────────────
  LIE_DETECTOR: [
    ['friends', [
      `Have you ever pretended to be asleep to avoid a call?`,
      `Have you ever re-gifted a present?`,
      `Have you ever sent a text about someone to that same someone?`,
      `Have you ever told a friend a secret that wasn't yours?`,
      `Have you ever sent a voice note and then deleted it?`,
      `Have you ever pretended to be busy to avoid a family plan?`,
      `Have you ever lied to a lecturer about why you missed class?`,
      `Have you ever laughed at someone's pain and felt bad after?`,
    ]],
    ['relationships', [
      `🔞 Have you ever had a crush on someone's partner?`,
      `🔞 Have you ever sneaked someone into your room?`,
      `🔞 Have you ever been in a situationship you couldn't explain to your friends?`,
      `🔞 Have you ever kissed someone you just met?`,
      `🔞 Have you ever lied about how many people you've dated?`,
      `🔞 Have you ever texted an ex while in a relationship?`,
    ]],
  ],

  // ───────────── Who Said It (confession starters) ─────────────
  WHO_SAID_IT: [
    ['starter', [
      `Something I've done and never told anyone…`,
      `A secret crush I've had…`,
      `The most embarrassing thing that happened to me at school…`,
      `A lie I told that got out of hand…`,
      `Something I pretend to like but don't…`,
      `Something I judged someone for in secret…`,
      `A time I was a bad friend…`,
      `A habit I'm embarrassed about…`,
      `The pettiest thing I've ever done…`,
      `A rule I broke and got away with…`,
      `Something I'd do if no one found out…`,
      `What I really think when someone says "let's catch up"…`,
      `🔞 My most embarrassing romantic moment…`,
      `🔞 Someone I shouldn't have kissed…`,
      `🔞 A crush I've never admitted…`,
      `🔞 My biggest dating regret…`,
    ]],
  ],

  // ───────────── Think Alike ─────────────
  THINK_ALIKE: [
    ['relationships', [
      `🔞 Name a famous couple everyone loves.`,
      `🔞 Name the most attractive trait in a person.`,
      `🔞 Name something people lie about on dating profiles.`,
      `🔞 Name a classic first date spot.`,
      `🔞 Name the worst pick-up line.`,
      `🔞 Name something that makes you instantly attracted to someone.`,
      `🔞 Name the most awkward thing that can happen on a date.`,
    ]],
  ],
};