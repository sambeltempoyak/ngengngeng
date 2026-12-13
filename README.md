# ngeng ngeng

A trip planner for a group of friends: Edinburgh or Glasgow, 24–27 December 2026.

*Ngeng ngeng* is the sound a car or motorbike makes.

## What it does
- **Sign in** by tapping or typing your name. There's no password; we trust each other.
- **Vote**: one tab for every choice.
  1. The city.
  2. How we travel, priced door to door from Brent, including airport or station transfers.
  3. Where we stay: Airbnbs in both cities, with a map, walking times and ♥ votes.
  4. Other polls.
- **Plan**: a day-by-day itinerary for each city. Tap ♥ on what you like, or add your own ideas.
- **Home**: the city face-off, what's still undecided, and the group chat.
- **Games**: Werewolf, Impostor, Kepo (guess the friend), Not strangers, Who's most likely, Truth or dare, Heads up.
- **Kitty**: Splitwise-style expenses. Record who paid and who it was for (split equally or by exact amounts), record payments back, and see balances and the fewest payments that settle everything.

## Where shared data lives
The live, shared version runs as a Claude artifact, which gives it a shared database.
Opened anywhere else, such as GitHub Pages or a local file, the app works, but data stays in that one browser (localStorage).

## Look
Light theme only. Warm brown gradients from the gravel and camel tones of a group photo lead, with palm green for support and burgundy as the accent.
Fonts are Gabarito and Figtree.
When you switch tabs, a card folds into a car, train or plane and drives off to open the next tab. This is turned off if you've asked your device for reduced motion.

## Images
- Street maps: © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, stitched at zoom 14 into `maps/edi.jpg` and `maps/gla.jpg`.
- Stay photos in `photos/` are the cover photos of the Airbnb listings, linked from each card.
