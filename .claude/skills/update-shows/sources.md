# Where the shows are found

Last checked 2026-12-07.

## Without the browser

- **The Auricular**, `theauricular.com/news`: the weekly "RVA Shows You Must See This Week"
  column, out on Wednesdays. One flyer image per show, with date, venue and genre notes. The
  best public source. Take the image address and drop the `-819x1024` style suffix for the full
  size. Check each image: now and then it is a band photo, not a flyer.
- **RVA Pro Wrestling**, `rvaprowrestling.com`: the home page has the next show and its poster.
- **The venues' own calendars**, good for the two months ahead (found 2026-11-24):
  - `thecamel.org/shows`: every show to months out. The listing image is a 2:1 crop of the
    flyer; the show's own page usually has the whole poster as a second image (about 1500 px
    tall) under `cdn.prod.website-files.com/663e2e821c14ce79a518aff8/`. Some are band photos.
  - `thecanalclub.com/events`: every show, with a 900 px square image at `static.tixr.com`.
    It is the real flyer, often with blurred bars at the sides to crop off.
  - `thebroadberry.com`: covers the Broadberry, Richmond Music Hall and The National, but its
    images are wide banners with the flyer small in the middle: too small to use. Take the
    show from here and the flyer from `richmondmusichall` or `thebroadberry` on Instagram.
  - `gallery5arts.org/calendar`: shows and genres in words, no images. Flyers are on
    `gallery5arts` and the promoter's Instagram.
  - No use: thenationalva.com (refuses fetches), embermusichall.com (certificate error).
- The Auricular's column comes out on Wednesday: on a Tuesday run it is all but past.
- Nothing useful: Songkick's Richmond metal listing (no flyers, loose genre filter), RVA
  Magazine's roundups (no per-show flyers), dmvprowrestling.com, the venues' own sites
  (fuzzycactusrva.com/calendar is stale since 2024, banditosburritolounge.com/event-calendar
  reads as empty, Cobra Cabana and J&R's have no working site). Web search finds none of these
  venues' shows.

- Found 2026-12-07:
  - `rva.lol`: one static page listing Richmond shows months ahead, with venue, price and
    ticket links, no images. `theauricular.com/events` embeds the same listing. The best way
    to find what is on; follow its ticket links for the flyers.
  - Banditos and The Camel sell through `app.opendate.io/e/...`: the whole poster is in the
    page body at `app.opendate.io/image_page_details/<hash>/download.jpg`, to 1500 px tall.
  - Cobra Cabana sells through Eventbrite: the original is at
    `cdn.evbuc.com/images/<id>/<id>/1/original.<stamp>`, from the og:image address.
  - Fallout sells through `sickening.events/e/...`: the og:image is the full poster; drop
    `q_auto,f_auto/` from the Cloudinary address for full size.
  - `gallery5arts.org/calendar` now has an image per event, often the flyer; add
    `?format=2500w`. It can be an upscaled, soft copy: compare with Instagram.
  - `rvaprowrestling.com` answers curl's default user agent but returns 520 to a browser one.
    Strip the `-768x987` suffix from the poster for the original.
  - `sundaysoundtracks.com` is a stale blog with no flyers. Use `j_rs_music_world`.
  - Canal Club's 900 px squares are a 4:5 flyer between blurred bars: crop 10% off each side.

## Instagram accounts

- Sunday Soundtracks / J&R's Music World: `j_rs_music_world`. The shows are at Révéler
  Experiences. There is also sundaysoundtracks.com, not yet looked at.
- RVA Pro Wrestling: `rvaprowrestling` (not needed while their site has the poster).
- Banditos: `banditoslounge.rva`. A flyer per show, plenty of metal and hardcore.
- Odin's Underground: `odinsunderground` (also called Odin's House of Sound). Posts are
  irregular; nothing upcoming on 2026-11-19.
- Cobra Cabana: `thecobracabanarva`. The show list is the pinned first post.
- Fuzzy Cactus: `fuzzycactusrva`. Mostly DJ nights and drag; the odd metal show.
- The Broadberry: `thebroadberry`. The monthly list is a pinned post, and covers Richmond Music
  Hall, The Camel and The National too, so those need no separate visit for the list.
- Fallout: `falloutrva`. Posts a weekly events list (pinned) and flyers; some metal.

## Other sources, found 2026-11-19

- Canal Club: `thecanalclub` on Instagram. The best metal source so far: a "Coming Up" list
  every week or two, and a flyer per show.
- The Camel: `thecamelrva`. Pinned monthly list, a "This Week" list, and flyers.
- Richmond Music Hall: `richmondmusichall`. Flyers months ahead, little of it metal.
- The Apoth: `theapothrva`. Few posts; nothing upcoming on 2026-11-19.
- The National: `thenationalrva` is an empty account, not theirs. Not yet found; its shows are on
  The Broadberry's monthly list.
- Freakscene: the site `freakscene.diy`, not its Instagram. Needs the user's logged-in browser.
  Richmond's events are at `freakscene.diy/events/calendar/47/`. One event listed on
  2026-11-19 (Dec 4 at the Material Room). Its picture could not be saved: it is not an
  ordinary large image on the event's page. Work out how next time.

## Promoters

Found by reading the accounts tagged on venues' flyers. Check these every run: a promoter's
grid has the heavy bills at every venue it books, pinned and weeks ahead.

