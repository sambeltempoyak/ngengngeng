# ngeng ngeng

A trip planner for five friends: one night in Glasgow, then two in Edinburgh, 24–27 December 2026.

*Ngeng ngeng* is the sound a car or motorbike makes.

## What it does
- **Home** shows a short summary of each section:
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
- **Games**: Werewolf, Impostor, Kepo, Not strangers, Who's most likely, Truth or dare, Heads up.
  - **Table code**: tap who's playing and deal. The app makes an 8-digit code that holds the players, the game options and a random seed. Every phone works out the same roles, turn order and question order from that number alone, so it works with no signal. Phones that are online pick the code up by themselves; anyone else types it in. A wrong digit is caught by a check built into the code.
  - Werewolf and Impostor give each person their own secret card. Not strangers, Who's most likely and Truth or dare show the same numbered card on every phone and say whose turn it is.
- **Archive**: the earlier city, travel and stay votes and the first draft plans.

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
- Street maps in `maps/` (used in the Archive): © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## Look
Light theme only, with warm brown gradients, palm green and burgundy. Fonts are Gabarito and Figtree. Switching tabs folds a card into a car, train or plane.
