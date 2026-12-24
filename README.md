# ngeng ngeng

A trip planner for five friends: one night in Glasgow, then two in Edinburgh, 24–27 December 2026.

*Ngeng ngeng* is the sound a car or motorbike makes.

## Install it
It's a real app (a PWA). Open https://sambeltempoyak.github.io/ngengngeng/ on your phone:
- **Android / Chrome**: tap **Install** in the top bar.
- **iPhone / Safari**: tap Share, then **Add to Home Screen**.

Once installed it opens full screen and keeps working with no signal: the pages, your tickets file and the booked-stay photos are saved on the phone (`sw.js`). Shared things (kitty, votes, games) sync again when you're back online.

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
- **Kitty**: Splitwise-style expenses, balances and the fewest payments that settle everything.
- **Archive**: the earlier city, travel and stay votes and the first draft plans.

### Walks
Search where you're going and it finds a way on foot that passes the best views and historic buildings without wandering too far. A walk has two lives:

**1. Making it (online, takes a little while, done once).**
- Search a start and an end on the live OpenStreetMap, or tap the map.
- Pick how far you may wander: straight there, a little detour (up to 25% longer), scenic (50%) or the long way round (twice as long). Pick what pulls the route: views, historic buildings, parks and water.
- A loading bar and a short running list say what is happening. It downloads the streets and sights, chooses the route, fetches the buildings along it, and collects each sight's story and photo.

**2. Using it (saved on the phone, instant, works with no signal).**
- Every walk is kept under **Saved walks** with everything inside it: the route, the sights, their stories and photos, and a small map of its own surroundings.
- That map is drawn on the phone from the saved streets, parks, water and buildings, in the app's own colours. Nothing is downloaded while you look at it, so panning and zooming stay light.
- Tap any numbered sight for its story: the opening of its Wikipedia article, plus facts from the map (when it was built, who designed it, whether it is listed). **Follow me** shows where you are, **Save GPX** exports the route.

No Google and no API key. Everything comes from OpenStreetMap:
- place search: [Photon](https://photon.komoot.io) (Nominatim as a fallback);
- streets, viewpoints, historic and heritage places, parks, water and buildings: the [Overpass API](https://wiki.openstreetmap.org/wiki/Overpass_API);
- the planner's live map: [Leaflet](https://leafletjs.com) (in `vendor/`) with OpenStreetMap tiles. These tiles are only viewed, never stored: the tile servers' rules forbid bulk downloads. The saved map is built from the map *data* instead, which the ODbL licence lets us keep with credit.

The route is worked out on the phone (`walks.js`). The method follows [orofarne/scenic-routing-mcp](https://github.com/orofarne/scenic-routing-mcp), which needs its own server; this is the same idea in the browser:
1. every street gets a cost: its length, times how pleasant that kind of street is, with a discount where a "heat" map of sights, parks and water is warm, so the shortest-path search drifts through lovely places;
2. the strongest sights that fit in the detour budget are chosen and put in the best order (an exact search over up to 12 candidates), and the route is made to pass them.

Built to be light on a phone: the planning runs in a background worker, saved walks live in the phone's own database (IndexedDB, typically 0.2 to 1 MB each), and a map tile takes a few milliseconds to draw. Location tracking pauses when the app is not on screen. Walks are planned up to 6 km as the crow flies. The public map servers are shared and free, so please don't hammer them.

### Games
Werewolf, Impostor, Kepo, Not strangers, Who's most likely, Truth or dare, Heads up.

## Tickets are encrypted
`tickets.enc.json` holds the ticket numbers, booking references, ticket PDFs and the stay addresses and booking codes. They are encrypted with AES-GCM, using a key derived (PBKDF2, 250k rounds) from a group passcode. The repo is public, but without the passcode the file is just noise. The passcode is never stored in the repo. Each phone keeps it locally after you type it once.

## Where shared data lives
- **Claude artifact**: uses the artifact's own shared database.
- **GitHub Pages** (https://sambeltempoyak.github.io/ngengngeng/): uses a small Google Apps Script web app backed by a Google Sheet (`backend/Code.gs`). It's connected.
  - Writes and reads need the same group passcode, stored on the script as `TRIP_KEY`.
  - The web-app URL is in `SHEET_URL` in `index.html`. The app checks for changes every 7 seconds.

## Images
- Place photos in `places/` are the main Google Maps photo of each place.
- Stay photos in `booked/`, `stays/` and `photos/` are from the Airbnb listings.
- Street maps in `maps/` (used in the Archive) and everything in Walks: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.
- App icons in `icons/` are drawn from the little car in the header.

## Look
Light theme only, with warm brown gradients, palm green and burgundy. Fonts are Gabarito and Figtree. Switching tabs folds a card into a car, train or plane.
