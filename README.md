# ngeng ngeng

A trip planner for five friends: one night in Glasgow, then two in Edinburgh, 24–27 December 2026.

*Ngeng ngeng* is the sound a car or motorbike makes.

## Install it
It's a real app (a PWA). Open https://sambeltempoyak.github.io/ngengngeng/ on your phone:
- **Android / Chrome**: tap **Install** in the top bar.
- **iPhone / Safari**: tap Share, then **Add to Home Screen**.

Once installed it opens full screen and keeps working with no signal: the pages, your tickets file and the booked-stay photos are saved on the phone (`sw.js`). Shared things (kitty, votes, games) sync again when you're back online.

**Updates arrive by themselves.** Nobody has to close, reopen or reinstall the app. Whenever it opens, comes back on screen, or has been open for five minutes, it checks the site for a new release, saves the whole of it, and reloads into it at a quiet moment: never while someone is typing, playing, planning or following a walk, or while something is still being sent to the shared sheet. On the Transport tab it waits until the app is next opened, in case a ticket is being shown. Releases are recognised by the content of the files, so there is no version number to bump (`selfUpdate` in `index.html`, `sw.js`). The **Who's this?** panel (tap your name at the top) shows the version's name, such as "Klepon 42", and whether it is the newest. The name comes from the content too, so two phones with the same name have the same app.

## What it does
The app has three parts: **Trips**, **Walks** and **Games**.

### Trips
Everything about the Scotland trip lives here, under its own row of tabs.
- **Overview** shows a short summary of each section:
  - the next ride, which moves on by itself as the trip goes;
  - the top stay for each city, or a Google Maps link once it's booked;
  - the plan so far;
  - tonight's game.
- **Transport**: tap your name to see all your tickets.
  - The Lumo train up (24 Dec), the Megabus from Glasgow to Edinburgh (25 Dec) and the LNER train home (27 Dec).
  - Each person claims a train seat so nobody doubles up. Fathin has her own train tickets.
  - Tickets are encrypted (see below).
- **Accommodation**: both stays are booked (Skyline Suite in Glasgow, The Rose Residence in Edinburgh), with photos, check-in times, walking times and amenities. The address, Google Maps link, booking code and the "add me to the booking" link are in the encrypted file. The earlier comparison is still there, folded away: Airbnbs ranked mostly on price (60%), then on walking distance from where we arrive (20%) and to the main sights (20%). Places under 4.5★ or with fewer than 20 reviews go to the bottom. Tap ♥ on the ones you'd book.
- **Itinerary**:
  - Cards with a photo, a short reason to go and a "More" panel with pros and cons, tagged for architecture, shopping and photo spots.
  - Food is halal or vegetarian only.
  - The day-by-day timeline builds itself: places with the most ♥ go in first, fitted around our tickets, Christmas closures, opening hours and daylight, then put in the shortest walking order.
- **Kitty**: Splitwise-style expenses, balances and the fewest payments that settle everything. Someone can also settle another person's balance, either just settled (the payer's name and the amount show only to the people in it) or to be paid back later. This is politeness, not security: the shared sheet holds the full record.
- **Archive**: the earlier city, travel and stay votes and the first draft plans.

### Walks
Search where you're going and it plans four ways there on foot, from the shortest to a long wander, each mixing views, history, architecture, landmarks and shopping. You pick the one you like. A walk has two lives:

Walks opens on a list of your **saved walks**, gathered into a folder per city (each one folds away), with one big **＋ Make a new walk** button. An open walk always shows **‹ Walks** and **＋ New** at the top.