- Rival Booking: `rivalbooking_rva` on Instagram (`rivalbooking` does not exist). Hardcore,
  metal and screamo bills at Banditos, Gallery 5 and The Camel; upcoming shows are pinned.
  The best single source for heavy shows, found 2026-11-24.
- Face First Booking: `face_first_booking`. With Rival on the Gallery 5 "Birthday Beatdown";
  not yet looked at. Forthright Booking's logo is on Canal Club tour flyers; handle not found.
- Punks For Presents: `punksforpresentsrva`. Holiday cover-band benefit nights each December
  across several venues; its first post is one poster listing all of them (the user picked it
  on 2026-11-24). The image has black bars at the sides to crop off.
- Shopping Cart Hero Booking: `shoppingcartherobooking`. Co-presents with Rival; not yet
  looked at.
- LAVA Presents: `lavarva`. Tagged on a Banditos flyer; not yet looked at.
- Strange World Booking: `strangeworldbooking`. Hardcore at The Camel (found 2026-12-07);
  not yet looked at.
- Essential Live Music Group (ELM): logo on Cobra Cabana and Fallout flyers; handle not
  found. Acute Noise Gig: a noise-punk series at The Camel; handle not found.

## More Instagram accounts, found 2026-11-24

- Gallery 5: `gallery5arts`. A flyer per show; pinned monthly calendar.
- Ember Music Hall: `embermusichall`. First post is an "Event Schedule" list; little heavy.
- Canal Club's tour flyers have no posts of their own: they are later slides of the "Coming
  Up" carousel (`?img_index=6` and so on).
- Wonderland: `wonderlandrva` is stale since 2025.
- The Broadberry's pinned list was still November's on Nov 24: the next month's list comes
  late. The Camel's and Fallout's weekly lists are current but cover only the week.

## Not found

- **RVA Punk Shows**: no account under `rvapunkshows`, and search for "rva punk shows" and
  "rvapunk" finds nothing that fits. Ask the user for the handle.
- **The Material Room** and **The Green House**: no Instagram account found. The Material Room's
  shows turn up on Freakscene. Ask the user for the handles.
- `rvamustseeshows` exists but is stale. `rvashowscentral` and `showadayrva` were seen in search
  and not yet looked at.

## Getting things out of Instagram

- Find accounts with the search box at the top of `instagram.com/explore/`. Calling Instagram's
  own search address from script is refused.
- A profile's grid is best read from a screenshot: the image descriptions say only "poster and
  text". List the post codes from the grid's links to match them to what is seen.
- Script that returns an image's address is blocked, and the public `/embed/` page is a login
  wall. To save a flyer: open the post, have the page send itself to the first large image
  (`location.href = img.currentSrc`, returning nothing), set the image to fill the window from
  the top left corner and report its size on the page, move the pointer off it, then take a
  `zoom` screenshot of exactly that region with `save_to_disk` at full scale. That gives about
  1000 to 1250 px on the long side. A scaled-down zoom saves the scaled-down picture.
- On a post's page, pick the large image nearest the top of the page: the first large image in
  the page is sometimes one of the "more posts" below. Look at every capture before using it.
- Moving the image so that only part of it fills the window, to capture a show list without its
  border, did not come out at the size worked out (2026-11-19). Capture the whole image and crop
  the saved file instead.
- A grid shows about thirty posts in one screenshot if the page is zoomed out after loading:
  press End twice (real key presses; scripted scrolling loads nothing), then set
  `document.body.style.zoom=0.4` and scroll to the top of the grid. Set the zoom first and no
  more posts load. `agent-brief.md` has the whole recipe.
- The screenshot's coordinates are not the page's: on 2026-11-24 the window was 1992 px wide
  to the page and 1564 to the screenshot. Have the script report the image's size multiplied
  by 1564/innerWidth and use that as the zoom region.
- **Do not fan Instagram out.** On 2026-12-07 three agents opened Instagram at once and
  every one met "We locked your account to protect you from a possible hack"; the user had
  to recover the account. One tab, one account at a time, from the main session, then
  worked without trouble (seven profiles, about ten posts). SKILL.md and agent-brief.md
  still describe the three-agent fan-out: ask the user before using it again.
- A batch stops when the tab hops from instagram.com to the image host. So: one batch to
  open the post and send it to the image, a second to fit the image and zoom. Regions are
  627x784 for a 4:5 image and 784x784 for a square (window 1992 wide); check the size the
  script reports and retake if it differs. Never pass `scale` with `save_to_disk`.
- On a carousel, open `?img_index=1` and pick the leftmost large image that is on screen:
  sorting by top alone picked a later slide (2026-12-07).
- 2026-12-07: `richmondmusichall`'s pinned post was the Broadberry group's current
  two-month list (posted late November); `thecamelrva`'s monthly list was pinned and
  current; `thecobracabanarva`'s pinned list dated from October and had mostly passed;
  `thecanalclub` had a "Just Announced" list. Not visited that day: `gallery5arts`,
  `falloutrva`, `odinsunderground`, `fuzzycactusrva`, `theapothrva`, `embermusichall`,
  `thebroadberry`, the promoters other than Rival, and the handle searches.
- Freakscene had no Richmond events on 2026-12-07. Its event flyer is an ordinary `<img>`
  (about 1170 px) linked to `/attachments/<name>.<id>/`; enlarge it in place and zoom.
- Fanning out: on 2026-11-24 one agent of three got through and did well (thirteen flyers in
  ten minutes); the other two were refused by the auto mode check. See SKILL.md.
