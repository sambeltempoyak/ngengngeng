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
  - Each person claims a train seat so nobody doubles up.
  - Tickets are encrypted (see below).
- **Accommodation**: Airbnbs ranked mostly on price (60%), then on walking distance from where we arrive (20%) and to the main sights (20%). Places under 4.5★ or with fewer than 20 reviews go to the bottom. Tap ♥ on the ones you'd book.
- **Itinerary**:
  - Cards with a photo, a short reason to go and a "More" panel with pros and cons, tagged for architecture, shopping (Fathin) and photo spots (Ocha).
  - Food is halal or vegetarian only.
  - The day-by-day timeline builds itself: places with the most ♥ go in first, fitted around our tickets, Christmas closures, opening hours and daylight, then put in the shortest walking order.
- **Kitty**: Splitwise-style expenses, balances and the fewest payments that settle everything.
- **Games**: Werewolf, Impostor, Kepo, Not strangers, Who's most likely, Truth or dare, Heads up.
- **Archive**: the earlier city, travel and stay votes and the first draft plans.

## Tickets are encrypted
`tickets.enc.json` holds the ticket numbers, booking references and ticket PDFs. They are encrypted with AES-GCM, using a key derived (PBKDF2, 250k rounds) from a group passcode. The repo is public, but without the passcode the file is just noise. The passcode is never stored in the repo. Each phone keeps it locally after you type it once.

## Where shared data lives
- **Claude artifact**: uses the artifact's own shared database.
- **GitHub Pages**: uses a small Google Apps Script web app backed by a Google Sheet (`backend/Code.gs`).
  - Writes and reads need the same group passcode, stored on the script as `TRIP_KEY`.
  - Put the web-app URL in `SHEET_URL` in `index.html`.
  - Without it, votes stay in each person's own browser.

## Images
- Place photos in `places/` are the main Google Maps photo of each place.
- Stay photos in `stays/` and `photos/` are the Airbnb listing cover photos.
- Street maps in `maps/` (used in the Archive): © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors.

## Look
Light theme only, with warm brown gradients, palm green and burgundy. Fonts are Gabarito and Figtree. Switching tabs folds a card into a car, train or plane.