**1. Making it (online, takes a little while, done once).**
- Search a start and an end on the live OpenStreetMap, or tap the map.
- One button, **Find four routes**, reads the area once and plans four walks on it: the **shortest**, a **small detour** (up to 1.25 times the shortest, in distance and so in time), a **mid detour** (up to 1.5 times) and a **long route** (up to twice). There is nothing to set: every walk mixes all five interests, views, history, architecture, landmarks and shopping.
- The four are drawn together on the live map, each in its own colour, with distance, time and number of sights side by side. Tap one (its button or its line) to see its sights and how they split between the five interests. When a bigger allowance finds nothing more to see, that walk is greyed out instead of offered twice.
- **Save** keeps the one you picked. Only then does the app fetch the buildings along it, then (as a separate, optional request) the main roads, parks and water further out, and each sight's story and photo. A loading bar and a short running list say what is happening throughout.

**2. Using it (saved on the phone, instant, works with no signal).**
- Every walk is saved with everything inside it: the route, the sights, their stories and photos, a detailed map of its own area and a simpler one (main roads, parks, water) around that.
- That map is drawn on the phone in the app's own colours. Nothing is downloaded while you look at it, so panning and zooming stay light and no part of the screen waits to load.
- The walk's card comes in three sizes. **Small**: a strip at the bottom, so the map and your position stay in view. **Half**: the list of sights. **Full**: a sight's whole story. Tap the strip or drag it to change size.
- Tap a number on the map for a small card about that sight (photo, a line of its story, arrows to the next one); **Read the story** opens the big one: the opening of its Wikipedia article, plus facts from the map (when it was built, who designed it, whether it is listed).
- **Start walking** (or ◎) keeps you in the middle of the map, and the strip says how far is left and which sight comes next. Drag the map and it stops following; ◎ brings it back. **GPX** exports the route.

**3. Sharing it with the group.**
- Everyone makes their own walks. A walk names itself from the places at each end ("Start Square to Castle Square"; our own stay shows as "our Airbnb" once the passcode has unlocked it) and files itself into a folder: from the note you typed ("after the pub"), from a pub start in the evening, or from the day and time ("Thursday night walk"). Folders sit inside the walk's **city**, which comes from the place search (or, for a dropped pin or your own position, from one lookup when the walk is saved). Walks saved before cities existed are placed once, in the background. These are plain rules in `walks.js`, not an AI service. The ⋯ menu renames, moves to another folder or city, adds a note, shares or deletes.
- **Share with the group** puts the route and its sights (a few thousand characters, no map, photos or stories) in the shared sheet. Friends see it in the same folder with the maker's name; tapping it makes their phone fetch its own map and stories for exactly that route, after which it works offline for them too.
- In the planner, a row of one-tap buttons per city fills the start or the end with **the trip's own places**: our stay (once the passcode has unlocked it) and the stations and stops of our own journeys. Nobody types them in: `tripPlaces` in `walks.js` reads them from the Trips data (each leg's first and last stop, and the stays), so a new trip brings its own, and the city we are in now comes first. A place the Trips data already has on its little maps is used as it is; any other station is looked up once when the planner opens; our own address is looked up only when its button is tapped, and remembered on that phone only. It is never in this repository. The same places are marked on the planner's map.
- A walk that arrives from the group is checked and trimmed before it is used, and only its maker can stop sharing it.
- This needs the `walks` and `walkdata` collections in `backend/Code.gs`. If the deployed script is older, sharing says so and everything else keeps working.

