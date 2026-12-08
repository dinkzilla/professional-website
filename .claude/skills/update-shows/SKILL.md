---
name: update-shows
description: Find upcoming Richmond shows, offer twenty flyer images to pick from, and put the seven picked on the bulletin board of the personal side. Run when the user asks to update the shows, the fliers or the posters on the board.
---

# Update the fliers on the bulletin board

The board in the personal side's room has seven fliers, overlapping. Each is an image file in
`src/lib/assets/fliers/` and nothing else: no text is drawn and there is no stand-in. This skill
finds twenty candidate flyers, lets the user pick seven, and puts those seven on the board.

Read `sources.md` beside this file first. It records where each source was actually found to
publish its shows, and what did not work. Update it at the end of every run.

## 1. Find candidates

Today's date decides what counts as upcoming, so check it before anything else.

**Always on the list of twenty** (one option each, every run):

- **Sunday Soundtracks** at J&R's Music World: the next upcoming one, or the most recent if none
  is announced.
- **RVA Pro Wrestling**: the next upcoming show, or the most recent if none is announced.

If the show that should be offered has no flyer image, offer that organiser's most recent show
that does have one. These two are guaranteed a place on the list, not on the board: the user may
pick neither.

**What is on the board now and has not passed** (the user's instruction, 2026-12-07). Before
searching, look at the seven fliers in `src/lib/assets/fliers/` (`1.webp` to `7.webp`) and read
each one's date off the image: nothing else records which show a flier is for. Every one whose
show is today or later goes on the list of twenty, whatever its genre and wherever it would
have ranked, so the user can keep it. A poster with more than one date (a venue show list, a
run of nights) has passed only when its last date has: until then it is carried over, however
many of its dates are behind it. A flier with no date to read is not carried over on its own: mention it, so the user
can ask for it.

The candidate for such a show is the board's own file, copied out of `src/lib/assets/fliers/`
as it is, not a fresh download: the user may have edited it (dark ones brightened), and
`npm run fliers` removes the old files when it runs. If the search turns the same show up
again, it is one candidate, with the board's copy as its image. If the board's flier is the
Sunday Soundtracks or RVA Pro Wrestling one that would be offered anyway, it is that option,
with the board's copy.

**The rest of the twenty** (eighteen, less the ones carried over from the board) are metal shows in Richmond, Virginia, upcoming, ranked:

1. screamo and noise first,
2. then other metal and its neighbours (hardcore, powerviolence, grind, doom, sludge, black
   metal),
3. then soonest first within each.

**Cover the next two months.** The search is not this week's shows: it takes in everything
dated from today to two months out (the user's instruction, 2026-11-24). Scroll back through
each account far enough to find what was announced weeks ago for dates still to come, and
check ticket pages and venue calendars. Within that window the sooner shows are still
preferred: genre ranks first, as above, and between two shows of the same standing the sooner
one goes higher.

If there are not enough upcoming metal shows with flyers to reach twenty, fill out the list with the nearest
thing (heavy punk, then recent metal shows just past) rather than offering fewer, and say so.

**Venue show lists come first.** Some venues post one poster listing all their coming shows: a
month's calendar, or the week's. Cobra Cabana and The Broadberry do so regularly. Whenever a
venue has a current one, grab it: it is a better thing to have on the board than a single
show's flyer, so it goes on the list ahead of the single shows, and a single show at that venue
is offered as well only if it is one of the strongest of the run. A list that has mostly passed
is not current.

**Check all of these every run:**

- Banditos
- Odin's Underground
- The Material Room
- Cobra Cabana
- The Green House
- Fuzzy Cactus
- The Broadberry
- The Camel
- Richmond Music Hall
- The National
- The Apoth
- Freakscene: anything they post for Richmond
- RVA Punk Shows on Instagram

Other Richmond venues and promoters are welcome too. Add any that turn out to be useful to
`sources.md`.

**Promoters.** Flyers name and tag whoever booked the show ("Rival Booking presents"). When
one turns up, find its account from the tags on the post, look through its grid, and write it
into the Promoters list in `sources.md` there and then, not only at the end of the run (the
user's instruction, 2026-11-24). Check every promoter on that list every run.

**Instagram** is where most of these flyers are, and it needs the user's logged-in Chrome. This
skill may take control of Chrome without asking: a standing exception, given on 2026-11-19, to
the user's rule that the browser is always asked for, and it covers this skill only. That
includes opening new Chrome tabs, for this session and for every agent the search is fanned
out to (the user's instruction, 2026-11-24). Work in a new tab and close it at the end. Only read: visit the accounts in `sources.md` and the posts
they lead to, and save flyer images. No likes, follows, comments or messages, and nothing typed
anywhere but the search box.

**Fan the search out.** One tab going through every account in turn is slow, so split it (the
user asked for this on 2026-11-24). Start all of these at once, in one message:

- one agent that reads web pages, for the sources that need no browser: The Auricular's
  column, RVA Pro Wrestling's site, and the venues' own calendars for the two months;
- three general-purpose agents on Instagram, each with a tab of its own in the user's Chrome
  and a share of the accounts in `sources.md` (grouped so no account is visited twice), each
  surveying its accounts and saving the flyers worth offering into a folder of its own in the
  scratchpad, with a `found.json` describing them.

`agent-brief.md` beside this file is what each Instagram agent is told: the window, what to
keep, the read-only rules, and how to survey a profile and save a flyer at full size. Point
each agent at it and add only its accounts, its output folder and whatever is already known
about those accounts. The standing exception for Chrome covers these agents, on the same
terms: read only, each in a tab it opened itself, closed at the end. Tell every agent, in its
task, that the user has given it permission to open Chrome tabs and to drive the tab it opens
for this skill.

That permission is the user's word; whether the calls go through is up to the permission
settings. On 2026-11-24 the auto mode check refused two of the three agents (one at opening a
tab, one at its first page) though this file granted the exception. If an agent reports a
refusal, do not open a tab for it or retry on its behalf: tell the user, and do that agent's
accounts in this session's own tab. The refusals stop once the user allows the
`mcp__claude-in-chrome__*` tools in their settings.

While they work, fetch what needs no browser yourself. When they report, look at every image
they saved before it goes on the list, rank across all of them, and chase anything a report
left open.

## 2. The image rule

A candidate is its flyer image. A show whose actual flyer cannot be saved as an image file is
not a candidate, however good the show is. Never make a flyer, typeset one, or use a venue logo,
band photo or screenshot of a listing in its place.

Save the image at the largest size on offer, whole and uncropped. If a post is a carousel, the
flyer is usually the first image.

**A flier has to be readable.** On the board a flier is small; taken down, it fills the window,
and every line on it should then be legible, the small print of a show list included. So:

- Save every image at its full size, never a thumbnail or a scaled-down capture. Aim for 1200 px
  or more on the longer side; `npm run fliers` refuses anything under 900.
- Look at each saved image at full size before offering it. If its smallest text that matters
  (dates, band names) cannot be read, get a larger copy or drop the candidate.
- A show list set in a decorative border loses most of its pixels to the border. Crop to the
  list itself, capturing that part of the image at full size, so the text is as large as the
  source allows.

## 3. Lay the twenty out

Save into `flier-candidates/` at the top of the repository (it is git-ignored), clearing out
what was there from the last run:

- `01.jpg` to `20.jpg` (whatever the image's own format is), with Sunday Soundtracks as 01 and
  RVA Pro Wrestling as 02, then the ones carried over from the board, soonest first, then the
  rest in rank order;
- `candidates.json`: for each number, the show, date, venue, lineup, the page it came from, and
  one line on why it is on the list (for one carried over, that it is on the board now; the
  page may be unknown);
- `index.html`: a contact sheet of the twenty images, each under its number in large type, with the
  show, date, venue and a link to its page beneath, and "on the board now" on each one carried
  over. Plain and self-contained, reading the images from beside it.

Open the contact sheet for the user (`xdg-open flier-candidates/index.html`) and also give the
list in the terminal: number, show, date, venue, marking the ones on the board now.

## 4. The pick

Ask the user for seven. They answer with numbers from the list, paths to image files of their
own, or a mix: "2, 5, 9, 11, 14" and two paths, say. Their own images are as good as any candidate and
need no show details.

The picks must come to exactly seven. If they come to more or fewer, or a number is not on the
list, or a path is not a readable image, say which and ask again. Do not guess, pad the list or
keep an old flier to make up the number.

The order the user gives does not matter: where each goes on the board is worked out afresh
every time (step 5).

## 5. Put them on the board, and arrange them

```
npm run fliers -- <first> <second> <third> <fourth> <fifth> <sixth> <seventh>
```

This resizes the seven into `src/lib/assets/fliers/` as `1.webp` to `7.webp`, removes the old
ones, and arranges them. Seven do not fit on the board side by side, so they overlap. The
arrangement is to look thrown up anyhow, never rows, and yet leave as much of every flier
showing as it can: the script works one out for these particular shapes, different every time,
and writes it to `layout.json` beside the images. It prints how much of each flier shows and
leaves a picture of the board in `flier-candidates/board-preview.png`. The dark part of that
picture is where the rack and the tv stand in front of the board.

Three of the seven have a single pin and wave in the air from the door; the script picks which.
They are kept over all the others and clear of one another, because sheets that move against
each other went through each other, or looked wrong when kept from it. The other four are
pinned top and foot, wherever along the edge the pin happened to go, and do not move. In the
picture every pin is a dot in its own colour (they are all bright neon, picked at random),
ringed on the three that wave.

**Look at the picture, every time.** The user's taste, as given on 2026-11-19: it should look
like a board people have been pinning things to for months, not a display. It is a good
arrangement if:

- it does not look laid out: nothing in line with its neighbours, no rows or columns, no even
  gaps, sheets at different angles and overlapping at their corners and edges;
- it does not shy away from the dark part: a flier or two partly behind the rack or the tv is
  right, as long as no flier is mostly lost there;
- every flier still shows about two thirds of itself or more. A corner of one over a band name
  on another is fine: it is how much shows that counts, not which words;
- the three that wave (ringed pins) do not touch each other, and no pin is under another flier;
- no flier touches the board's frame (the script keeps them clear of it, turned on their pins
  included; say so if one ever does).

If it is not, have it arranged again, as many times as it takes:

```
npm run fliers -- --arrange
```

`--seed <number>` gives back an arrangement seen before (each run prints its seed).

Once the arrangement is settled, make the room's loading drawing again, since the fliers are in
it:

```
npm run still
```

The personal page shows a line drawing of the room while the scene is built, with a box for each
thing in it, and this remakes it (`src/lib/assets/still/outline.json`: the room in a wide window
and in a tall one). It takes about a minute
and draws the room twice in a headless Chrome, capped at 3 GB and one at a time by the script
itself: run it once, yourself, never from parallel agents, and not while another render is
going. It uses the dev server at `localhost:5173` if one is running and starts its own if not.
If it fails, say so and carry on: the old drawing is near enough to serve, and the page draws
the room again as it really is once the scene is there.

Then:

```
npm run check
npm run build
```

If either fails, stop, say what failed, and do not commit.

## 6. Publish

The user's pick in the terminal is their approval to publish. This is a standing exception,
agreed on 2026-11-19, to their rule that they make every commit themselves, and it covers this
and nothing wider:

- Stage only `src/lib/assets/fliers/` and `src/lib/assets/still/` (the loading drawing remade
  in step 5). If anything else in the working tree is changed, leave it unstaged and untouched,
  and mention it.
- Commit only if on `master` and the check and build passed. On any other branch, stop and ask.
- Commit message: `Fliers: ` and the week's date, with the usual attribution line.
- `git push origin master`. The push deploys the site. On 2026-11-19 the push failed from here
  for want of GitHub credentials in this shell: if it does again, leave the commit in place and
  ask the user to push it.

Changes to this skill or `sources.md` are not covered: leave them for the user to commit.

If the user says not to publish this time, stop after step 5.

## 7. Record what was learned

Update `sources.md`: for each source, the address that actually had its shows, whether it needed
the logged-in browser, and anything that failed. Add new venues worth checking. Keep it to what
the next run needs.