No Google and no API key. Everything comes from OpenStreetMap:
- place search: [Photon](https://photon.komoot.io) (Nominatim as a fallback);
- streets, viewpoints, historic and heritage places, architects' buildings, theatres and town halls, bridges, markets, department stores and a short list of browsable shops (books, antiques, art, craft, gifts, records, sweets, tea, toys), parks, water and buildings: the [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API);
- the planner's live map: [Leaflet](https://leafletjs.com) (in `vendor/`) with OpenStreetMap tiles. These tiles are only viewed, never stored: the tile servers' rules forbid bulk downloads. The saved map is built from the map *data* instead, which the ODbL licence lets us keep with credit.

The route is worked out on the phone (`walks.js`). The method follows [orofarne/scenic-routing-mcp](https://github.com/orofarne/scenic-routing-mcp), which needs its own server; this is the same idea in the browser:
1. every street gets a cost: its length, times how pleasant that kind of street is, with a discount where a "heat" map of sights, parks and water is warm, so the shortest-path search drifts through lovely places;
2. the strongest sights that fit in the detour budget are chosen and put in the best order (an exact search over up to 12 candidates, the best two of each interest first so a walk stays mixed), and the route is made to pass them. This runs four times on the same street data, once per budget.

Built to be light on a phone: the planning runs in a background worker, saved walks live in the phone's own database (IndexedDB, typically 0.2 to 1 MB each), and a map tile takes a few milliseconds to draw. Location tracking pauses when the app is not on screen. Walks are planned up to 6 km as the crow flies. The public map servers are shared and free, so please don't hammer them.

### Games
The Games screen has two halves.

- **IRL games**, out loud and together in one room: Impostor, Who's most likely, Heads up, Truth or dare, Kepo, Not strangers and Werewolf. About 5,600 cards in 93 themes, from Food and Films to London life, Nusantara and Scotland.
- **Phone games**, for when you have to be quiet (a late train, a sleeping flat): Liar's dice, In between, Fib or fact and Doodle chain. Every bid, clue, guess and vote happens on your own phone. Nothing is said out loud and nothing makes a sound. Two to six players (three or more for Fib or fact and Doodle chain).

**How a round starts**
- One person picks a game, taps who's playing, chooses themes (or "Mix of everything", or "Surprise me") and starts it. That phone is the starter.
- Everyone else taps **Join a game** and types the table code from the starter's screen (or scans its QR code). They are in at once, with the same cards in the same order, even with no signal. Signed-in phones also get the table by themselves a few seconds later: from then on **Join a game** opens it in one tap, and a phone on another tab gets a small invitation at the top.
- A friend who isn't signed in can use the code too. The app then asks which player they are.
- Two ways to play, chosen on the start screen: everyone on their own phone, or one phone passed round (for secret cards it says who gets it next). A friend without the app can be added by name and plays on the passed phone.
- If two people start at the same moment, the second one is asked whether to join the first table. If neither saw the other, every phone settles on the same one.

**The table code**
- The app makes it; nobody has to invent a number. It is the seed of the whole round: the game, the players, the themes, the options and a random number, plus a check so a mistyped digit is refused. Eight digits for "Mix of everything", nine to eleven when you pick one or two themes.
- In the IRL games every phone works out the same roles, turn order and shuffled cards from that code alone, and turns its own cards. Nothing waits for the shared sheet and nobody gets moved by another phone. The sheet only carries votes, choices and scores, and lets a phone offer "The others are on card 9" or "The next round is on".
- "Next round" uses the next seed, so everyone taps it on their own phone and gets the same new round without a new code. Each theme is one fixed line of cards; a round takes a stretch of it and shuffles that stretch with the seed, so nothing repeats until the theme runs out. The first round of a new table starts at cards the starter's phone hasn't shown yet.

**The games**
- **Impostor**: hold to see your word, clues in a set order with a timer, point and vote, one last guess for the impostor, scores for the night. The impostor can get a close word, only the theme, or nothing.
- **Who's most likely**: the card says who reads it. Tap who got the most fingers and the end shows who collected the most.
- **Heads up**: phone on your forehead. Nod for "got it", look up for "pass" (buttons work too). Or act the word out. 17 themes with about 3,650 words: 280 animals, 294 things at home, and "Songs to hum" with 444 songs, about half Indonesian and half international, with the singer above the title. A word comes up at most twice in a day (a day ends at six in the morning), whichever phone it was on: each phone writes the words of its turns in its own row of the shared sheet (`games/w-…`), which also records what was guessed. When a theme is used up, the other themes help out. Songs and words from the past week come after the ones the group hasn't had, so a new night doesn't open with last night's.
- **Truth or dare**: choose before you see the card. One swap each, and chickening out is counted. Five themes are about each other (First impressions, Favourite things, How well do you know, If they were, The two of you): every card names a friend, and everybody comes up once each time round.
- **Kepo**: everyone answers the same questions in secret, then the answers come up without names and you guess who wrote what.
- **Not strangers**: three levels of questions and a last card for everyone.
- **Werewolf**: one phone in the middle runs the night out loud, so nobody has to sit out as narrator. Seven settings, with optional seer, healer and hunter.

**The phone games**
- **Liar's dice**: everyone has secret dice. Take turns saying how many of one face there are on the whole table, always higher than the last bid, or call the last bidder a liar. Whoever is wrong loses a die. Last one with dice wins. Ones can be wild.
- **In between**: a line with two ends ("Cold" to "Hot") and a secret spot on it that only the clue giver sees. They type one clue, everyone else slides a marker to where they think the spot is. The closer you land, the more you and the clue giver score.
- **Fib or fact**: an odd question nobody knows. Everyone types a wrong answer that sounds right, then picks the one they believe from the fibs and the truth. Two points for the truth, one for every friend who falls for your fib.
- **Doodle chain**: draw your word, pass it on. The next person types what they think it is, the one after draws that, and so on. At the end every chain is shown from first word to last, and each player gives one heart to a favourite drawing.

**How a phone game travels**
- Every phone has to be signed in, because the moves go through the shared sheet. A move takes about three seconds to reach the others. Android phones give one short buzz when it's your turn; iPhones can't do that from a web app, so keep an eye on the screen. Nothing ever makes a sound.
- Each player writes only their own row in the sheet (`games/p-<name>`), and only ever adds to it. Every phone reads all the rows and works out the same table from them, so two people tapping at once can't undo each other, and a slow or repeated answer from the sheet can't take a move back.
- A phone keeps its own moves itself too. If the sheet lost one, the phone notices within a few seconds and sends it again; a reload in the middle of a game, or of a drawing, picks up where it was.
- The starter can carry on without someone who has gone quiet (skip a clue giver, start the vote, show the answer, pass the drawings on).
- Secrets (dice, the spot on the line) are worked out from the table code like the cards are, so they are hidden by the screen, not by cryptography. It's a game among friends.
- Rows of a finished table are cleared from the sheet a few minutes later.

**Scores** are for tonight: the Games screen adds up the last 18 hours, and results older than a day and a half are cleared from the shared sheet as new ones come in.

**Adding or changing cards**: everything is in `decks.js`, with the rules at the top of the file. Add new themes at the end of a game's list, keep it kind, and never put anything private about a real person in there: the repo is public. Then run `node --test`, which checks every theme, the table code, how phones agree, and plays the four phone games through from random moves. `games.js` holds the screens; `games.css` the styles; the QR code is drawn by [lean-qr](https://github.com/davidje13/lean-qr) (MIT) in `vendor/qr/`.

## Tickets are encrypted
`tickets.enc.json` holds the ticket numbers, booking references, ticket PDFs and the stay addresses and booking codes. They are encrypted with AES-GCM, using a key derived (PBKDF2, 250k rounds) from a group passcode. The repo is public, but without the passcode the file is just noise. The passcode is never stored in the repo. Each phone keeps it locally after you type it once.

## Where shared data lives
- **Claude artifact**: uses the artifact's own shared database.
- **GitHub Pages** (https://sambeltempoyak.github.io/ngengngeng/): uses a small Google Apps Script web app backed by a Google Sheet (`backend/Code.gs`). It's connected.
  - Writes and reads need the same group passcode, stored on the script as `TRIP_KEY`.
  - The web-app URL is in `SHEET_URL` in `index.html`. The app checks for changes every 7 seconds, and every 3 while a game is on screen.

## Images
- Place photos in `places/` are the main Google Maps photo of each place.
- Stay photos in `booked/`, `stays/` and `photos/` are from the Airbnb listings.
- Street maps in `maps/` (used in the Archive) and everything in Walks: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- App icons in `icons/` are drawn from the little car in the header.

## Look
Light theme only, with warm brown gradients, palm green and burgundy. Fonts are Gabarito and Figtree. Switching tabs folds a card into a car, train or plane.
