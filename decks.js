/* ngeng ngeng · what the games are made of
   Every theme, word pair, question, dare and story lives here. games.js deals them.

   Adding to it
   - One card per line. Word pairs are written "One|Other"; the two should be close enough to argue about.
   - {a} and {b} become the names of other people at the table, so a card can be about someone who is really there.
   - In Heads up a word can carry a small line above it: "Title|Singer". The songs use it for the singer, and other themes where a word alone could mean two things.
   - The phone games (near the end of this file) have their own shapes: In between is "One end|Other end", Fib or fact is
     "Question|True answer" and has to be true, Doodle chain is a list of things to draw. Liar's dice has no cards.
   - A new theme needs id, e (emoji), n (name), d (a few words about what's inside), and its cards. Add it to the END of its
     game's list: a table code remembers themes by their place in the list.
   - Changing anything here changes the deck's version, and phones on different versions are told to reload instead of
     quietly showing different cards.
   - Keep it kind: nothing about drinking, bodies, touching or anyone's private business. This file is public, so
     nothing private about a real person goes in here, and no inside jokes that give somebody away.
   - node --test checks lengths, repeats and that every theme has enough cards. */
(root => {
const L = s => s.trim().split("\n").map(x => x.trim()).filter(Boolean);
const W = s => s.split(",").map(x => x.trim()).filter(Boolean);

/* ================= IMPOSTOR: pairs of words ================= */
const imp = [
{ id: "food", g: "Classics", e: "🍜", n: "Food", d: "Ramen, pizza, curry", c: L(`
Ramen|Pho
Pizza|Focaccia
Burger|Kebab
Sushi|Kimbap
Fried rice|Risotto
Pancakes|Waffles
Fish and chips|Fried chicken
Lasagne|Spaghetti
Dumplings|Ravioli
Tacos|Burrito
Omelette|Scrambled eggs
French fries|Crisps
Curry|Stew
Salad|Gado-gado
Toast|Croissant
Steak|Satay
Butter|Cheese
Ketchup|Chilli sauce
Tofu|Tempeh
Soup|Porridge
Hummus|Guacamole
Shawarma|Falafel
Mango|Papaya
Strawberry|Raspberry
Garlic|Onion
Instant noodles|Microwave meal
Roast potatoes|Mashed potatoes
Sandwich|Wrap
Prawn|Squid
Durian|Jackfruit
Peanut butter|Nutella`) },
{ id: "drink", g: "Classics", e: "🧋", n: "Drinks", d: "Coffee, boba, juice", c: L(`
Espresso|Cappuccino
Bubble tea|Thai tea
Hot chocolate|Mocha
Matcha latte|Chai latte
Cola|Irn-Bru
Orange juice|Lemonade
Smoothie|Milkshake
Sparkling water|Lemon soda
English tea|Green tea
Coconut water|Sugar cane juice
Energy drink|Sports drink
Fresh milk|Oat milk
Yakult|Kombucha
Ginger tea|Lemon and honey
Iced coffee|Iced tea
Avocado shake|Mango lassi
Mocktail|Fruit punch
Cendol|Es campur
Kopi tubruk|Americano
Teh tarik|Teh botol
Tap water|Bottled water
Slushie|Ice lolly
Babyccino|Warm milk
Airport coffee|Train coffee
Pret coffee|Starbucks coffee
Protein shake|Cough syrup`) },
{ id: "sweet", g: "Classics", e: "🍩", n: "Sweets and snacks", d: "Biscuits, kerupuk, cake", c: L(`
Doughnut|Bagel
Ice cream|Frozen yoghurt
Brownie|Chocolate cake
Popcorn|Kerupuk
Marshmallow|Candyfloss
Macaron|Oreo
Cheesecake|Tiramisu
Churros|Cakwe
Shortbread|Digestive biscuit
Gummy bears|Jelly
KitKat|Twix
Pocky|Pretzel sticks
Martabak manis|Crêpe
Klepon|Mochi
Kastengel|Nastar
Roasted chestnuts|Peanuts
Crème brûlée|Custard
Scone|Muffin
Honey|Maple syrup
Chewing gum|Mints
Cinnamon roll|Pain au chocolat
Toblerone|Ferrero Rocher
Onde-onde|Doughnut holes
Cireng|Cilok
Birthday cake|Wedding cake
Granola bar|Chocolate bar
Pisang goreng|Banana bread`) },
{ id: "world", g: "Classics", e: "🌍", n: "Countries and cities", d: "Japan, Paris, Bandung", c: L(`
Japan|South Korea
Paris|Rome
Singapore|Hong Kong
Bali|Hawaii
Dubai|Las Vegas
Iceland|Greenland
Amsterdam|Venice
New York|London
Egypt|Mexico
Australia|New Zealand
Switzerland|Austria
Turkey|Greece
India|Sri Lanka
Brazil|Argentina
Bandung|Bogor
Jakarta|Bangkok
Yogyakarta|Kyoto
Oxford|Cambridge
Antarctica|North Pole
Morocco|Jordan
Sahara Desert|The Moon
Maldives|Raja Ampat
Sweden|Norway
Spain|Portugal
Hollywood|Broadway
Scotland|Ireland
Mount Everest|Mount Fuji
Amazon River|River Nile`) },
{ id: "build", g: "Classics", e: "🏛️", n: "Landmarks and buildings", d: "Eiffel Tower, attics, lifts", c: L(`
Eiffel Tower|Tokyo Tower
Big Ben|Monas
Borobudur|Angkor Wat
Colosseum|Wembley Stadium
Taj Mahal|Hagia Sophia
Castle|Palace
Lighthouse|Windmill
Bridge|Tunnel
Museum|Art gallery
Library|Bookshop
Airport|Train station
Hospital|Hotel
Shopping mall|Supermarket
Temple|Cathedral
Escalator|Lift
Balcony|Rooftop
Basement|Attic
Swimming pool|Fountain
Statue of Liberty|Christ the Redeemer
London Eye|Funfair wheel
The Shard|Burj Khalifa
Stonehenge|Easter Island statues
Great Wall of China|Berlin Wall
Pyramid|Volcano
Greenhouse|Aquarium
Prison|Boarding school
Tent|Igloo
Stilt house|Treehouse
Pendopo|Gazebo`) },
{ id: "animal", g: "Classics", e: "🦊", n: "Animals", d: "Cats, capybaras, wings", c: L(`
Cat|Fox
Dog|Wolf
Penguin|Puffin
Horse|Donkey
Tiger|Lion
Rabbit|Hamster
Crocodile|Komodo dragon
Dolphin|Shark
Butterfly|Moth
Bee|Mosquito
Owl|Bat
Elephant|Rhino
Orangutan|Gorilla
Frog|Lizard
Snake|Eel
Sheep|Goat
Highland cow|Buffalo
Swan|Goose
Pigeon|Seagull
Octopus|Jellyfish
Panda|Koala
Squirrel|Rat
Duck|Chicken
Capybara|Otter
Cockroach|Spider
Peacock|Parrot
Snail|Turtle
Giraffe|Ostrich
Hedgehog|Cactus
Dinosaur|Dragon`) },
{ id: "job", g: "Classics", e: "👩‍🚀", n: "Jobs", d: "Dentist, barista, spy", c: L(`
Doctor|Vet
Teacher|Babysitter
Chef|Barista
Pilot|Bus driver
Dentist|Hairdresser
Police officer|Security guard
Firefighter|Lifeguard
Actor|Politician
Singer|Newsreader
Astronaut|Deep-sea diver
Architect|Builder
Lawyer|Salesperson
Journalist|Detective
Tour guide|Taxi driver
YouTuber|TV presenter
Tailor|Fashion designer
Farmer|Gardener
Librarian|Museum guard
Flight attendant|Waiter
Accountant|Maths teacher
Photographer|Painter
Florist|Baker
Magician|Dukun
Football referee|Judge
Delivery rider|Postal worker
Personal trainer|Physiotherapist
Nurse|Pharmacist
Wedding planner|Film director
Lecturer|Stand-up comedian`) },
{ id: "house", g: "Classics", e: "🛋️", n: "Around the house", d: "Fridge, duvet, kettle", c: L(`
Fridge|Air conditioner
Sofa|Bed
Kettle|Rice cooker
Toothbrush|Hairbrush
Pillow|Teddy bear
Broom|Vacuum cleaner
Mirror|Window
Umbrella|Walking stick
Candle|Torch
Towel|Blanket
Washing machine|Dishwasher
Fork|Chopsticks
Scissors|Knife
Alarm clock|Doorbell
Bathtub|Bucket and gayung
Carpet|Curtain
Radiator|Hairdryer
TV remote|Game controller
Notebook|Calendar
Keys|Wallet
Toilet paper|Bidet spray
Suitcase|Wardrobe
Houseplant|Christmas tree
Microwave|Oven
Soap|Shampoo
Extension lead|Phone charger
Stairs|Ladder
Bin|Laundry basket
Wok|Satellite dish
Fan|Helicopter`) },
{ id: "wear", g: "Classics", e: "🧣", n: "Clothes and looks", d: "Scarves, sandals, wigs", c: L(`
Scarf|Tie
Sandals|Slippers
Jeans|Leggings
Sunglasses|Swimming goggles
Watch|Bracelet
Raincoat|Puffer jacket
Backpack|Handbag
Suit|School uniform
Socks|Gloves
Hoodie|Jumper
Perfume|Deodorant
Lipstick|Lip balm
Crown|Bike helmet
Kebaya|Wedding dress
Batik shirt|Hawaiian shirt
Sarong|Beach towel
Pyjamas|Tracksuit
Necklace|Medal
Belt|Seat belt
Tote bag|Carrier bag
Tattoo|Henna
Beard|Wig
High heels|Football boots
Beanie|Baseball cap
Earrings|Headphones
Glasses|Contact lenses`) },
{ id: "sport", g: "Classics", e: "🏸", n: "Sport and games", d: "Badminton, chess, Uno", c: L(`
Badminton|Tennis
Football|Rugby
Basketball|Volleyball
Swimming|Surfing
Yoga|Ballet
Chess|Monopoly
Golf|Bowling
Running|Hiking
Boxing|Sumo
Skiing|Ice skating
Cycling|Motorbike racing
Table tennis|Air hockey
Uno|Jenga
Skateboard|Rollerblades
Archery|Darts
Hide and seek|Tag
Gobak sodor|Relay race
Congklak|Ludo
Rubik's cube|Jigsaw puzzle
Mobile Legends|Candy Crush
Skydiving|Bungee jumping
Climbing wall|Monkey bars
Fishing|Birdwatching
World Cup|Olympics
Gym|PE lesson
Skipping rope|Hula hoop
Kite flying|Drone flying
Escape room|Treasure hunt
Tug of war|Arm wrestling`) },
{ id: "move", g: "Classics", e: "🚲", n: "Getting around", d: "Ojek, ferry, flat tyres", c: L(`
Tube|Tram
Ojek|Taxi
Bicycle|Scooter
Aeroplane|Helicopter
Cruise ship|Ferry
Submarine|Spaceship
Angkot|School bus
Becak|Horse carriage
Motorbike|Jet ski
Passport|Driving licence
Boarding pass|Concert ticket
Traffic light|Zebra crossing
Airport security|Theme park queue
Window seat|Front row at the cinema
Traffic jam|Supermarket queue
Google Maps|Paper map
Petrol station|Phone charging point
Cable car|Glass lift
Hitchhiking|Carpooling
Road trip|School trip
Lime bike|Shopping trolley
TransJakarta|Jubilee line
Flat tyre|Dead phone battery
Airport lounge|Waiting room
Pedestrian|Cyclist
Rowing boat|Kayak
Speed bump|Pothole`) },
{ id: "film", g: "Pop", e: "🎬", n: "Films and series", d: "Titanic, Squid Game, AADC", c: L(`
Titanic|Life of Pi
Harry Potter|The Lord of the Rings
Spider-Man|Batman
Frozen|Moana
Barbie|Toy Story
Squid Game|The Hunger Games
Shrek|Beauty and the Beast
Jurassic Park|King Kong
Finding Nemo|The Little Mermaid
The Lion King|The Jungle Book
Friends|How I Met Your Mother
Home Alone|The Grinch
Stranger Things|E.T.
Avatar|The Smurfs
Star Wars|Interstellar
Money Heist|Ocean's Eleven
Bridgerton|The Crown
Ada Apa dengan Cinta?|The Notebook
The Raid|John Wick
Laskar Pelangi|Dead Poets Society
Pengabdi Setan|The Conjuring
Parasite|Crazy Rich Asians
La La Land|Mamma Mia!
Twilight|Dracula
Mission: Impossible|James Bond
MasterChef|Bake Off
Paddington|Winnie-the-Pooh
Doraemon|SpongeBob
Naruto|One Piece
Crash Landing on You|Descendants of the Sun`) },
{ id: "music", g: "Pop", e: "🎧", n: "Music", d: "K-pop, dangdut, karaoke", c: L(`
K-pop|Boy band
Dangdut|Reggaeton
Guitar|Ukulele
Piano|Accordion
Drums|Kendang
Violin|Harp
Bagpipes|Trumpet
Angklung|Xylophone
Karaoke|Choir
Concert|Festival
BTS|BLACKPINK
Taylor Swift|Adele
Coldplay|Oasis
The Beatles|Queen
Bruno Mars|Justin Bieber
Lullaby|National anthem
Headphones|Speaker
Vinyl record|Cassette
Opera|Musical
Rap|Poetry
Christmas carol|Birthday song
DJ|Radio presenter
Raisa|Isyana
Sheila on 7|Dewa 19
Didi Kempot|Ed Sheeran
Gamelan|Orchestra
Lip-syncing|Singing in the shower
Ringtone|Alarm sound
Campfire song|Football chant
Whistle|Flute`) },
{ id: "phone", g: "Pop", e: "📱", n: "Phone and internet", d: "Selfies, memes, Wi-Fi", c: L(`
WhatsApp|Email
Instagram|TikTok
Selfie|Passport photo
Voice note|Podcast
Wi-Fi|Electricity
Password|House key
Emoji|Sticker
Screenshot|Photograph
Google|ChatGPT
Netflix|YouTube
Shopee|Vinted
Aeroplane mode|Do not disturb
Power bank|Packed lunch
Spam email|Door-to-door seller
Video call|Mirror
Online meeting|Family video call
Meme|Proverb
Influencer|Market trader
Comment section|Talk show
Google Docs|Shared fridge
QR code|Barcode
Smartwatch|Personal trainer
Cracked screen|Broken window
Loading bar|Slow walker
Autocorrect|Nosy aunt
Dating app|Job site
Cookie pop-up|Street fundraiser
AirPods|Contact lenses
Cloud storage|Attic
Unread messages|Dirty dishes`) },
{ id: "hero", g: "Pop", e: "🦸", n: "Characters and legends", d: "Gatotkaca, Cinderella", c: L(`
Superman|Gatotkaca
Cinderella|Bawang Putih
Sherlock Holmes|Detective Conan
Vampire|Zombie
Mermaid|Fairy
Robin Hood|Si Pitung
Dumbledore|Gandalf
Mickey Mouse|Pikachu
Iron Man|Robot
Hello Kitty|Garfield
Malin Kundang|Pinocchio
Timun Mas|Rapunzel
Genie|Santa Claus
Tooth fairy|Pickpocket
King Arthur|Gajah Mada
Cleopatra|Queen Elizabeth
Albert Einstein|B. J. Habibie
Shakespeare|Pramoedya
Kartini|Florence Nightingale
David Beckham|Cristiano Ronaldo
Mr Bean|Charlie Chaplin
Doraemon|Swiss army knife
Nobita|Ron Weasley
Ninja|Spy
Pirate|Viking
Knight|Samurai
Time traveller|Tourist
Fairy godmother|Rich aunt
The Joker|Party clown
Invisible man|Shy party guest`) },
{ id: "moment", g: "Pop", e: "🎢", n: "Life moments", d: "First dates, queues, naps", c: L(`
First date|Flatmate interview
Wedding|Concert
Surprise party|Fire drill
Monday morning|Sunday evening
Bad haircut|Bad tattoo
Asleep on the bus|Asleep in a lecture
Moving house|Packing for a flight
Getting lost|Losing your phone
Waiting for exam results|Waiting for food
Meeting the parents|Passport control
Talent show|Job interview
Sneezing|Hiccups
Awkward silence|Minute of silence
Crying at a film|Cutting onions
Dancing at a wedding|Morning exercise
Airport goodbye|Last day of school
Stubbing your toe|Stepping on Lego
Power cut|Candlelit dinner
Running for the bus|Running from a dog
Small talk|Speed dating
First day at work|First day at school
Babysitting|Dog-sitting
Splitting the bill|Maths exam
Rainy picnic|Camping
Parking ticket|Library fine
Sunburn|Blushing
Group hug|Rush-hour Tube
Waving at the wrong person|Texting the wrong chat
Nap|Meditation`) },
{ id: "london", g: "Our world", e: "☂️", n: "London life", d: "Tube, Pret, Winter Wonderland", c: L(`
Winter Wonderland|Pasar malam
Pret|Greggs
Elizabeth line|Northern line
Primark|Uniqlo
Meal deal|Nasi bungkus
Camden Market|Brick Lane
Hyde Park|Hampstead Heath
Tower Bridge|Millennium Bridge
British Museum|Natural History Museum
Night bus|Last Tube
Oyster card|Student ID
Flat viewing|First date
Landlord|Strict parent
Black cab|Uber
Buckingham Palace|Downing Street
Oxford Street|Westfield
Borough Market|Chinatown
Primrose Hill|Sky Garden
Harrods|IKEA
West End musical|Cinema trip
Heathrow|Luton Airport
Rush hour|Football crowd
Fox in the garden|Neighbour's cat
Thames|Ciliwung
Grey sky|Office ceiling
Council tax|Phone bill
Chicken shop|Kebab shop
Notting Hill|Covent Garden
Platform 9¾|Abbey Road
Boxing Day sale|Black Friday
Thames boat|Tour bus
King's Guard|Living statue`) },
{ id: "nusa", g: "Our world", e: "🇮🇩", n: "Nusantara", d: "Warung, mudik, sinetron", c: L(`
Rendang|Gulai
Bakso|Mie ayam
Indomie goreng|Indomie kuah
Nasi goreng|Nasi uduk
Mudik|Road trip
Warteg|Rumah makan Padang
Indomaret|Alfamart
Gojek|Grab
Sinetron|Korean drama
Pocong|Kuntilanak
Batik|Tenun
Borobudur|Prambanan
Sambal matah|Sambal terasi
Tempe goreng|Bakwan
Arisan|Book club
Kondangan|Graduation day
THR|Scholarship money
Takjil hunt|Christmas market
Ronda malam|Night shift
RT meeting|Group chat
Opor ayam|Soto ayam
Kerokan|Massage
Minyak kayu putih|Tiger Balm
Tolak Angin|Paracetamol
Becak|Bajaj
Ondel-ondel|Mascot costume
Kos-kosan|Student halls
Es teh manis|Es jeruk
Wayang kulit|Cinema
Upacara Senin|Senam pagi
Kerja bakti|Group project
Abang bakso|Ice cream van`) },
{ id: "scot", g: "Our world", e: "🦄", n: "Scotland", d: "Haggis, kilts, ghosts, rain", c: L(`
Haggis|Meatball
Kilt|Sarong
Bagpipes|Vuvuzela
Loch Ness Monster|Nyi Roro Kidul
Edinburgh Castle|Hogwarts
Arthur's Seat|Tangkuban Perahu
Highland cow|Unicorn
Ghost tour|Jurit malam
Glasgow|Edinburgh
Irn-Bru|Fanta
Ceilidh|Poco-poco
Royal Mile|Malioboro
Hogmanay|Malam takbiran
Robert Burns|Chairil Anwar
Isle of Skye|Mount Bromo
Deep-fried Mars bar|Pisang goreng
Horizontal rain|Car wash
Cobbled street|Muddy field
Greyfriars Bobby|Hachiko
Royal Botanic Garden|Kebun Raya Bogor
Glasgow Subway|Jakarta MRT
Thistle|Cactus
Sleeper train|Hostel dorm
Loch Lomond|Danau Toba
Caber toss|Panjat pinang
Porridge|Bubur ayam
Castle dungeon|Escape room`) },
{ id: "winter", g: "Our world", e: "❄️", n: "Christmas and winter", d: "Snow, crackers, cold toes", c: L(`
Snowman|Scarecrow
Santa Claus|Your grandpa
Christmas market|Food court
Christmas lights|Stars
Wrapping paper|Newspaper
Snowball fight|Water fight
Mulled apple juice|Wedang jahe
Reindeer|Camel
Advent calendar|Box of chocolates
Secret Santa|Blind date
Christmas jumper|Football shirt
New Year's Eve|Birthday party
Fireworks|Lightning
Ice rink|Wet bathroom floor
Hot water bottle|Cat on your lap
Christmas cracker|Fortune cookie
Elf|Garden gnome
Sleigh|Horse carriage
Christmas turkey|Ayam ingkung
Fireplace|Campfire
Frozen pond|Mirror
Carol singers|Street buskers
Brussels sprouts|Petai
Long johns|Leggings
Snow day|Flood day
Gingerbread house|Dolls' house
Regifted present|Kondangan souvenir`) },
{ id: "campus", g: "Our world", e: "🎓", n: "Campus life", d: "Deadlines, free pizza", c: L(`
Thesis|Novel
Supervisor|Therapist
Lecture|Podcast
Library at midnight|Airport at midnight
Group project|Football team
Exam|Driving test
Deadline|Last train
Viva|Court trial
Scholarship|Lottery win
Student card|Library card
PowerPoint|TikTok video
Highlighter|Lipstick
Freshers' week|Summer camp
Graduation gown|Wizard robe
Reading list|Netflix watchlist
Footnotes|Terms and conditions
Email to a professor|Text to a crush
Seminar|Family dinner
Plagiarism|Cover song
All-nighter|Jet lag
Office hours|Doctor's appointment
Dissertation|Marathon
Zotero library|Spotify playlist
Conference|Wedding
Peer review|TripAdvisor review
Microwave queue|Passport queue
Whiteboard|Fridge door
Free pizza|Free Wi-Fi
Word count|Step count`) }
];

/* ================= WHO'S MOST LIKELY TO … ================= */
const likely = [
{ id: "london", e: "☂️", n: "London life", d: "Buses, Bank, Winter Wonderland", c: L(`
pick the bus over the Tube, even when it takes twice as long
go to Winter Wonderland more than three times in one December
run down the escalator for a train that comes every two minutes
tut at someone standing on the left
get off at Bank and never find the right exit
fall asleep on the night bus and wake up at the last stop
know about a Tube delay before the app does
pay £7 for a coffee and complain about it for a week
live on meal deals until payday
take visitors to Big Ben and enjoy it more than they do
have a strong opinion about Zone 2
walk forty minutes to save one bus fare
cry on the Northern line and hope nobody looks up
befriend a fox in the garden and give it a name
queue an hour for a viral sandwich
say "it's only a ten-minute walk" when it's really thirty
have a picnic in Hyde Park the second it hits 15 degrees
ride a Lime bike into a hedge
forget the umbrella and buy a new one every single time
take the Elizabeth line just to admire the stations
turn a five-minute errand on Oxford Street into three shopping bags
know exactly which carriage lines up with the exit
go into a museum just for the free toilet
stare at the board at King's Cross and still miss the train
get on the Tube going the wrong way and pretend it was on purpose
know the person at the corner shop by name
move to Zone 6 for a garden and never be seen again
meet a celebrity in Soho and ask them for directions
complain about London all day and defend it when someone else does
cross the whole city for one plate of food
have a favourite bench with a view and refuse to say where it is
apologise to a ticket barrier
take a boat to work and post about it
eat a full, smelly dinner on the Central line`) },
{ id: "trip", e: "🧳", n: "On this trip", d: "Trains, hills, one bathroom", c: L(`
miss the coach because of one last photo
pack five jackets and still be cold
climb Arthur's Seat in the wrong shoes
buy a kilt and actually wear it
get adopted by a Scottish grandmother
understand a Glaswegian taxi driver on the first try
spend the whole budget on souvenirs on day one
be the last one out of the flat every morning
claim the best bed before anyone has taken their shoes off
take forty minutes in the only bathroom
lose a glove before lunch
bring a ghost home from the ghost tour
try the vegetarian haggis and ask for seconds
walk the wrong way with total confidence
take 200 photos on one hill and post none of them
ask "are we there yet?" before the coach has left
make friends with a Highland cow
wake everyone at six to catch the sunrise
need a toilet the minute we leave the flat
pick up a Scottish accent by accident
put a traffic cone on a statue
be asleep before the coach leaves the station
leave a charger behind in the flat
plan the whole day on a spreadsheet
vote for a nap instead of a castle
get blown over by the wind and blame their shoes
cry when the trip is over
suggest moving to Edinburgh by day two
carry snacks for everyone without being asked
find the best food on the street by smell alone
haggle at the Christmas market
say "one last stop" four times in a row`) },
{ id: "food", e: "🍜", n: "Food and kitchen", d: "Sambal, buffets, burnt toast", c: L(`
order for themselves and then eat everyone else's
carry sambal in their bag, just in case
burn something while making toast
say "I'm not hungry" and finish half your fries
cook for twenty when there are five of us
eat Indomie at 2 am and call it a meal plan
photograph the food until it goes cold
put the empty milk carton back in the fridge
fight for the last piece of rendang
rate every meal out of ten, out loud
judge a restaurant by its toilets
try a family recipe and call home for help seven times
put chilli on something that should never have chilli on it
order the strangest thing on the menu and love it
open a café and close it whenever they feel like a nap
hide snacks and forget where
eat breakfast for dinner
know the best bakery within a mile
ask the waiter ten questions and then order the usual
cut a biscuit into five perfectly equal pieces
start a food fight and deny it
sneak a rice cooker into a hotel
beat {a} in a chilli-eating contest
survive a week on biscuits and tea
do the washing-up without being asked
leave one last bite so they don't have to wash the plate
correct how someone says "croissant"
make an all-you-can-eat place regret it
remember every meal from a trip but not one museum
fall asleep right after dinner, at the table`) },
{ id: "money", e: "💸", n: "Money and shopping", d: "Sales, tote bags, the Kitty", c: L(`
spend a month's budget in one weekend
split the bill down to the last penny
forget who owes whom within five minutes
buy something only because it was on sale
own seventeen tote bags and buy another
haggle in a shop with fixed prices
become a millionaire and still take the bus
lend money and be too shy to ask for it back
put "treat yourself" in a spreadsheet
win the lottery and lose the ticket
pay for subscriptions they've forgotten about
buy the expensive one because the box is pretty
know every discount code in London
pay for everyone and say "you get the next one"
leave their bank card in a shop
go in for milk and come out with a lamp
own the same jacket in four colours
start a business at 2 am and quit by breakfast
run a jastip empire out of one suitcase
check their bank balance with one eye closed
find the most thoughtful present for under £5
queue overnight for a pair of shoes
say "I'm saving money" with three bags in each hand
read every word of a contract before signing
get tricked by a very cute website
pick their friends by staff discount
retire first
still owe the Kitty when we're all fifty
return something after five years, with the receipt
talk {a} into buying something they don't need`) },
{ id: "campus", e: "🎓", n: "Study and work", d: "Deadlines, emails, forty tabs", c: L(`
start the essay the night before and get the best mark
become a professor with a very messy office
quote themselves in their own work
cry in the library, wipe their face, and carry on typing
send an email without the attachment, twice
reply to everyone by accident
say "quick question" and stay for an hour
have forty tabs open and need every single one
fall asleep in the front row
join a video meeting in pyjama bottoms
write a book that all our children have to read
correct the lecturer, politely
end up as everyone's boss
change their topic one more time
have the neatest notes and never read them again
print something at the last possible minute
get a standing ovation at a conference
eat the free pizza at an event they didn't attend
say "as per my last email" out loud
turn a hobby into a thesis
befriend the security guard and get in after hours
quit everything and open a guesthouse by the sea
win a grant and celebrate with a nap
be on the news as "an expert"
survive a whole day without checking email
make a colour-coded plan and ignore it by Tuesday
give a brilliant talk with no slides at all
get stuck on the first sentence for three days
read the whole group chat before the meeting
have a library fine older than their degree`) },
{ id: "love", e: "💘", n: "Love and feelings", d: "Crushes, overthinking, playlists", c: L(`
fall in love on a train and never ask for a name
plan the wedding after the first date
cry at a wedding before it even starts
write a love letter by hand and never send it
give the best advice and follow none of it
say "I'm fine" when they are clearly not fine
be the one everyone calls after a break-up
fall for someone because of their playlist
forgive too quickly
hold a grudge over a board game
get butterflies from a well-written email
get married first
give the best speech at one of our weddings
remember what you wore the day you met
send a voice note longer than a podcast
overthink a single full stop in a text
go quiet instead of admitting they're jealous
turn a crush into a poem
text "home safe?" every single time
fall asleep in the middle of a deep talk
have a type and deny it
make {a} cry with a birthday card
know something is wrong before you say a word
stay friends with absolutely everybody
run through an airport for someone
pick the window seat over their partner
love their plants more than most people
be the calm one when everything goes wrong
fall in love with a city instead of a person
still think about something they said in 2016`) },
{ id: "phone", e: "📱", n: "Phone and internet", d: "3% battery, seven stickers", c: L(`
have 3,000 unread emails and sleep perfectly well
send a message about someone to that same person
have the loudest ringtone in the quietest place
film the whole concert and never watch it
go viral by accident
drop their phone in a toilet
be on 3% battery with no charger, again
answer with seven stickers and no words
scroll a stranger's holiday photos back to 2014
leave the group chat by mistake
read your message, smile, and forget to reply for a week
take a selfie with a statue
win an argument with a screenshot
fall asleep in the middle of a video call
use the same password for everything
google their own name
run a secret account for their pet or their plants
watch one episode and finish the season
ask an AI to settle a fight with {a}
know every dance on TikTok
type "hahaha" with a completely straight face
post a story with a typo and leave it up all day
have a screen time report that should stay secret
look for their phone while holding it
watch a film over a stranger's shoulder
mute everyone and then ask why nobody talks
keep a photo of every receipt
record a voice note while walking in the wind
crack a new screen on day one
send good-morning flower pictures to the group`) },
{ id: "chaos", e: "🌪️", n: "Pure chaos", d: "Geese, glass doors, IKEA", c: L(`
get banned from an IKEA
join a marathon by accident
survive a zombie apocalypse with only a rice cooker
get stuck in a revolving door
start a rumour about themselves
be crowned ruler of a small island by mistake
lose an argument with a seagull
laugh at the worst possible moment
wake up in another city and just get on with it
get locked in a museum overnight and love it
talk their way out of a parking ticket
adopt seven cats in one afternoon
set off an airport alarm with a spoon
be raised by wolves for a week and come back with better manners
start dancing before the music does
walk into a glass door in front of a crowd
be a spy and tell everyone about it
join a club only for the free lunch
forget their own birthday
lose a staring contest to a cat
wear two different shoes all day and call it fashion
start a fashion trend without noticing
be chased by geese
trip over nothing and blame the pavement
narrate their own life out loud
steal the show at a stranger's wedding
win a game nobody else was playing
make friends with a burglar
bring a suitcase to a one-night sleepover
be the reason there's a new rule
press the button that says "do not press"`) },
{ id: "future", e: "🔮", n: "Future us", d: "Fame, farms, the reunion", c: L(`
be famous for something none of us expect
move to another country with a week's notice
write a memoir and put us all in it
have five children and remember all their birthdays
be the favourite aunt or uncle at every party
retire to a small island and never wear shoes again
look exactly the same in thirty years
run a whole ministry
buy a house first
have a street named after them
become a village head and be very good at it
open a bookshop with a cat in it
live to 100 out of pure stubbornness
go to space and complain about the food
still be studying in 2040
end up living next door to {a}
teach art with paint on every shirt they own
invent something useful by accident
be printed on a banknote
start a farm and name every chicken
turn into their parents first
have a secret second career
be the grandparent who cheats at every game
organise our reunion in ten years
arrive late to that reunion
start again in Lisbon under a new name
have a library at home with a ladder
teach their kids three languages and mix them all up
become somebody's favourite teacher
make a documentary about this trip`) },
{ id: "nusa", e: "🇮🇩", n: "Back home", d: "Otw, mudik, terserah", c: L(`
come back with a suitcase that is 80% sambal and Indomie
get emotional at the smell of fried shallots
say "otw" while still in the shower
start an arisan in London
bring Tolak Angin to a black-tie party
haggle in Tanah Abang and win
sing dangdut louder than the speakers
get asked "kapan nikah?" first at Lebaran
be the main character of a sinetron
be asleep at a wayang show before midnight
turn any meeting into makan-makan
eat nasi Padang with their hands in a fancy restaurant
give up after one day without rice
win panjat pinang on 17 August
mix three languages in one sentence
believe in ghosts only after 9 pm
use a warung as the landmark when giving directions
hold the karaoke microphone hostage
run for Ketua RT and win
blame everything on masuk angin
own a Khong Guan tin with no biscuits in it
get a whole plane to clap when it lands
go mudik with more boxes than clothes
teach their British neighbours to say "mantap"
answer "terserah" and then dislike every option
start a story with "dulu waktu aku kecil"
have a cousin in every city
take their shoes off at a house where nobody does
nod along in a language they don't speak
cry when the plane flies over Jakarta at night`) },
{ id: "winter", e: "❄️", n: "Christmas and winter", d: "Ice, gifts, New Year", c: L(`
open a present early and wrap it up again
fall on the ice and take three people down with them
wear the same Christmas jumper until February
cry at a supermarket Christmas advert
win a snowball fight by cheating
have tinsel in their hair all day without noticing
eat the whole advent calendar on the first of December
complain about the cold and then order ice cream
wear shorts in the snow
give a present back to the person who gave it
build the ugliest snowman and be the proudest
know every word of "All I Want for Christmas Is You"
refuse to leave the radiator
lose one glove every single week
be asleep before midnight on New Year's Eve
make ten resolutions and break nine by the third of January
get stuck at the top of a Christmas market ride
take gift wrapping far too seriously
wrap a present so badly it looks like a crime scene
wear three pairs of socks and still ask for more
be mistaken for one of Santa's helpers
stay under a blanket for an entire day
start a snowball fight with strangers
leave the Christmas tree up until Easter
turn hot chocolate into a full meal
run outside for the snow and be back in thirty seconds
buy their own present and say it's from Santa
burn the Christmas dinner and order pizza
give everyone matching pyjamas
make a wish at midnight and tell nobody`) },
{ id: "kind", e: "🌷", n: "The nice ones", d: "Soup, jackets, 3 am calls", c: L(`
bring you soup when you're ill
remember the small thing you said two months ago
stay on the phone until you get home
laugh at your worst joke
give you their jacket and say they're not cold
make a stranger's whole day better
be the first to notice you've changed your hair
defend you when you're not in the room
write a card that makes you cry
share their last piece of chocolate
help you move house without complaining
take the best photo of you
turn a bad day around with one message
be trusted with everyone's secrets
make everyone feel welcome at a party
drop everything if you called at 3 am
say sorry first
say the thing you needed to hear
be proud of you out loud
learn to cook your favourite dish
keep every birthday card they were ever given
wait for the slowest walker
be a brilliant parent, aunt or uncle
make {a} laugh at exactly the wrong moment
be the reason we all stay friends
carry a plaster, a tissue and a snack for everyone
forgive you before you've even said sorry
tell you the truth, gently
notice who hasn't spoken yet and ask them
still be sitting next to you in forty years`) },
{ id: "house", e: "🧦", n: "Living together", d: "Mugs, alarms, the heating", c: L(`
leave a mug in every room
snooze the alarm eight times
sing in the shower as if they've sold tickets
say "I'll wash it later" and never be seen again
reorganise the whole kitchen without telling anyone
sleep through a fire drill
talk in their sleep, in two languages
steal the duvet
turn the heating up in secret
turn the heating down in secret
have a chair that's only for clothes
label their food in the fridge
eat the food you labelled
be awake at 3 am for no reason
clean the whole house because they're angry
move a spider outside with their bare hands
leave the house because of a spider
lose the keys and find them in the fridge
walk around wrapped in a duvet like royalty
nap "for ten minutes" and wake up tomorrow
have the messiest desk and know where everything is
use every towel in the house
start a film and be asleep before the title
leave the lights on in every room
hum the same song until everyone hums it
be ready an hour early and complain about it
be "five minutes away" while still in bed
own a plant that is definitely dead
leave a cross note with a smiley face on it
know every neighbour's business`) },
{ id: "wild", e: "🏕️", n: "Who survives", d: "Storms, bears, haunted castles", c: L(`
read a real map and get us home
eat the emergency chocolate in the first ten minutes
panic first in a power cut
start a fire with two sticks
start a fire by accident
make friends with the bear
keep everyone calm in a storm
leave a trail of crumbs and then eat it
be voted leader on a desert island
be voted off the desert island first
build a shelter and insist on a nice view
go to get help and stop for coffee
survive a horror film
be the first one gone in a horror film
go and check what that noise was
hear a ghost and ask it to keep it down
talk us out of trouble with a park ranger
outrun a very angry goose
bring a hairdryer to a campsite
win a survival show by being nice to everyone
sleep soundly in a haunted castle
know which berries are safe
guess which berries are safe
lose the tent
sing to keep the wolves away
get us out of an escape room in ten minutes
get trapped in an escape room and start redecorating
remember the first-aid course
faint at a paper cut
jump into a loch for a dare`) }
];

/* ================= TRUTH OR DARE ================= */
const tod = [
{ id: "warm", g: "Everything else", e: "🙂", n: "Warm-up", d: "Easy ones to get going", truth: L(`
What's the last thing that made you laugh out loud?
What's your most used emoji, and what does it say about you?
What's a food you pretend to like?
What's the pettiest thing that annoys you?
What's the worst gift you've ever been given?
What song do you skip when other people are listening?
What's something everyone else can do that you still can't?
What's the laziest thing you've ever done?
Which of your habits would annoy you in someone else?
What did you lie about most recently, even a tiny bit?
What smell do you secretly love?
What were you most wrong about as a child?
Which day of your life would you happily repeat?
What's the oldest thing you own that you still wear?
What's a hill you will always die on, however silly?`), dare: L(`
Talk like a newsreader until your next turn
Give {a} a thirty-second speech about why they're wonderful
Say the alphabet backwards, as far as you can get
Cross the room as if it's a catwalk
Do your best evil laugh
Balance a cushion on your head until your next turn
Speak only in questions until your next turn
Tell a joke. If nobody laughs, tell another
Act out your morning in twenty seconds, without words
Draw {a} in thirty seconds with your wrong hand
Make up a rap about the room you're in
Do ten squats while naming ten countries
Swap seats with {a} and act like them until your next turn
Introduce yourself as if you were a very expensive perfume
Count to twenty in as many languages as you can mix`) },
{ id: "blush", g: "Everything else", e: "🙈", n: "Embarrassing", d: "Cringe, on purpose", truth: L(`
What's the most embarrassing thing on your phone right now?
What's the worst message you've sent to the wrong person?
When did you last trip in public, and who saw?
What did you do at school that still makes you cringe at night?
What's the most embarrassing thing your family has done in front of your friends?
Which word did you say wrong for years?
What's the worst haircut you've ever had?
When did you last wave back at someone who wasn't waving at you?
What's the most embarrassing song you play on repeat?
Which fashion choice would you like removed from history?
What did you last google that you wouldn't want read out?
How long have you pretended to know someone because you forgot their name?
When did you last laugh at a moment you really shouldn't have?
What's your most embarrassing moment on public transport?
What was your first email address or username?`), dare: L(`
Read out the last thing you searched for
Show the oldest selfie on your phone
Do an impression of yourself at fifteen
Read one harmless note from your phone in a dramatic voice
Sing the chorus of a song you're ashamed to love
Show us your screen time this week
Re-enact your most embarrassing fall in slow motion
Answer to a nickname {a} chooses until the game ends
Read your last five emojis as if they were a poem
Dance with no music for twenty seconds
Give a weather report about your own mood
Say something in the voice you use for babies and cats
Speak about yourself in the third person until your next turn
Do your passport photo face and hold it while we all look
Tell us your cringiest memory as a film trailer`) },
{ id: "us", g: "About each other", e: "🤝", n: "Us", d: "The group, and who here would…", truth: L(`
What was your very first impression of {a}?
Who here would you call first in an emergency?
Which of us would you swap lives with for a week?
Which habit of {a}'s have you quietly copied?
Who here would you trust with your unlocked phone for an hour?
What is {a} much better at than they think?
Which of us would last longest on a desert island?
What small thing did someone here do that you never thanked them for?
What do you think {a} is like when nobody's watching?
When has someone here really surprised you?
Who here gives the best advice, and who gives the worst?
Which of us would make the best flatmate, honestly?
What's your favourite memory with someone in this room?
If we were a band, what would each of us play?
What would {a}'s autobiography be called?`), dare: L(`
Do an impression of someone here until we guess who it is
Swap a scarf, hat or jacket with {a} until the game ends
Send a kind message to someone who isn't here
Give everyone here a one-word compliment
Take a group photo as a very strict film director
Make {a} a drink and serve it like a five-star waiter
Tell the story of how you met {a} as a fairy tale
Let {a} ask you any question. You have to answer
Plan {a}'s perfect day out loud, from waking up to bedtime
Write a three-line poem about {a} and read it out
Say something kind to {a} with a completely straight face
Guess what {a} is thinking. If you're right, they take your next dare
Look at {a} for thirty seconds without laughing
Teach us one thing in one minute
Give each of us a job on a pirate ship`) },
{ id: "love", g: "Everything else", e: "💘", n: "Love life", d: "Crushes and cheesy lines", truth: L(`
Who was your first celebrity crush?
What's the most romantic thing you've done that nobody noticed?
What's your biggest green flag in a person?
What small thing makes you lose interest straight away?
Have you ever liked someone and never told them?
What's the worst date you've been on or heard about?
What cheesy line would honestly work on you?
Love at first sight, or only on second thoughts?
What was your first crush like?
Which song reminds you of someone?
What's the longest you've waited for a reply, and what did you do meanwhile?
What would an honest dating profile of you say?
What's the sweetest thing anyone has said to you?
How do you act around someone you like?
What would you tell your younger self about love?`), dare: L(`
Propose to a piece of furniture, seriously
Say "I love you" in five languages
Make up a pantun for your crush, or for rice
Act out how you'd react if your crush walked in now
Describe {a}'s ideal partner in thirty seconds
Sing one line from the most dramatic love song you know
Flirt with a houseplant for twenty seconds
Give a wedding speech for {a} and a celebrity of your choice
Do your best film-star "don't go!" at the door
Write a dating profile for {a} in three sentences
Act out a first date where everything goes wrong, playing both people
Give us love advice as a wise old grandmother
Deliver a break-up speech to your alarm clock
Walk in like the slow-motion scene of a Korean drama
Say the most romantic thing you can about {a}'s shoes`) },
{ id: "phone", g: "Everything else", e: "📱", n: "Phone roulette", d: "What's in your pocket", truth: L(`
Who did you last text, and what about?
What's your screen time this week, honestly?
What's the oldest unread message on your phone?
Which app would you be lost without?
Who do you send the most screenshots to?
What's the strangest photo in your gallery?
Which kind of group chat do you always mute?
What did you last buy online, and why?
Which video last made you cry, or nearly?
What's the most useless app on your phone?
How many alarms do you set, and for what times?
Whose stories do you always watch first?
What have you saved that you'll never look at again?
What's your wallpaper, and why that one?`), dare: L(`
Show the last photo you took and explain yourself
Send a voice note to someone in your family, singing one line
Leave your phone face up on the table until your next turn
Scroll your gallery with your eyes closed, stop, and tell that photo's story
Take a selfie with everyone pulling the same face
Read your last message out loud like Shakespeare
Call someone who isn't here and tell them you miss them
Let {a} take three photos of you. Keep the worst one
Type "hello I am fine" with your nose
Turn your phone off until your next turn
Film a ten-second trailer of tonight, with a voice-over
Make a photo of {a} your wallpaper until tomorrow
Ask your phone's assistant for life advice and read out the answer
Let {a} choose your next profile picture for one hour`) },
{ id: "stage", g: "Everything else", e: "🎭", n: "Acting and voices", d: "Accents, sinetron, drama", truth: L(`
Which accent can you actually do well?
Which film character are you most like, honestly?
When did you last pretend to be busy?
What's your best excuse for leaving early?
What's the best acting you've ever done in real life?
Who should play you in the film of your life?
Which film scene do you know by heart?
When did you last fake a laugh?
Which role do you play in your family?
What's the most dramatic you've been about something tiny?
How would you spend a day as the opposite of yourself?
Which emotion is hardest for you to hide?
What's the biggest lie you've ever got away with, now that it's harmless?`), dare: L(`
Speak in a Scottish accent until your next turn
Order a coffee as if it's the last scene of a tragedy
Act out a famous film scene until we guess it
Be a museum guide and present the nearest object as priceless
Do football commentary on whatever {a} is doing right now
Tell us what you had for lunch as a horror story
Give the flight safety briefing for this room
Argue with {a} about the last biscuit, as two sinetron characters
Whisper everything until your next turn
Be a cat that has just been told "no"
Be a famous person until we guess who
Give a one-minute TED talk about socks
Be a very bad fortune teller and read {a}'s future
Cry on command, or give it your best try
Be a robot that is slowly running out of battery`) },
{ id: "kitchen", g: "Everything else", e: "🍳", n: "Food and kitchen", d: "Recipes, critics, tap water", truth: L(`
What's the worst thing you've ever cooked for someone?
Which food would you fight {a} for?
What's your strangest food combination that you truly love?
What's the most you've ever eaten in one sitting?
Which food do you hide from other people?
What's the longest something was on the floor before you ate it?
Which dish do you miss most when you're away from home?
Which popular food can't you stand?
What do you order when nobody's watching?
What would your last meal on earth be?
When did you last blame someone else for food you ate?
What do you eat after a bad day?
What's the most expensive thing you've ever eaten, and was it worth it?
Whose cooking in this group do you trust the most?`), dare: L(`
Describe your favourite dish until somebody gets hungry
Taste something {a} picks from the kitchen. Kind choices only
Tell us a recipe as a love story
Take everyone's imaginary dinner order and repeat it by heart
Make a snack plate for everyone from whatever's in the kitchen
Build the tallest tower you can from kitchen things in one minute
Taste something with your eyes closed and name it
Present a cooking show with an empty pan
Review the last thing you ate as a brutal food critic
Sell us a glass of tap water for £90
Name fifteen fruits in thirty seconds
Act out a kitchen disaster, in silence
Thank the cook of your last meal in an award speech
Invent a sandwich, name it after {a}, and defend it`) },
{ id: "city", g: "Everything else", e: "☂️", n: "London", d: "Mind the gap, estate agents", truth: L(`
What's the most London thing you've ever done?
Bus or Tube, and what does that say about you?
What's the most you've paid for something tiny in London?
When did you last cry on public transport?
Which part of London would you never move to, and why?
What's the rudest thing you've thought about a slow walker?
Which tourist spot do you secretly love?
What's the strangest thing you've seen on a night bus?
What do you miss most about London when you leave?
What was your first week in London really like?
Which London place do you recommend but have never been to?
What's your worst flat or flatmate story?
Winter Wonderland: magic or robbery?
What do you love about London but never admit?`), dare: L(`
Announce the next three Tube stops in your best driver voice
Act out squeezing onto the Central line at 8:30 am
Direct us from Big Ben to Camden, from memory, with full confidence
Say "mind the gap" until it sounds real
Be an estate agent showing us a tiny, terrible flat
Name ten Tube stations in fifteen seconds
Act out a whole conversation using only the word "sorry"
Complain about the weather for thirty seconds in your poshest accent
Be a King's Guard. We get twenty seconds to make you laugh
Haggle with {a} for a second-hand jacket at Camden Market
Act out two people who want the same seat, without words
Read the news: the Tube is running perfectly and nobody knows why
Queue behind {a} for one minute in the most British way possible
Say "it's not too bad" in five different moods`) },
{ id: "nusa", g: "Everything else", e: "🇮🇩", n: "Back home", d: "Dangdut, pantun, Ketua RT", truth: L(`
What's the most Indonesian thing you still do abroad?
What did you hide from your parents that they still don't know?
What's the naughtiest thing you did at school?
Which Indonesian song do you know every word of?
What do you say when an auntie asks "kapan nikah?"
What did you get told off for the most?
Which ghost scared you most as a kid?
What's the first thing you eat when you land back home?
Which Indonesian habit should everyone in the UK have?
What's your most dramatic mudik story?
Which word from home does nobody else here know?
What did you spend your uang jajan on?
Which sinetron or TV show did you secretly love?
What do you miss that you never expected to miss?`), dare: L(`
Sing the chorus of a dangdut song, with the moves
Do your best abang bakso call
Say "kuku kaki kakekku kaku-kaku" three times, fast
Speak only in your home dialect, or your best attempt, until your next turn
Act out a sinetron scene: the gasp, the stare, the zoom
Sell us kerupuk on a moving train
Lead an upacara and make us all stand properly
Show us the senam moves you still remember
Tell a ghost story in thirty seconds, with a torch under your chin
Recite a pantun, or make one up on the spot
Explain "masuk angin" to an English doctor
Be the wedding MC and welcome {a} as guest of honour
Haggle with {a} over the price of one mango
Give your campaign speech for Ketua RT`) },
{ id: "out", g: "Everything else", e: "🧭", n: "Out and about", d: "For walks, queues and trains", truth: L(`
What's your favourite moment of this trip so far?
What did you nearly forget to pack?
What do you wish we'd done today instead?
What's the most lost you've ever been?
What's the best view you've ever seen?
What did you overpack, honestly?
Where would you go tomorrow if money didn't matter?
What's your worst airport or station story?
Who here is the best travel buddy, and who needs the most looking after?
What do you always do on the first day in a new city?
What do you secretly think of our itinerary?
Which city could you really live in?
What do you buy on every trip and never use?
Which photo from this trip do you hope nobody posts?`), dare: L(`
Photograph {a} as if for a magazine cover
Say hello to the next stranger in your friendliest voice
Pose like the nearest statue until someone takes a photo
Walk your next fifty steps like royalty
Find something red, something round and something older than us, in one minute
Give a live weather report from exactly where you are
Be our tour guide for one minute. Every fact must be made up
Take a group selfie with something very Scottish in it
Lead us in a walking song for one minute
Bow to the next dog you see
Point at a building and tell us its tragic love story
Find three doors you'd like to live behind
Send a postcard as a voice note to someone at home
Describe the view to {a} while their eyes are closed`) },
{ id: "music", g: "Everything else", e: "🎤", n: "Music and dance", d: "Hum it, rap it, conduct it", truth: L(`
Which song should play when you walk into a room?
What was the first song you loved?
Which song makes you cry, or nearly?
Which artist are you embarrassed to love?
What's the best concert you've ever been to?
Which song do you always sing with the wrong words?
What do you sing in the shower?
What have you played on repeat lately?
Which song should never be played again?
Which song takes you straight back to school?
If {a} were a song, which one would they be?
Which instrument did you give up, and do you regret it?`), dare: L(`
Dance for thirty seconds to a song the group picks
Hum a song until someone guesses it
Drum on the table until {a} sings over it
Sing "Happy Birthday" as an opera
Teach us one step of a ceilidh or poco-poco
Rap the last message you sent
Lip-sync the most dramatic song you know, with full feelings
Sing everything you say until your next turn
Do the robot, then teach it to {a}
Beatbox for fifteen seconds
Sing {a} a lullaby
Conduct the rest of us as an orchestra for thirty seconds
Make up a national anthem for this flat
Invent a dance move and name it after {a}`) },
{ id: "year", g: "Everything else", e: "🎆", n: "This year", d: "Looking back, looking ahead", truth: L(`
What are you most proud of this year?
What was the hardest week of your year?
What did you buy this year that you regret?
What did you learn about yourself this year?
Who got you through this year?
What did you say you'd do this year and didn't?
What was your best day this year?
Which habit are you not taking into next year?
What surprised you most this year?
What would you tell yourself on the first of January?
Which photo sums up your year?
What are you looking forward to most next year?`), dare: L(`
Sum up your year in exactly five words
Raise a toast, with any drink, to this year in one sentence
Act out your year in twenty seconds, without words
Promise one small thing for next year, in front of witnesses
Give {a} an award for something they did this year, with a speech
Find the first photo you took this year and show us
Count down from ten as if it's midnight
Predict one good thing that will happen to {a} next year
Write down a wish for next year and hide it where you'll find it
Thank someone who helped you this year. Message them now
Review this year like a hotel, out of five stars
Sing the first line of the song of your year`) },
/* These five are each about one friend at the table: every card has {a} in it, and {a} moves round so everybody comes up equally. */
{ id: "first", g: "About each other", e: "👀", n: "First impressions", d: "Day one, and what changed since", truth: L(`
What was the first thing you noticed about {a}?
What did you get completely wrong about {a} at first?
When did you first think, "OK, {a} is my kind of person"?
Where did you meet {a}, and what do you remember about that day?
Did you think you and {a} would become friends? Be honest
Who did {a} remind you of when you first met?
What's the first thing {a} ever said to you, or close to it?
What surprised you most once you got to know {a}?
How long did it take before you could be silly around {a}?
What job would you have guessed for {a} on day one?
Which three words fitted {a} on day one, and which three fit now?
When did you first hear {a} laugh properly, and what was it about?
What's the first thing you remember eating with {a}?
If you met {a} for the first time tonight, what would you think?
What do strangers usually get wrong about {a}?
What did you first save {a}'s name as in your phone?
Who spoke first, you or {a}, and how did it go?
What do you think {a}'s first impression of you was?
Which side of {a} took you the longest to see?
What would you tell someone who's about to meet {a} for the first time?
When did {a} go from "someone I know" to "my friend"?
What's the first little adventure you ever had with {a}?
How loud did you think {a} was on day one, out of ten? And now?
Which first impression of {a} turned out to be exactly right?
What did you think {a} did for fun, before you really knew them?
What did {a} do early on that made you feel at ease?
What do you wish you'd asked {a} on the day you met?
What did other people tell you about {a} before you met them?`), dare: L(`
Act out the first time you met {a}, playing both people
Walk into the room the way {a} did when you first met
Introduce yourself to {a} as if you've never met
Introduce {a} to us as if they've just landed from another planet
Say hello to {a} in the most awkward way you can, then recover
Draw {a} as you remember them on day one. You have thirty seconds
Do the film voice-over of your thoughts when you first met {a}
Make small talk with {a} about the weather for thirty seconds, no stopping
Make {a} a conference badge: name, job title and one made-up fun fact
Leave the room, come back in, and give {a} a brand-new first impression
Interview {a} for the job of being your friend. Three questions
Guess {a}'s first impression of you. They say how close you were
Tell us how you met {a} in exactly ten words
Report the day you met {a} as breaking news, live from the scene
Say "nice to meet you" to {a} in five different moods
Make up a much better story of how you met {a}, and defend it
Show us {a}'s "meeting new people" face
Ask {a} one question you should have asked on the day you met
Welcome {a} like a hotel receptionist who has just recognised a star
Find your oldest photo with {a}. No photo? Take the first one now
Do a before and after of {a}: day one, then today
Look at {a} for ten seconds, close your eyes, and describe what they're wearing
Give your first meeting with {a} a star rating and a short review
Pitch the film of the day you met {a}: title, genre and one big line
Act out your first conversation with {a}, but you're both cats
Give {a} a secret-agent name based only on your first impression`) },
{ id: "fave", g: "About each other", e: "💛", n: "Favourite things", d: "What you like about each other", truth: L(`
What's your favourite thing about {a}?
Which of {a}'s habits secretly makes you smile?
What does {a} do better than anyone else you know?
When were you last really glad that {a} was there?
What's the kindest thing you've seen {a} do?
What would you miss first if {a} moved far away?
Which of {a}'s stories could you hear again and again?
What does {a} say that always makes you laugh?
What has {a} taught you without trying to?
Which quality of {a}'s would you borrow for a week?
What's your favourite thing to do with {a}?
What should {a} be much prouder of?
What do you admire about {a} but have never said out loud?
What happens to the mood when {a} walks into a room?
What does {a} make look easy?
When did {a} last make your day better?
What small thing does {a} do for people that hardly anyone notices?
What do you like about the way {a} treats strangers?
If {a} won an award tomorrow, what should it be for?
What's the best advice {a} has ever given you?
What's your favourite face that {a} makes?
Which food, song or place always makes you think of {a}?
Which of {a}'s little obsessions do you love hearing about?
What would you trust {a} with that you'd trust nobody else with?
What did {a} do this week that you really liked?
What do you hope {a} never changes?
Finish the sentence: nobody does it like {a} when it comes to…
What makes {a} good company on a bad day?`), dare: L(`
List five good things about {a} in ten seconds
Give {a} a compliment that has nothing to do with how they look
Advertise {a}'s best quality like a TV shopping channel
Write {a} a three-line thank-you note and read it out
Sing one line about why {a} is great, to any tune
Give {a} an award: name it, present it, and clap until they bow
Say something nice about {a} in every language you know
Pick up the nearest object and dedicate it to {a}, with a reason
Compliment {a} in the voice of an excited football commentator
Give {a} a five-star review, as if they were a restaurant
Give {a} a compliment. They choose: whispered, sung or announced
Get everyone to say one good thing about {a}. You go last, and no repeats
Make {a} laugh in thirty seconds, any way you like
Act out {a} being kind to someone
Send {a} a voice note with your favourite thing about them, to play tomorrow
Make a poster for the {a} fan club. You have one minute
Spell {a}'s name out loud and give every letter a good word
Act out your favourite thing {a} does, until they recognise it
Defend {a} in court. The charge: being far too nice
Invent a national holiday for {a} and tell us how we celebrate it
Give {a} the best seat in the room until your next turn
Do one small favour for {a} right now. They choose, within reason
Speak to {a} only in compliments until your next turn
Read out {a}'s horoscope for tomorrow. Everything in it goes right
Take the best photo of {a} you can. They decide if it stays
Tell your favourite {a} story in thirty seconds`) },
{ id: "know", g: "About each other", e: "🔎", n: "How well do you know…", d: "Guess, then they tell you", truth: L(`
What does {a} order in a coffee shop?
What do you think {a} is thinking about right now?
What can {a} never say no to?
What's the first thing {a} does when they wake up?
Which song does {a} know every single word of?
What makes {a} lose patience the fastest?
How can you tell when {a} is nervous?
What does {a} never leave home without?
What did {a} want to be when they were little?
What small, silly thing is {a} scared of?
What would {a} do with a completely free Tuesday?
Which app does {a} open the most?
How many alarms does {a} set in the morning?
What does {a} eat after a bad day?
Which film could {a} watch every week?
What is {a} like before breakfast?
What would {a} buy first with a surprise £100?
What does {a} always say they'll do, and never does?
Who does {a} tell first when something good happens?
What's {a}'s favourite season, and why?
Which chore does {a} hate the most?
Beach, city or mountains: what does {a} pick?
What do you think {a} is most proud of this year?
What could {a} talk about for half an hour with no notes?
What would {a} change about today?
What makes {a} feel looked after?
What was {a}'s favourite subject at school?
How many unread messages does {a} have right now?`), dare: L(`
Answer the next question anyone asks {a}, as {a}. They mark it out of ten
Order dinner as {a} would. They tell us what you got wrong
Act out {a}'s morning routine. They correct you at the end
Show us {a} saying "I'm fine", then {a} really being fine
Guess three things in {a}'s bag or pockets. They tell you how many are right
Say a sentence that only {a} would say
Be {a} answering a call from an unknown number
Guess what's on {a}'s lock screen, then let them show you
Guess {a}'s favourite colour, number and snack. One out of three is a pass
Be {a} choosing a film for tonight
Pack {a}'s suitcase out loud: ten things they'd never leave behind
Write a message exactly the way {a} types. They judge it
Laugh like {a}. They score you out of ten
{a} tells you two truths and a lie. Spot the lie
Find out what {a} wants for breakfast, using only yes-or-no questions
Be {a}'s assistant and read out their diary for tomorrow
Act out {a} trying to leave a party
Be {a} when their train is cancelled
Draw {a}'s perfect day in three little pictures
{a} starts three sentences. Finish them the way they would
Be {a} reading a long menu when they're hungry
Pick a snack for {a} from whatever's here. They rate your choice
Read out {a}'s to-do list for Monday. They cross out what's wrong
Give us a quiz about {a}: three questions, and they hold the answers
Be {a} explaining what they do all day to a five-year-old
Guess the last thing {a} bought. You get three tries`) },
{ id: "were", g: "About each other", e: "🦄", n: "If they were…", d: "A film, a snack, the weather", truth: L(`
If {a} were a type of weather, what would the forecast say?
If {a} were a snack, what would it say on the packet?
If {a} were a film, what would the title be?
If {a} were a building, which one would they be?
If {a} were an animal, which one, and what gives it away?
If {a} were a Tube line, which one, and are they running on time?
If {a} were a ghost, what would they do all day?
If {a} were in a disaster film, which character would they be?
If {a} ran a café, what would be on the menu?
If {a} were an emoji, which one would they be?
If {a} were prime minister for a day, what would change first?
If {a} had a superpower, which one, and how would they misuse it?
If {a} were a kitchen tool, which one would they be?
If {a} could time travel, which century would suit them best?
If {a} were a scented candle, what would be in it?
If {a} came with instructions, what would rule number one be?
If {a} were a font, which one, and why?
If {a} got famous tomorrow, what would it be for?
If {a} were a piece of furniture, which one would they be?
If {a} were a holiday, where would it be, and for how long?
If {a} were a sound, what would we hear?
If {a} swapped lives with a cat, what would happen first?
If {a} were a villain, what would their very gentle evil plan be?
If {a} opened a shop, what would it sell, and what's it called?
If {a} were a tin of paint, what would the colour be called?
If {a} were a dish, which one, and how spicy?
If {a} were a plant, what would they need to be happy?
If {a} worked in a palace, what would their job be?`), dare: L(`
Act out {a} as an animal until we guess which one
Do the trailer for {a}'s life story, in your deepest voice
Give the weather forecast. Today's weather is {a}
Present {a} as a rare museum piece: year, material, do not touch
Read out {a}'s instruction manual. Three rules, very serious
Draw {a} as a superhero and name their power
Auction {a}'s best talent to the highest bidder
Make up {a}'s theme tune and hum it when they speak, until your next turn
Give us a tour of the palace {a} will own one day
Announce {a} as the next act on a very big stage
Be a wildlife presenter who has just spotted {a} in the wild
Invent an ice cream called {a} and sell us a cone
Give {a} a royal title and three strict rules for meeting them
Be {a}'s stunt double: copy everything they do for thirty seconds
Do the airport announcement for {a}, who is late for their flight
Be {a}'s pet and tell us about your day
Write {a}'s football chant and lead it twice
Describe {a} as a flat to rent, the way an estate agent would
Be {a} at ninety, telling us about tonight
Read us the front page about {a}: the headline and the first line
Make a statue of {a}, using only yourself. Hold it for ten seconds
Name three inventions by {a} and show how one of them works
Be {a}'s phone and complain about your working hours
Give {a} a film role and act out their big entrance
Explain {a} to an alien in twenty seconds
Make {a} a passport for an invented country: name, stamp and motto`) },
{ id: "duo", g: "About each other", e: "👯", n: "The two of you", d: "Memories, habits, next plans", truth: L(`
What's your favourite memory of just you and {a}?
What do you and {a} have in common that nobody else sees?
What do you and {a} completely disagree about?
If you and {a} started a business, what would it sell?
What's the funniest thing that has happened to you and {a}?
What do you and {a} never run out of things to say about?
When did you and {a} last get lost, or nearly?
What silly thing would get you and {a} thrown out of a museum?
Who is more stubborn, you or {a}? Give an example
What would you love to do with {a} that you've never done?
What have you never thanked {a} for?
What have you always wanted to ask {a}? Ask it now
When did {a} help you more than they realise?
Which of your plans for next year should {a} be part of?
What does {a} know about you that most people don't?
What would a film about you and {a} be called?
How long would you and {a} last in a zombie film?
Who would be the better boss, you or {a}?
What do you do differently when {a} is around?
What do you and {a} always end up doing, whatever the plan was?
If you and {a} had one day in any city, what would you do?
What do you owe {a}: a meal, an apology or a thank-you?
What has {a} got you into? A song, a show, a snack?
What should you and {a} do more often?
Where do you see you and {a} in twenty years?
If you could relive one hour with {a}, which would it be?
What would you and {a} win a team medal for?
What do you think {a} likes best about you?`), dare: L(`
Plan a day out with {a}. Agree on a date before your next turn
Count to three with {a} and say a word. Repeat until you both say the same one
Tell a story with {a}, one word each, for thirty seconds
Have a staring contest with {a}. The loser compliments the winner
Invent a secret wave with {a} and use it for the rest of the night
Be {a}'s mirror for thirty seconds
Swap names with {a} until your next turn
Sing thirty seconds of a duet with {a}. Any song
Play {a} at rock, paper, scissors, best of three. The loser fetches the snacks
Host a cooking show with {a}: they give the orders, you cook thin air
Pose for an album cover with {a}. Name the band and the album
Debate pineapple on pizza with {a}. Argue the side you don't believe
Read the news with {a}, as two presenters who are secretly rivals
Let {a} invent a dare for you. The others can veto it
Promise {a} one small thing you'll do together. We are the witnesses
{a} asks you for a favour five times. Say no politely, five different ways
Do a thirty-second podcast with {a}: name it, open it, disagree
{a} says ten words. Answer each with the first thing you think of
Guide {a} across the room with their eyes closed, using only your words
Draw one picture with {a}, taking turns, one line each, no talking
Make up four dance moves with {a} and perform them
Be two very old friends with {a}, on a bench, talking about tonight
Send {a} a song right now and tell them why
Act out an airport goodbye with {a}. Full drama
Thank {a} for something real. No jokes for ten seconds
Make up a team name with {a} and shout it together`) }
];

/* ================= NOT STRANGERS: three levels in every theme ================= */
const deep = [
{ id: "us", e: "🤝", n: "Us, the friends", d: "First impressions to thank-yous", l: [L(`
What was your first impression of {a}, and what changed?
What's the most {a} thing that {a} has ever done?
Which of us would you want next to you on a long flight?
What do you think people notice first about our group?
What do you think {a} was like at school?
Which small habit of {a}'s have you grown fond of?
What would we be doing if we'd all met when we were ten?
Which job would you give each of us in a film crew?`), L(`
When did you realise someone here had become a real friend?
What do you rely on {a} for, maybe without telling them?
What do you think {a} needs more of right now?
What have you learnt from someone in this room?
When have you felt most like yourself with us?
What do you wish we did more often?
What have we never talked about but probably should?
Which moment with {a} would you like to live again?`), L(`
What does this group give you that you can't find anywhere else?
What are you afraid might change between us?
What have you wanted to thank {a} for?
When did you feel alone, even though we were there?
What do you hope {a} knows about themselves?
How would you like us to show up for you when things are hard?
What will we remember about each other in thirty years?
What have you forgiven a friend for without ever telling them?`)] },
{ id: "roots", e: "🧒", n: "Growing up", d: "Breakfasts, families, being ten", l: [L(`
What did you have for breakfast as a kid?
What were you like at twelve?
Which game did you play until it got dark?
What did your bedroom look like when you were ten?
What were you always told off for?
Which teacher do you still think about?
What did you want to be when you grew up?
What did your childhood home smell like?`), L(`
What did your family never say out loud, but everyone knew?
What do you do now that you learnt from watching your parents?
When did you first feel grown up?
What did you need as a child that you give yourself now?
Which family story gets told at every gathering?
Who in your family are you most like, and how do you feel about that?
What were you afraid of as a kid that makes sense to you now?
What did money feel like in your house growing up?`), L(`
What would the younger you think of your life now?
What do you wish you could ask someone in your family?
What did you have to grow up too early for?
What have you forgiven your family for, or are still trying to?
Which part of your childhood do you still carry every day?
What do you want to pass on, and what should end with you?
Who made you feel safe?
If you could sit next to yourself at ten, what would you say?`)] },
{ id: "far", e: "🧳", n: "Far from home", d: "Merantau, missing, belonging", l: [L(`
What did you pack that nobody else would think to bring?
What's the first thing you do when you land back home?
Which word from home has no good translation?
Which food takes you home in one bite?
What surprised you most when you first moved away?
What's your little ritual when you miss home?
Which place here first started to feel like yours?
What do people always ask about where you're from?`), L(`
When did you last feel truly at home?
What have you become since you left?
Which part of you only comes out in your first language?
What do you miss that you can't say on a phone call?
What do you leave out when your family asks how you are?
Who do you become when you go back?
What has living far away cost you?
What has living far away given you?`), L(`
Where do you think you belong?
What are you afraid of missing while you're away?
If you went back for good, what would you grieve?
If you never went back, what would you grieve?
When have you felt most foreign?
What would make a place finally feel like home?
What are you carrying from home that nobody here can see?
What do you want your life to look like when you stop moving?`)] },
{ id: "work", e: "🎓", n: "Work and dreams", d: "Pride, pretending, enough", l: [L(`
What did you want to be at six, and at sixteen?
What do you do all day, in one honest sentence?
Which part of your work makes you lose track of time?
What's the worst job you can imagine for yourself?
Which small thing at work makes your day better?
What would you study just for fun?
What are you surprisingly good at?
Who do you want to impress, if you're honest?`), L(`
What are you proud of that nobody notices?
When did you last feel you were only pretending to know what you're doing?
What does a good life look like on an ordinary Tuesday?
What would you do if you weren't afraid of being bad at it?
What are you working so hard for?
What do you say yes to when you mean no?
When do you feel most useful?
Which compliment about your work do you still remember?`), L(`
Who are you when you're not achieving anything?
Which dream did you quietly let go of?
What would "enough" look like for you?
Which failure turned you into who you are?
What are you afraid people would say if you stopped?
If you had five years to make one thing, what would you make?
What do you want to be remembered for, and by whom?
What are you putting off because it matters too much?`)] },
{ id: "love", e: "❤️", n: "Love", d: "How you love, and are loved", l: [L(`
What does a perfect slow day with someone look like?
Which small thing makes you feel cared for?
Which fictional couple did you believe in?
What did you think love was when you were fifteen?
How do you show love without saying it?
What's the kindest thing you've seen one person do for another?
What makes you trust someone quickly?
Do you fall slowly or all at once?`), L(`
What did someone teach you about love by leaving?
What do you find hard to ask for?
When do you pull away from people?
What have you learnt about love from your parents?
What does being understood feel like to you?
Which love in your life isn't romantic at all?
What do you do when you're hurt and don't want to show it?
What would you never give up for someone?`), L(`
What are you still healing from?
When did you last let someone really see you?
What do you believe makes you hard to love, and is it true?
What do you want to be told more often?
What did you never get to say to someone?
What would it take for you to feel safe with someone?
What kind of love are you hoping for now?
Who have you loved without them ever knowing?`)] },
{ id: "big", e: "🌌", n: "Big questions", d: "Belief, meaning, freedom", l: [L(`
Are you a planner or a "we'll see"?
What do you believe that most people around you don't?
Which ordinary thing feels sacred to you?
Which sign or superstition do you always take seriously?
Which rule do you live by?
Which question could you talk about all night?
What makes a place beautiful to you?
Would you rather know the future or change the past?`), L(`
What have you changed your mind about in the last few years?
When do you feel close to something bigger than you?
What do you think happens to us after we die?
What do you pray for, or hope for, when it's quiet?
Which unfair thing have you learnt to live with?
What does freedom mean to you?
When did you last feel small, in a good way?
What does the world get wrong about happiness?`), L(`
What are you most afraid of losing?
When was your faith, in anything, tested?
What would you do differently if nobody would ever know?
What do you hope is true?
What has grief taught you?
What gives your life meaning when things fall apart?
What do you need to forgive yourself for?
If tonight were the last night, what would you want to say?`)] },
{ id: "me", e: "🪞", n: "Me, honestly", d: "Habits, masks, being seen", l: [L(`
What would your friends say is your most annoying habit?
What do you do when nobody's watching?
Which compliment do you never believe?
What are you weirdly competitive about?
What kind of tired are you lately?
Which part of your day belongs only to you?
What do people often get wrong about you?
What made you smile this week?`), L(`
What do you pretend not to care about?
What are you like when you're afraid?
Which part of yourself have you only recently started to like?
What do you wish people asked you more often?
When did you last cry, and what was it really about?
What do you do to feel better that doesn't actually help?
Which boundary are you proud of?
What do you need when you go quiet?`), L(`
What do you think we don't know about you?
Which fear have you never said out loud?
Which version of yourself are you trying to become?
What are you tired of carrying?
What would you admit if you were completely honest tonight?
When did you last feel truly proud of yourself?
What have you got through that you rarely talk about?
What would you like to hear from us right now?`)] },
{ id: "year", e: "🎆", n: "This year, next year", d: "Endings and beginnings", l: [L(`
What's your favourite photo from this year, and why?
What was the best meal of your year?
What did you start this year that you want to keep?
Which song will always be this year for you?
Who did you meet this year that you're glad about?
What made you laugh the hardest this year?
What was the best thing you did for yourself this year?
What do you never want to do again after this year?`), L(`
What did this year ask of you?
What did you let go of this year?
When were you braver than you expected?
What did you learn the hard way?
What did you lose this year that you still think about?
Who helped you more than they know?
Which ordinary day would you go back to?
What are you leaving behind on the thirty-first of December?`), L(`
What do you hope next year brings you?
What do you hope next year brings {a}?
What are you afraid next year might ask of you?
What would make next year good, even if nothing goes to plan?
What do you want to say to this year before it ends?
Which promise to yourself do you want to keep this time?
Who do you want to be kinder to next year?
Where do you want to be, inside, a year from tonight?`)] }
];
/* the last card of a round, for everyone together */
const closers = L(`
Say one thing you appreciate about the person on your left.
Finish this to someone in the room: "I'm glad you're here because…"
Name one thing from tonight that you want to remember.
Thank one person here for something small.
Close your eyes for ten breaths together. Then one word each.
Say one hope you have for someone else in this room.
Tell the group one thing you heard tonight that stayed with you.
Each write one line to the group. Then read them all out.`);

/* ================= KEPO: answer in secret, then guess who ================= */
const kepo = [
{ id: "fav", e: "⭐", n: "Favourites", d: "Food, films, cancelled plans", c: L(`
A food I could eat every day forever
My comfort film when I'm sad
A smell I love that other people find strange
My favourite word in any language
The best thing I own that cost less than £10
My favourite time of day, and why
A song I'd play at my own party
A place I'd go back to tomorrow
The drink that sums me up
My favourite kind of weather
A book, film or series I force on everyone
What I do when plans get cancelled
The snack I'd never share`) },
{ id: "secret", e: "🙈", n: "Small confessions", d: "Fibs, fears, guilty pleasures", c: L(`
A silly thing I'm secretly scared of
My guilty-pleasure song
A weird habit nobody knows about
The last small lie I told
Something I pretend to understand
Something I broke and never admitted
A popular thing I secretly can't stand
The longest I've worn the same clothes
My most irrational argument
What I actually do when I say I'm working
A compliment I'm secretly fishing for
The pettiest reason I've ever disliked someone
Something I say I've read or watched, but haven't`) },
{ id: "kid", e: "🧒", n: "When I was little", d: "Nicknames, crushes, cartoons", c: L(`
What I wanted to be as a kid
My first celebrity crush
The naughtiest thing I did at school
My childhood nickname
The toy I loved the most
Something I believed for far too long
The cartoon I never missed
My worst school subject
What I spent my pocket money on
A lie I told my parents
The first song I knew by heart
What I was famous for in my class
The food I refused to eat`) },
{ id: "london", e: "☂️", n: "My London", d: "Lines, lunches, January", c: L(`
My favourite spot in London that isn't famous
The Tube line that matches my personality
The most ridiculous thing I've paid for in London
My usual lunch on the run
The moment I first felt like a Londoner
Where I take every visitor
My most embarrassing public transport moment
The thing I'd miss most if I left
What I thought London would be like before I came
Where I'd live if rent didn't exist
My opinion of Winter Wonderland, in one line
The worst thing about my commute
How I survive January`) },
{ id: "nusa", e: "🇮🇩", n: "Back home", d: "Mum's phrases, street food", c: L(`
A place that feels like home but isn't my home
The dish I ask for the moment I land
A phrase my mum always says
What I pack when I fly back to the UK
The ghost I was most afraid of
My family's most famous story
The local word I can't live without
What I do on the first day of a big holiday
The street food I'd fly home for
Something from home I can't explain to British friends
The Indonesian song I know by heart
What my neighbours back home would say about me
The best advice I got from an older relative`) },
{ id: "dream", e: "🔮", n: "Dreams and plans", d: "£1,000, ten years, a café", c: L(`
The first thing I'd buy with a surprise £1,000
What I'd do with a whole year off
A skill I'd download straight into my brain
Where I want to be in ten years
The shop, café or place I'd open
Someone, alive or not, I'd invite to dinner
What I'd do if I were invisible for a day
The life I'd live if I weren't living this one
Something I want to try in the next five years
My dream house in five words
What I'd like to be famous for
A language I wish I spoke
What I'd tell the world if it listened for ten seconds`) },
{ id: "me", e: "🪞", n: "So very me", d: "Excuses, talents, breakfast", c: L(`
A useless talent I have
Three words my best friend would use for me
What I'm like before breakfast
My most used excuse
What I'm always late for
What I do when I'm nervous
The strangest thing in my bag right now
My worst trait, as a joke
How I sleep, described like a painting
The emoji that is basically me
What makes me laugh at the wrong time
What I'm stubborn about
The animal I'd be, honestly`) },
{ id: "if", e: "🤔", n: "What if", d: "Ghosts, menus, warning labels", c: L(`
If I could only keep three apps
If I were a dish on a menu, I'd be
If I could only eat one colour of food for a year
If I had a warning label, it would say
If I could swap lives with someone for a day
If I were a room in a house, I'd be
If I had to sing one song to save my life
If my life were a film, its title would be
If I ran the country for one day, the first new rule
If I could un-invent one thing
If I were a ghost, I'd haunt
If I woke up as the opposite of me, I'd
If animals could talk, the rudest would be`) },
{ id: "trip", e: "🧭", n: "This trip", d: "Packing, souvenirs, opinions", c: L(`
My favourite moment of the trip so far
What I overpacked
What I forgot to pack
The first thing I check in a new flat
My secret opinion of our itinerary
The souvenir I really want
What I'd do here with a day alone
The best thing I've eaten on this trip
My role in this group when we travel
What I was thinking on the train up
The photo of me I hope nobody posts
A fact about Scotland I just made up
What I'd call this trip if it were a film`) }
];

/* ================= HEADS UP / CHARADES: words ================= */
const heads = [
{ id: "act", g: "Anyone can play", e: "🎭", n: "Act it out", d: "Parking, onions, IKEA", c: W(`Ice skating, Taking a selfie, Hailing a taxi, Getting lost, Missing the train, Climbing a hill, Wrapping a present, Eating something spicy, Falling asleep in a lecture, Assembling IKEA furniture, Walking a huge dog, Threading a needle, Getting stuck in a lift, Brushing your teeth, Catching a mosquito, Being a statue, Parking a car, Losing your phone, Cutting onions, Walking on a tightrope, Giving a speech, Doing a magic trick, Waking up late, Trying on shoes, Waiting for a bus, Opening a jar, Stepping on Lego, Playing the violin, Feeding a baby, Fighting with an umbrella, Being a mime, Walking in high heels, Eating noodles, Playing badminton, Riding a horse, Washing a window, Ironing a shirt, Escaping a bee, Squeezing into a full train, Dancing at a wedding, Carrying hot soup, Sneaking in late, Blowing out candles, Popping a balloon, Blowing bubbles, Flying a kite, Building a sandcastle, Rowing a boat, Swimming front crawl, Diving into a pool, Playing the drums, Playing the piano, Playing air guitar, Conducting an orchestra, Singing in the shower, Dancing the robot, Doing ballet, Lifting something heavy, Doing push-ups, Running a marathon, Scoring a goal, Taking a penalty, Playing golf, Throwing a bowling ball, Shooting an arrow, Fishing, Riding a motorbike, Learning to drive, Rolling a suitcase, Packing a full suitcase, Going through airport security, Sitting next to a snorer, Sneezing, Having hiccups, Yawning in a meeting, Snoring, Sleepwalking, Having a nightmare, Hitting snooze, Making the bed, Changing a duvet cover, Hoovering, Hanging up washing, Folding a fitted sheet, Doing the dishes, Unblocking a sink, Changing a light bulb, Hammering a nail, Painting a wall, Mowing the lawn, Watering plants, Digging a hole, Making a pizza, Flipping a pancake, Cracking an egg, Making sambal, Eating a melting ice cream, Drinking hot tea, Eating spaghetti, Peeling a banana, Burning your tongue, Chewing gum, Looking for your glasses, Taking a passport photo, Taking a group photo, Filming a TikTok, Typing very fast, Dropping your phone in the toilet, Walking against the wind, Walking on ice, Walking barefoot on hot sand, Stepping in chewing gum, Slipping on a banana skin, Carrying too many bags, Opening a door the wrong way, Getting your hair cut, Putting on mascara, Shaving, Putting in contact lenses, Tying a tie, Tying your shoelaces, Zipping up a tight jacket, Going to the dentist, Getting an injection, Taking a temperature, Rocking a baby to sleep, Changing a nappy, Playing hide and seek, Skipping with a rope, Pulling a rope in tug of war, Building a snowman, Throwing a snowball, Riding a rollercoaster, Watching a scary film, Crying at a sad film, Being a zombie, Being a robot, Being a superhero, Being a king or queen, Being a chicken, Directing traffic, Riding on an ojek, Bargaining at a market, Praying for no rain, Waving from a balcony, Proposing, Catching the bouquet, Blowing on hot soup, Trying to stay awake, Sneaking a snack at night, Hiding from someone you know`) },
{ id: "animal", g: "Anyone can play", e: "🦁", n: "Animals", d: "Penguins, sloths, geese", c: W(`Penguin, Flamingo, Crocodile, Kangaroo, Octopus, Sloth, Peacock, Hamster, Giraffe, Bat, Snail, Elephant, Owl, Crab, Squirrel, Gorilla, Jellyfish, Swan, Chameleon, Goat, Shark, Butterfly, Camel, Hedgehog, Rooster, Wolf, Frog, Ostrich, Highland cow, Komodo dragon, Orangutan, Mosquito, Dolphin, Skunk, Capybara, Tiger, Turtle, Woodpecker, Kitten, Lobster, Goose, Unicorn, Lion, Cheetah, Leopard, Black panther, Hyena, Zebra, Rhinoceros, Hippopotamus, Warthog, Meerkat, Antelope, Buffalo, Bison, Moose, Reindeer, Deer, Fox, Raccoon, Red panda, Giant panda, Polar bear, Grizzly bear, Koala, Wombat, Tasmanian devil, Platypus, Wallaby, Anteater, Armadillo, Aardvark, Tapir, Porcupine, Beaver, Otter, Badger, Mole, Weasel, Ferret, Mongoose, Rabbit, Guinea pig, Mouse, Rat, Chipmunk, Chinchilla, Chimpanzee, Baboon, Proboscis monkey, Lemur, Gibbon, Tarsier, Slow loris, Javan rhino, Civet cat, Stray cat, Puppy, Poodle, Sausage dog, Husky, Bulldog, Chihuahua, Corgi, Dalmatian, Golden retriever, Pug, Greyhound, Police dog, Guide dog, Sheepdog, Sphynx cat, Persian cat, Dairy cow, Bull, Racehorse, Pony, Donkey, Sheep, Lamb, Pig, Piglet, Water buffalo, Llama, Alpaca, Yak, Hen, Chick, Duck, Duckling, Turkey, Pigeon, Seagull, Sparrow, Crow, Raven, Magpie, Robin, Parrot, Cockatoo, Canary, Toucan, Hummingbird, Kingfisher, Pelican, Stork, Heron, Eagle, Falcon, Vulture, Emu, Cassowary, Kiwi, Puffin, Albatross, Dodo, Bird of paradise, Swallow, Quail, Cobra, Python, Rattlesnake, Anaconda, Lizard, Gecko, Iguana, Alligator, Giant tortoise, Toad, Tadpole, Axolotl, Salamander, Goldfish, Koi carp, Fighting fish, Clownfish, Pufferfish, Piranha, Salmon, Tuna, Catfish, Electric eel, Swordfish, Seahorse, Stingray, Manta ray, Great white shark, Hammerhead shark, Whale shark, Blue whale, Killer whale, Humpback whale, Narwhal, Beluga whale, Walrus, Seal, Sea lion, Manatee, Squid, Starfish, Sea urchin, Coral, Clam, Oyster, Prawn, Hermit crab, Anglerfish, Ant, Bee, Bumblebee, Wasp, Housefly, Fruit fly, Firefly, Dragonfly, Grasshopper, Cricket, Praying mantis, Stick insect, Ladybird, Stag beetle, Dung beetle, Cockroach, Moth, Caterpillar, Silkworm, Spider, Tarantula, Scorpion, Centipede, Millipede, Earthworm, Leech, Slug, Termite, Flea, Head lice, Tyrannosaurus rex, Triceratops, Velociraptor, Pterodactyl, Woolly mammoth, Sabre-toothed tiger, Dragon, Phoenix, Pegasus, Loch Ness Monster, Bigfoot, Cicak, Mudskipper, Flying fish, Flying squirrel, Vampire bat, Snow leopard, Arctic fox, Mountain goat, Wild boar, Swarm of bees, Cuckoo, Nightingale, Dove, Bald eagle, Snowy owl, King penguin, Baby elephant, Mother kangaroo, Queen bee, Spider monkey, Lynx, Coyote, Dingo, Gazelle, Wildebeest, Okapi, Pangolin, Barnacle, Sea turtle, Krill, Sardines, Cod`) },
{ id: "food", g: "Anyone can play", e: "🍜", n: "Food and drink", d: "Durian, popcorn, boba", c: W(`Ramen, Spaghetti, Croissant, Popcorn, Watermelon, Sushi, Hot dog, Bubble tea, Durian, Ice cream, Fried egg, Burger, Chopsticks, Birthday cake, Chilli, Coconut, Pizza, Boiling soup, Sandwich, Avocado toast, Cheese, Fish and chips, Candyfloss, Rice cooker, Barbecue, Banana, Garlic, Toast, Lollipop, Pancake, Espresso, Lemon, Fondue, Kebab, Honey, Dumpling, Buffet, Sambal, Chewing gum, Meatball, Fried rice, Nasi goreng, Rendang, Satay, Gado-gado, Bakso, Instant noodles, Pad Thai, Pho, Curry, Naan bread, Samosa, Spring roll, Peking duck, Fried chicken, Chicken nuggets, French fries, Mashed potato, Baked beans, Full English breakfast, Bacon sandwich, Sausage roll, Shepherd's pie, Sunday roast, Yorkshire pudding, Beans on toast, Jacket potato, Fish fingers, Lasagne, Macaroni cheese, Risotto, Garlic bread, Tacos, Burrito, Nachos, Guacamole, Hummus, Falafel, Paella, Greek salad, Caesar salad, Coleslaw, Tomato soup, Porridge, Cereal, Boiled egg, Scrambled eggs, Omelette, Bagel, Doughnut, Cinnamon roll, Scone, Muffin, Brownie, Chocolate cake, Cheesecake, Apple pie, Tiramisu, Macaron, Waffle, Milkshake, Smoothie, Hot chocolate, Cappuccino, Matcha latte, Teh tarik, Iced tea, Orange juice, Lemonade, Coca-Cola, Mineral water, Es cendol, Klepon, Martabak, Pisang goreng, Tempeh, Tofu, Kimchi, Bibimbap, Tteokbokki, Miso soup, Prawn crackers, Crisps, Peanut butter, Jam, Nutella, Marmite, Ketchup, Mayonnaise, Mustard, Soy sauce, Salt, Sugar, Olive oil, Onion, Potato, Carrot, Broccoli, Sweetcorn, Cucumber, Aubergine, Pumpkin, Mushroom, Spinach, Tomato, Pepper, Ginger, Cabbage, Peas, Strawberry, Pineapple, Mango, Grapes, Orange, Apple, Kiwi, Cherry, Papaya, Rambutan, Mangosteen, Jackfruit, Salak, Dragon fruit, Pomegranate, Raisins, Peanuts, Cashew nuts, Marshmallow, Jelly, Gummy bears, Liquorice, Fortune cookie, Ice lolly, Whipped cream, Pickle, Olive, Prawn, Oyster, Steak, Meal deal, Leftover pizza`) },
{ id: "job", g: "Anyone can play", e: "👩‍🚒", n: "Jobs", d: "Judge, DJ, zookeeper", c: W(`Astronaut, Firefighter, Dentist, Magician, Chef, Ballet dancer, Pilot, Security guard, Hairdresser, Plumber, Judge, Detective, Florist, Barista, Football referee, Lifeguard, Painter, Photographer, Nurse, Architect, Taxi driver, Farmer, Tailor, Flight attendant, DJ, Tour guide, Librarian, Weather presenter, Baker, Postal worker, Zookeeper, Stand-up comedian, Sculptor, Cleaner, Spy, Wedding singer, Street vendor, Lecturer, Vet, Traffic warden, Teacher, Headteacher, Surgeon, Paramedic, Midwife, Pharmacist, Psychologist, Optician, Physiotherapist, Personal trainer, Football coach, Tennis player, Racing driver, Jockey, Boxer, Swimming teacher, Dance teacher, Yoga instructor, Ski instructor, Scuba diver, Fisherman, Ship captain, Sailor, Soldier, Police officer, Prison guard, Lawyer, Politician, President, King's Guard, Ambassador, Translator, Journalist, News presenter, Radio host, YouTuber, Influencer, Actor, Stunt double, Film director, Camera operator, Make-up artist, Fashion designer, Model, Jeweller, Watchmaker, Shoemaker, Carpenter, Bricklayer, Electrician, Roofer, Welder, Mechanic, Crane operator, Engineer, Urban planner, Interior designer, Estate agent, Bank manager, Accountant, Cashier, Shop assistant, Waiter, Butcher, Fishmonger, Ice cream seller, Pizza delivery driver, Bus driver, Train driver, Lorry driver, Ojek driver, Air traffic controller, Travel agent, Hotel receptionist, Housekeeper, Butler, Nanny, Babysitter, Dog walker, Dog groomer, Beekeeper, Shepherd, Gardener, Lumberjack, Miner, Scientist, Mathematician, Archaeologist, Anthropologist, Historian, Museum guard, Curator, Novelist, Poet, Illustrator, Tattoo artist, Potter, Glassblower, Orchestra conductor, Opera singer, Drummer, Busker, Clown, Acrobat, Lion tamer, Puppeteer, Fortune teller, Hypnotist, Private investigator, Bodyguard, Bouncer, Window cleaner, Chimney sweep, Bin collector, Street sweeper, Removals worker, Call centre worker, Software developer, Game designer, Data analyst, Hacker, Inventor, Chess grandmaster, Santa's elf, Dalang, Tukang bakso, Tukang pijat, Pawang hujan, Parking attendant, Lollipop lady, Town crier, Auctioneer, Wedding planner, Undertaker, Judge on a talent show`) },
{ id: "house", g: "Anyone can play", e: "🛋️", n: "Things at home", d: "Air fryer, plunger, duvet", c: W(`Toothbrush, Kettle, Umbrella, Pillow, Vacuum cleaner, Mirror, Alarm clock, Hairdryer, Scissors, Candle, Toilet paper, Sofa, Fridge, Light bulb, Ladder, Blanket, Remote control, Frying pan, Doorbell, Washing machine, Bathtub, Curtains, Iron, Rubbish bin, Coat hanger, Shower, Tin opener, Headphones, Rug, Drawer, Broom, Teapot, Plug, Jigsaw puzzle, Plunger, Nail clippers, Extension lead, Duvet, Keys, Sticky tape, Microwave, Oven, Toaster, Blender, Food processor, Air fryer, Rice cooker, Slow cooker, Pressure cooker, Coffee machine, Milk frother, Juicer, Electric mixer, Waffle maker, Sandwich toaster, Dishwasher, Tumble dryer, Freezer, Air conditioner, Electric fan, Ceiling fan, Radiator, Portable heater, Dehumidifier, Humidifier, Air purifier, Robot vacuum, Clothes steamer, Sewing machine, Hair straighteners, Curling tongs, Electric shaver, Electric toothbrush, Water dispenser, Water heater, Television, Games console, Record player, Radio, Smart speaker, Projector, Printer, Laptop, Keyboard, Computer mouse, Wi-Fi router, Phone charger, Power bank, Landline phone, Camera, Smoke alarm, Burglar alarm, Thermostat, Light switch, Torch, Desk lamp, Chandelier, Fairy lights, Night light, Baby monitor, Bathroom scales, Kitchen scales, Kitchen timer, Extractor fan, Electric blanket, Hot water bottle, Leaf blower, Lawnmower, Electric drill, Popcorn machine, Ice cream maker, Bread maker, Gas stove, Gas canister, Wok, Saucepan, Baking tray, Rolling pin, Whisk, Spatula, Ladle, Tongs, Colander, Cheese grater, Potato peeler, Garlic press, Chopping board, Kitchen knife, Fork, Teaspoon, Chopsticks, Pestle and mortar, Measuring cup, Lunch box, Water bottle, Thermos flask, Mug, Drinking straw, Salt shaker, Pepper grinder, Cake tin, Cookie cutter, Ice cube tray, Bottle opener, Oven gloves, Apron, Tea towel, Napkin, Tablecloth, Cling film, Tin foil, Bin bag, Washing-up liquid, Sponge, Rubber gloves, Dish rack, Fruit bowl, Egg cup, Plastic food container, Biscuit tin, Mop, Bucket, Dustpan, Feather duster, Laundry basket, Clothes peg, Washing line, Ironing board, Lint roller, Fabric softener, Air freshener, Mosquito net, Mosquito racket, Fly swatter, Mousetrap, Toilet brush, Bidet, Sink, Tap, Shower curtain, Towel, Bath mat, Soap, Shampoo, Toothpaste, Dental floss, Cotton buds, Tissue box, Razor, Comb, Hair clip, Rubber duck, Sticking plaster, Thermometer, First aid kit, Medicine cabinet, Tweezers, Perfume, Deodorant, Face mask, Gayung, Bunk bed, Mattress, Guling, Sleeping bag, Pyjamas, Slippers, Wardrobe, Chest of drawers, Dressing table, Bookshelf, Coffee table, Dining table, Office chair, Stool, Rocking chair, Armchair, Beanbag, Cushion, Doormat, Wallpaper, Picture frame, Vase, Houseplant, Cactus, Watering can, Fish tank, Bird cage, Cat litter tray, Piggy bank, Board game, Playing cards, Rubik's Cube, Teddy bear, Doll's house, Snow globe, Wall clock, Calendar, Fireplace, Chimney, Window, Front door, Door handle, Letterbox, Peephole, Padlock, Staircase, Balcony, Attic, Garage, Garden shed, Fence, Garden hose, Wheelbarrow, Toolbox, Hammer, Screwdriver, Nail, Spanner, Saw, Tape measure, Paintbrush, Super glue, Stapler, Pencil case, Envelope, Rubber band, Safety pin, Needle and thread, Button, Paper clip, Magnifying glass, Battery, Matches, Incense stick, Suitcase, Shoe rack, Shoelaces, Wellies, Sunglasses, Wristwatch, Wallet, Shopping bag, Fridge magnet, Leftovers in the fridge, Drawer full of cables, Fitted sheet, Odd socks, Hair in the plughole, Meter reading, Recycling bin, Ceiling, Skirting board, Carpet stain`) },
{ id: "sport", g: "Anyone can play", e: "⚽", n: "Sport and hobbies", d: "Sumo, knitting, darts", c: W(`Badminton, Football, Sumo wrestling, Yoga, Fishing, Boxing, Ballet, Skateboarding, Surfing, Weightlifting, Basketball, Karate, Bowling, Archery, Golf, Fencing, Synchronised swimming, Tug of war, Knitting, Gardening, Birdwatching, Chess, Karaoke, Photography, Camping, Rock climbing, Table tennis, Rowing, Gymnastics, Horse riding, Painting, Baking, Cycling, Darts, Volleyball, Hula hoop, Skipping rope, Video games, Reading, Origami, Swimming, Running a marathon, Sprinting, Hurdles, Long jump, High jump, Pole vault, Javelin, Relay race, Triathlon, Rugby, Cricket, Baseball, Netball, Handball, Hockey, Ice hockey, Water polo, Tennis, Squash, Sepak takraw, Futsal, Beach volleyball, Dodgeball, Ultimate frisbee, Croquet, Curling, Figure skating, Speed skating, Skiing, Snowboarding, Bobsleigh, Ice fishing, Judo, Taekwondo, Muay Thai, Pencak silat, Wrestling, Arm wrestling, Formula 1, Go-karting, Motocross, BMX, Mountain biking, Roller skating, Parkour, Trampolining, Zumba, Pilates, Aerobics, CrossFit, Meditation, Hiking, Abseiling, Bungee jumping, Skydiving, Paragliding, Hot air ballooning, Scuba diving, Snorkelling, Freediving, Kayaking, White-water rafting, Sailing, Windsurfing, Kitesurfing, Water skiing, Paddleboarding, Bodyboarding, Sunbathing, Beachcombing, Kite flying, Stargazing, Snooker, Table football, Pinball, Air hockey, Poker, Dominoes, Scrabble, Monopoly, Uno, Mahjong, Congklak, Sudoku, Crosswords, Jigsaw puzzles, Escape room, Laser tag, Paintball, Crazy golf, Rodeo, Falconry, Dog walking, Collecting stamps, Collecting shells, Collecting vinyl, Train spotting, Model railways, Lego, Pottery, Crochet, Embroidery, Sewing, Batik making, Calligraphy, Sketching, Watercolour, Graffiti, Scrapbooking, Journaling, Writing poetry, Blogging, Podcasting, Making TikToks, Magic tricks, Juggling, Salsa dancing, Tap dancing, Line dancing, Breakdancing, K-pop dance covers, Singing in a choir, Playing the guitar, Playing the ukulele, Learning a language, Cooking, Barbecuing, Foraging for mushrooms, Allotment gardening, Thrift shopping, Window shopping, Binge-watching, Napping, Discus, Tai chi`) },
{ id: "mood", g: "Anyone can play", e: "😱", n: "Feelings", d: "Smug, homesick, mager", c: W(`Jealous, Embarrassed, Homesick, Terrified, In love, Bored, Suspicious, Proud, Sleepy, Furious, Shy, Confused, Hungry, Guilty, Excited, Grumpy, Relieved, Disgusted, Nostalgic, Nervous, Lonely, Surprised, Smug, Heartbroken, Awkward, Dizzy, Impatient, Brave, Freezing, Ticklish, Dramatic, Baper, Mager, Gemas, Kepo, Galau, Starstruck, Seasick, Relaxed, Hopeful, Happy, Sad, Angry, Calm, Curious, Disappointed, Envious, Overwhelmed, Exhausted, Cheeky, Satisfied, Anxious, Worried, Annoyed, Frustrated, Amused, Amazed, Shocked, Speechless, Grateful, Ashamed, Determined, Confident, Insecure, Distracted, Daydreaming, Energetic, Lazy, Clumsy, Greedy, Stubborn, Moody, Sulking, Panicking, Thirsty, Full after a buffet, Hangry, Itchy, Butterflies in your stomach, Stage fright, Jet-lagged, Scared of heights, Claustrophobic, About to sneeze, Sunburnt, Cosy, Carefree, Mischievous, Romantic, Betrayed, Loyal, Left out, Victorious, Defeated, Competitive, Overexcited, Hypnotised, Sentimental, Stressed, Burnt out, Regretful, Forgiving, Caught red-handed, In a hurry, Over the moon, Second thoughts, Déjà vu, Goosebumps, Brain freeze, Pins and needles, Inspired, Peaceful, Rebellious, Sarcastic, Polite, Fake smiling, Trying not to laugh, Trying not to cry, Crush on someone, Monday morning feeling, Friday evening feeling, Payday feeling, FOMO, Culture shock, Homework guilt, Kangen, Bete, Gabut, Lemes, Ngambek, Geregetan, Jutek, Salting, Sewot, Ilfeel, Masuk angin, Deg-degan, Merinding, Kaget, Bucin, Gengsi, Iri, Ngantuk, Malu-malu kucing, Kesel, Pasrah, Terharu, Panik, Santai`) },
{ id: "film", g: "Pop", e: "🎬", n: "Films and series", d: "Shrek, AADC, Bridgerton", c: W(`Titanic|Film, Frozen|Film, Spider-Man, Mamma Mia!, Shrek, Harry Potter, Twilight|Film, Home Alone, The Lion King, Barbie|Film, Avengers, Toy Story, Parasite, Jaws, Jurassic Park, Finding Nemo, The Matrix, Star Wars, Paddington, Squid Game, Stranger Things, Friends|Series, Mr Bean, Ada Apa dengan Cinta?, Laskar Pelangi, The Raid, Pengabdi Setan, Inception|Film, Mission: Impossible, Dune|Film, Ratatouille, The Grinch, Elf|Film, Pirates of the Caribbean, Kung Fu Panda, Inside Out, Wicked|Film, Love Actually, Bridgerton, Crash Landing on You, James Bond, E.T., Encanto, Moana, Coco|Film, Up|Film, WALL-E, Cars|Film, Monsters Inc., Zootopia, Tangled|Film, Brave|Film, Mulan, Aladdin, Beauty and the Beast, The Little Mermaid, Snow White, Cinderella, Bambi, Dumbo, Peter Pan, Pinocchio, Despicable Me, Minions, Madagascar, Ice Age, How to Train Your Dragon, KPop Demon Hunters, My Neighbour Totoro, Spirited Away, Howl's Moving Castle, Your Name|Anime film, Doraemon, Upin & Ipin, Si Doel Anak Sekolahan, Tukang Ojek Pengkolan, Warkop DKI, Dilan 1990, KKN di Desa Penari, Habibie & Ainun, Gadis Kretek, Agak Laen, Petualangan Sherina, Jumbo|Film, Suzzanna, Keluarga Cemara, Gundala, Filosofi Kopi, Pride and Prejudice, Notting Hill, Bridget Jones's Diary, Four Weddings and a Funeral, The Notebook, La La Land, The Greatest Showman, Les Misérables, Cats|Musical, Grease|Film, Dirty Dancing, The Sound of Music, Mary Poppins, Charlie and the Chocolate Factory, Matilda, Wonka|Film, Alice in Wonderland, The Wizard of Oz, The Lord of the Rings, The Hobbit, The Hunger Games, Narnia, Game of Thrones, The Crown|Series, Downton Abbey, Sherlock|Series, Doctor Who, Peaky Blinders, Fleabag, The Office|Series, Emily in Paris, Gossip Girl, Money Heist|Series, Wednesday|Series, The Last of Us, Breaking Bad, The Simpsons, Tom and Jerry, SpongeBob SquarePants, Peppa Pig, Bluey|Series, Teletubbies, Sesame Street, Pokémon, Naruto, One Piece, Dragon Ball, Attack on Titan, Demon Slayer, Detective Conan, Sailor Moon, Boys Over Flowers|K-drama, Descendants of the Sun, Goblin|K-drama, Reply 1988|K-drama, Train to Busan, Oppenheimer, Avatar|Film, Black Panther, Iron Man, The Dark Knight, Joker|Film, Superman, Transformers, Fast & Furious, Top Gun, Terminator, Godzilla, King Kong, Ghostbusters, Back to the Future, Indiana Jones, The Truman Show, Forrest Gump, Cast Away|Film, Life of Pi, Gravity|Film, Interstellar, The Conjuring|Horror film, It|Horror film, Scream|Horror film, The Ring|Horror film, Night at the Museum, Mean Girls, The Devil Wears Prada, Legally Blonde, Crazy Rich Asians, The Great British Bake Off, MasterChef, Love Island, Strictly Come Dancing, The Traitors|Series, Who Wants to Be a Millionaire?`) },
{ id: "song", g: "Pop", e: "🎤", n: "Songs to hum", d: "ABBA, Tulus, BTS, Didi Kempot", c: L(`
Kopi Dangdut|Fahmi Shahab
Bengawan Solo|Gesang
Sewu Kuto|Didi Kempot
Stasiun Balapan|Didi Kempot
Pamer Bojo|Didi Kempot
Cidro|Didi Kempot
Layang Kangen|Didi Kempot
Kartonyono Medot Janji|Denny Caknan
Los Dol|Denny Caknan
Ojo Dibandingke|Farel Prayoga
Nemen|NDX AKA
Rungkad|Happy Asmara
Mendung Tanpo Udan|Ndarboy Genk
Jaran Goyang|Nella Kharisma
Sayang|Via Vallen
Meraih Bintang|Via Vallen
Lagi Syantik|Siti Badriah
Alamat Palsu|Ayu Ting Ting
Sambalado|Ayu Ting Ting
Goyang Dumang|Cita Citata
Sakitnya Tuh di Sini|Cita Citata
Bang Jono|Zaskia Gotik
Iwak Peyek|Trio Macan
Goyang Nasi Padang|Duo Anggrek
Seperti Mati Lampu|Nassar
Begadang|Rhoma Irama
Darah Muda|Rhoma Irama
Terajana|Rhoma Irama
Dan|Sheila on 7
Kita|Sheila on 7
Sephia|Sheila on 7
Sahabat Sejati|Sheila on 7
Sebuah Kisah Klasik|Sheila on 7
Seberapa Pantas|Sheila on 7
Melompat Lebih Tinggi|Sheila on 7
Hari Bersamanya|Sheila on 7
Ada Apa Denganmu|Peterpan
Mungkin Nanti|Peterpan
Bintang di Surga|Peterpan
Semua Tentang Kita|Peterpan
Kukatakan dengan Indah|Peterpan
Yang Terdalam|Peterpan
Separuh Aku|NOAH
Kangen|Dewa 19
Separuh Nafas|Dewa 19
Risalah Hati|Dewa 19
Pupus|Dewa 19
Roman Picisan|Dewa 19
Kamulah Satu-Satunya|Dewa 19
Arjuna Mencari Cinta|Dewa 19
Kasih Tak Sampai|Padi
Begitu Indah|Padi
Menanti Sebuah Jawaban|Padi
Demi Waktu|Ungu
Cinta dalam Hati|Ungu
Andai Ku Tahu|Ungu
Laskar Pelangi|Nidji
Hapus Aku|Nidji
Disco Lazy Time|Nidji
Hampa|Ari Lasso
Mengejar Matahari|Ari Lasso
Ruang Rindu|Letto
Sebelum Cahaya|Letto
Cinta Ini Membunuhku|D'Masiv
Jangan Menyerah|D'Masiv
Sempurna|Andra and The BackBone
Kenangan Terindah|Samsons
Akhirnya Ku Menemukanmu|Naff
Manusia Bodoh|Ada Band
Haruskah Ku Mati|Ada Band
Jujur|Radja
Yolanda|Kangen Band
Saat Terakhir|ST12
P.U.S.P.A.|ST12
Cari Jodoh|Wali
Baik-Baik Sayang|Wali
Asal Kau Bahagia|Armada
Pergi Pagi Pulang Pagi|Armada
Suara (Ku Berharap)|Hijau Daun
I Love U Bibeh|The Changcuters
Racun Dunia|The Changcuters
Ingatlah Hari Ini|Project Pop
Bukan Superstar|Project Pop
Selamat Ulang Tahun|Jamrud
Pelangi di Matamu|Jamrud
Terlalu Manis|Slank
Ku Tak Bisa|Slank
Bento|Iwan Fals
Kemesraan|Iwan Fals
Kisah Kasih di Sekolah|Chrisye
Anak Sekolah|Chrisye
Seperti yang Kau Minta|Chrisye
Lilin-Lilin Kecil|Chrisye
Rumah Kita|God Bless
Yogyakarta|KLa Project
Cantik|Kahitna
Cerita Cinta|Kahitna
Januari|Glenn Fredly
Kasih Putih|Glenn Fredly
Dia|Maliq & D'Essentials
Untitled|Maliq & D'Essentials
Dekat di Hati|RAN
Serba Salah|Raisa
Mantan Terindah|Raisa
Tetap dalam Jiwa|Isyana Sarasvati
Terima Kasih Cinta|Afgan
Jodoh Pasti Bertemu|Afgan
Ayat-Ayat Cinta|Rossa
Tegar|Rossa
Cinta Sejati|Bunga Citra Lestari
Cinta Pertama (Sunny)|Bunga Citra Lestari
Matahariku|Agnez Mo
Tak Ada Logika|Agnez Mo
Menghitung Hari|Krisdayanti
Sang Dewi|Titi DJ
Kaulah Segalanya|Ruth Sahanaya
Ada Apa dengan Cinta?|Melly Goeslaw & Eric
Bunda|Potret
Teman Tapi Mesra|Ratu
Seandainya|Vierra
Rasa Ini|Vierra
Lumpuhkan Ingatanku|Geisha
Hujan|Utopia
11 Januari|GIGI
Hati-Hati di Jalan|Tulus
Monokrom|Tulus
Sepatu|Tulus
Gajah|Tulus
Akad|Payung Teduh
Zona Nyaman|Fourtwnty
Mangu|Fourtwnty
Cinta dan Rahasia|Yura Yunita & Glenn Fredly
Dunia Tipu-Tipu|Yura Yunita
Bertaut|Nadin Amizah
Rehat|Kunto Aji
Evaluasi|Hindia
Rumah ke Rumah|Hindia
Tarot|.Feast
Sampai Jadi Debu|Banda Neira
Cinta Melulu|Efek Rumah Kaca
Satu Bulan|Bernadya
Gala Bunga Matahari|Sal Priadi
Penjaga Hati|Nadhif Basalamah
Kota Ini Tak Sama Tanpamu|Nadhif Basalamah
Sial|Mahalini
Sisa Rasa|Mahalini
Melawan Restu|Mahalini
Pesan Terakhir|Lyodra
Merasa Indah|Tiara Andini
Tak Segampang Itu|Anggi Marito
Komang|Raim Laode
Lantas|Juicy Luicy
Tampar|Juicy Luicy
Kesempurnaan Cinta|Rizky Febian
Surat Cinta untuk Starla|Virgoun
Bukti|Virgoun
Celengan Rindu|Fiersa Besari
Runtuh|Feby Putri & Fiersa Besari
Serana|For Revenge
Sedia Aku Sebelum Hujan|Idgitaf
Jiwa yang Bersedih|Ghea Indrawari
Cinta Luar Biasa|Andmesh
Hanya Rindu|Andmesh
Tak Ingin Usai|Keisya Levronka
To the Bone|Pamungkas
Monolog|Pamungkas
Every Summertime|NIKI
You'll Be in My Heart|Phil Collins, later NIKI
I Love You 3000|Stephanie Poetri
Ya Sudahlah|Bondan Prakoso & Fade2Black
Kita Selamanya|Bondan Prakoso & Fade2Black
Online|Saykoji
Fortune Cookie yang Mencinta|JKT48
Heavy Rotation|JKT48
Dilema|Cherrybelle
I Heart You|SM*SH
Kamu|Coboy Junior
Welcome to My Paradise|Steven & Coconuttreez
Posesif|Naif
Air dan Api|Naif
Garuda di Dadaku|Netral
Bendera|Cokelat
I Will Fly|Ten2Five
Bintang Kehidupan|Nike Ardilla
Burung Camar|Vina Panduwinata
Kolam Susu|Koes Plus
Bujangan|Koes Plus
Berita kepada Kawan|Ebiet G. Ade
Negeri di Awan|Katon Bagaskara
Tenda Biru|Desy Ratnasari
Libur Tlah Tiba|Tasya
Diobok-Obok|Joshua Suherman
Andai Aku Besar Nanti|Sherina
Lihatlah Lebih Dekat|Sherina
Abang Tukang Bakso|Melisa
Tabola Bale|Silet Open Up
Stecu Stecu|Faris Adam
Garam & Madu|Tenxi, Jemsii & Naykilla
Isabella|Search
Gerimis Mengundang|Slam
Suci dalam Debu|Iklim
Cindai|Siti Nurhaliza
Indonesia Raya|National anthem
Hari Merdeka|National song
Tanah Airku|National song
Halo-Halo Bandung|National song
Balonku|Lagu anak
Naik Delman|Lagu anak
Pelangi-Pelangi|Lagu anak
Potong Bebek Angsa|Lagu anak
Cicak di Dinding|Lagu anak
Bintang Kecil|Lagu anak
Naik-Naik ke Puncak Gunung|Lagu anak
Burung Kakaktua|Lagu anak
Topi Saya Bundar|Lagu anak
Kasih Ibu|Lagu anak
Di Sini Senang, Di Sana Senang|Lagu anak
Nina Bobo|Lagu anak
Ampar-Ampar Pisang|Folk song, Kalimantan
Rasa Sayange|Folk song, Maluku
Apuse|Folk song, Papua
Yamko Rambe Yamko|Folk song, Papua
Gundul-Gundul Pacul|Folk song, Central Java
Suwe Ora Jamu|Folk song, Java
Manuk Dadali|Folk song, West Java
Kampuang Nan Jauh di Mato|Folk song, West Sumatra
Si Patokaan|Folk song, North Sulawesi
Bohemian Rhapsody|Queen
We Will Rock You|Queen
Don't Stop Me Now|Queen
We Are the Champions|Queen
Dancing Queen|ABBA
Mamma Mia|ABBA
Gimme! Gimme! Gimme!|ABBA
Money, Money, Money|ABBA
Hey Jude|The Beatles
Let It Be|The Beatles
Yesterday|The Beatles
Here Comes the Sun|The Beatles
Imagine|John Lennon
Billie Jean|Michael Jackson
Beat It|Michael Jackson
Thriller|Michael Jackson
Heal the World|Michael Jackson
I Will Always Love You|Whitney Houston
I Wanna Dance with Somebody|Whitney Houston
My Heart Will Go On|Celine Dion
All I Want for Christmas Is You|Mariah Carey
Hero|Mariah Carey
I Want It That Way|Backstreet Boys
As Long as You Love Me|Backstreet Boys
Everybody (Backstreet's Back)|Backstreet Boys
Bye Bye Bye|NSYNC
My Love|Westlife
Swear It Again|Westlife
Uptown Girl|Billy Joel, later Westlife
Wannabe|Spice Girls
...Baby One More Time|Britney Spears
Oops!... I Did It Again|Britney Spears
Toxic|Britney Spears
Barbie Girl|Aqua
Macarena|Los del Río
Livin' la Vida Loca|Ricky Martin
Waka Waka|Shakira
Hips Don't Lie|Shakira
YMCA|Village People
Stayin' Alive|Bee Gees
How Deep Is Your Love|Bee Gees
I Will Survive|Gloria Gaynor
September|Earth, Wind & Fire
Africa|Toto
Take On Me|a-ha
Don't Stop Believin'|Journey
Livin' on a Prayer|Bon Jovi
It's My Life|Bon Jovi
Hotel California|Eagles
Sweet Child o' Mine|Guns N' Roses
Smells Like Teen Spirit|Nirvana
Wonderwall|Oasis
Don't Look Back in Anger|Oasis
Yellow|Coldplay
Fix You|Coldplay
Viva la Vida|Coldplay
The Scientist|Coldplay
A Sky Full of Stars|Coldplay
Paradise|Coldplay
Something Just Like This|The Chainsmokers & Coldplay
Closer|The Chainsmokers & Halsey
Rolling in the Deep|Adele
Someone Like You|Adele
Hello|Adele
Easy on Me|Adele
Set Fire to the Rain|Adele
Skyfall|Adele
Shape of You|Ed Sheeran
Perfect|Ed Sheeran
Thinking Out Loud|Ed Sheeran
Photograph|Ed Sheeran
Shake It Off|Taylor Swift
Love Story|Taylor Swift
Blank Space|Taylor Swift
You Belong with Me|Taylor Swift
Cruel Summer|Taylor Swift
Anti-Hero|Taylor Swift
The Fate of Ophelia|Taylor Swift
Just the Way You Are|Bruno Mars
Grenade|Bruno Mars
Marry You|Bruno Mars
When I Was Your Man|Bruno Mars
The Lazy Song|Bruno Mars
Uptown Funk|Mark Ronson & Bruno Mars
Die With A Smile|Lady Gaga & Bruno Mars
APT.|ROSÉ & Bruno Mars
Sugar|Maroon 5
Moves Like Jagger|Maroon 5
Memories|Maroon 5
Firework|Katy Perry
Roar|Katy Perry
Hot N Cold|Katy Perry
Poker Face|Lady Gaga
Bad Romance|Lady Gaga
Shallow|Lady Gaga & Bradley Cooper
Umbrella|Rihanna
Diamonds|Rihanna
Halo|Beyoncé
Single Ladies|Beyoncé
Crazy in Love|Beyoncé
Party in the U.S.A.|Miley Cyrus
Wrecking Ball|Miley Cyrus
Flowers|Miley Cyrus
Baby|Justin Bieber
Sorry|Justin Bieber
Love Yourself|Justin Bieber
Stay|The Kid LAROI & Justin Bieber
What Makes You Beautiful|One Direction
Story of My Life|One Direction
Night Changes|One Direction
As It Was|Harry Styles
Watermelon Sugar|Harry Styles
Bad Guy|Billie Eilish
Birds of a Feather|Billie Eilish
What Was I Made For?|Billie Eilish
Drivers License|Olivia Rodrigo
Good 4 U|Olivia Rodrigo
Thank U, Next|Ariana Grande
7 Rings|Ariana Grande
We Can't Be Friends|Ariana Grande
New Rules|Dua Lipa
Levitating|Dua Lipa
Espresso|Sabrina Carpenter
Please Please Please|Sabrina Carpenter
Blinding Lights|The Weeknd
Save Your Tears|The Weeknd
Pink Pony Club|Chappell Roan
Call Me Maybe|Carly Rae Jepsen
Gangnam Style|PSY
Dynamite|BTS
Butter|BTS
How You Like That|BLACKPINK
Pink Venom|BLACKPINK
Super Shy|NewJeans
Golden|HUNTR/X, KPop Demon Hunters
Sorry, Sorry|Super Junior
Nobody|Wonder Girls
Gee|Girls' Generation
Cupid|FIFTY FIFTY
Total Eclipse of the Heart|Bonnie Tyler
Take Me Home, Country Roads|John Denver
Can't Help Falling in Love|Elvis Presley
My Way|Frank Sinatra
Fly Me to the Moon|Frank Sinatra
What a Wonderful World|Louis Armstrong
Three Little Birds|Bob Marley
Don't Worry, Be Happy|Bobby McFerrin
Careless Whisper|George Michael
Last Christmas|Wham!
Never Gonna Give You Up|Rick Astley
Girls Just Want to Have Fun|Cyndi Lauper
Eye of the Tiger|Survivor
The Final Countdown|Europe
Sweet Caroline|Neil Diamond
Mr. Brightside|The Killers
Unwritten|Natasha Bedingfield
Complicated|Avril Lavigne
Girlfriend|Avril Lavigne
In the End|Linkin Park
Numb|Linkin Park
Boulevard of Broken Dreams|Green Day
Welcome to the Black Parade|My Chemical Romance
Creep|Radiohead
Zombie|The Cranberries
I'm Yours|Jason Mraz
Counting Stars|OneRepublic
Believer|Imagine Dragons
Radioactive|Imagine Dragons
Someone You Loved|Lewis Capaldi
Let Her Go|Passenger
All of Me|John Legend
Stay with Me|Sam Smith
Happy|Pharrell Williams
I Gotta Feeling|Black Eyed Peas
Where Is the Love?|Black Eyed Peas
A Thousand Years|Christina Perri
A Thousand Miles|Vanessa Carlton
Despacito|Luis Fonsi & Daddy Yankee
Havana|Camila Cabello
Señorita|Shawn Mendes & Camila Cabello
See You Again|Wiz Khalifa & Charlie Puth
Attention|Charlie Puth
Dance Monkey|Tones and I
Paint My Love|Michael Learns to Rock
25 Minutes|Michael Learns to Rock
(Everything I Do) I Do It for You|Bryan Adams
Pretty Boy|M2M
One Love|Blue
Kokoro no Tomo|Mayumi Itsuwa
Kuch Kuch Hota Hai|Bollywood film song
Let It Go|Frozen
Do You Want to Build a Snowman?|Frozen
A Whole New World|Aladdin
Hakuna Matata|The Lion King
Under the Sea|The Little Mermaid
How Far I'll Go|Moana
We Don't Talk About Bruno|Encanto
You've Got a Friend in Me|Toy Story
Defying Gravity|Wicked
A Million Dreams|The Greatest Showman
City of Stars|La La Land
Do-Re-Mi|The Sound of Music
Summer Nights|Grease
Angels|Robbie Williams
Valerie|Amy Winehouse & Mark Ronson
I'm Gonna Be (500 Miles)|The Proclaimers
You'll Never Walk Alone|Gerry & The Pacemakers
Baby Shark|Pinkfong
Happy Birthday|Everybody, once a year
Twinkle Twinkle Little Star|Nursery rhyme
London Bridge Is Falling Down|Nursery rhyme
Jingle Bells|Christmas song
Silent Night|Christmas carol
We Wish You a Merry Christmas|Christmas carol
Feliz Navidad|José Feliciano
Santa Tell Me|Ariana Grande
Auld Lang Syne|Traditional, Scotland`) },
{ id: "star", g: "Pop", e: "🌟", n: "Famous people", d: "Beyoncé, Habibie, Ramsay", c: W(`Albert Einstein, Beyoncé, Cristiano Ronaldo, Taylor Swift, Charlie Chaplin, Leonardo da Vinci, Cleopatra, David Beckham, Michael Jackson, Lady Gaga, Elvis Presley, William Shakespeare, The Rock, Jackie Chan, Lionel Messi, Adele, King Charles, Queen Elizabeth, B. J. Habibie, Kartini, Soekarno, Raisa, Agnez Mo, Iko Uwais, Raditya Dika, Najwa Shihab, Rhoma Irama, Gordon Ramsay, Oprah Winfrey, Frida Kahlo, Pablo Picasso, Harry Styles, Rihanna, Usain Bolt, Serena Williams, Marilyn Monroe, Emma Watson, Keanu Reeves, Zaha Hadid, Bruce Lee, Vincent van Gogh, Nelson Mandela, Isaac Newton, Marie Curie, Charles Darwin, Stephen Hawking, Galileo Galilei, Nikola Tesla, Alexander Graham Bell, Neil Armstrong, Sigmund Freud, Karl Marx, Socrates, Julius Caesar, Napoleon Bonaparte, Joan of Arc, Queen Victoria, Henry VIII, Princess Diana, Kate Middleton, Winston Churchill, Mahatma Gandhi, Martin Luther King Jr., Mother Teresa, Florence Nightingale, Barack Obama, Abraham Lincoln, Malala Yousafzai, Greta Thunberg, David Attenborough, Steve Jobs, Bill Gates, Mark Zuckerberg, Elon Musk, Walt Disney, Coco Chanel, Karl Lagerfeld, Michelangelo, Claude Monet, Salvador Dalí, Andy Warhol, Yayoi Kusama, Banksy, Antoni Gaudí, Le Corbusier, Frank Lloyd Wright, Y. B. Mangunwijaya, Mozart, Beethoven, Freddie Mercury, David Bowie, John Lennon, Bob Marley, Madonna, Whitney Houston, Mariah Carey, Celine Dion, Elton John, Ed Sheeran, Bruno Mars, Justin Bieber, Billie Eilish, Ariana Grande, Dua Lipa, Katy Perry, Britney Spears, Eminem, Snoop Dogg, PSY|Singer, Jungkook|BTS, Lisa|BLACKPINK, Tom Cruise, Leonardo DiCaprio, Brad Pitt, Angelina Jolie, Tom Hanks, Will Smith, Johnny Depp, Robert Downey Jr., Chris Hemsworth, Tom Holland, Zendaya, Timothée Chalamet, Margot Robbie, Daniel Radcliffe, Benedict Cumberbatch, Hugh Grant, Judi Dench, Rowan Atkinson, Jim Carrey, Audrey Hepburn, Arnold Schwarzenegger, Jet Li, Song Joong-ki, Shah Rukh Khan, J. K. Rowling, Jane Austen, Charles Dickens, Agatha Christie, Haruki Murakami, Pramoedya Ananta Toer, Chairil Anwar, Edward Said, Muhammad Ali, Mike Tyson, Michael Jordan, Roger Federer, Rafael Nadal, Tiger Woods, Lewis Hamilton, Kylian Mbappé, Neymar, Mohamed Salah, Zinedine Zidane, Pelé|Football, Diego Maradona, Susi Susanti, Taufik Hidayat, Greysia Polii, Kim Kardashian, Paris Hilton, Jamie Oliver, Marie Kondo, Simon Cowell, MrBeast, Mohammad Hatta, Cut Nyak Dien, Pangeran Diponegoro, Ki Hajar Dewantara, Gajah Mada, Gus Dur, Susi Pudjiastuti, Iwan Fals, Chrisye, Didi Kempot, Tulus|Singer, Isyana Sarasvati, Bunga Citra Lestari, Nicholas Saputra, Dian Sastrowardoyo, Reza Rahadian, Christine Hakim, Joko Anwar, Deddy Corbuzier, Inul Daratista, Rich Brian, NIKI|Singer, Anggun`) },
{ id: "hero", g: "Pop", e: "🦸", n: "Characters", d: "Yoda, Doraemon, Dracula", c: W(`Superman, Cinderella, Batman, Pikachu, Mickey Mouse, Snow White, Dracula, Frankenstein's monster, Sherlock Holmes, Peter Pan, Doraemon, SpongeBob, Winnie-the-Pooh, Hello Kitty, Super Mario, Darth Vader, Elsa, The Hulk, Wonder Woman, Naruto, Robin Hood, Pinocchio, Gollum, Yoda, The Joker, Gatotkaca, Malin Kundang, Si Kancil, Sonic, Aladdin, Rapunzel, Captain America, Bugs Bunny, The Little Mermaid, Zombie, Wednesday Addams, Homer Simpson, Tooth fairy, Totoro, Willy Wonka, Spider-Man, Iron Man, Thor, Loki, Black Widow, Doctor Strange, Black Panther, Wolverine, Deadpool, Groot, Thanos, Catwoman, Harley Quinn, Aquaman, The Flash, Robin|Batman, Luke Skywalker, Princess Leia, Chewbacca, R2-D2, Baby Yoda, Harry Potter, Hermione Granger, Ron Weasley, Dumbledore, Voldemort, Hagrid, Dobby, Severus Snape, Gandalf, Frodo, Legolas, Katniss Everdeen, Jack Sparrow, Indiana Jones, James Bond, Forrest Gump, E.T., King Kong, Godzilla, Terminator, Mr Bean, Paddington Bear, Peter Rabbit, Peppa Pig, Bluey, Thomas the Tank Engine, Postman Pat, Bob the Builder, Dora the Explorer, Barney the Dinosaur, Elmo, Cookie Monster, Big Bird, Kermit the Frog, Miss Piggy, Minnie Mouse, Donald Duck, Goofy|Disney, Pluto|Mickey Mouse's dog, Tom|Tom and Jerry, Jerry|Tom and Jerry, Tweety, Scooby-Doo, Garfield, Snoopy, Charlie Brown, Popeye, The Pink Panther, Bart Simpson, Patrick Star, Squidward, Mr. Krabs, Shrek, Donkey|Shrek, Puss in Boots, Fiona|Shrek, Woody|Toy Story, Buzz Lightyear, Nemo, Dory, Simba, Timon, Pumbaa, Olaf, Anna|Frozen, Moana, Maui|Moana, Mulan, Belle|Beauty and the Beast, The Beast|Beauty and the Beast, Sleeping Beauty, Maleficent, Ursula|The Little Mermaid, Genie|Aladdin, Jafar|Aladdin, Captain Hook, Tinker Bell, Mary Poppins, Cruella de Vil, Baloo, Stitch|Lilo & Stitch, Baymax, WALL-E, A Minion, Gru|Despicable Me, Po the Panda, Nobita|Doraemon, Shizuka|Doraemon, Giant|Doraemon, Suneo|Doraemon, Shin-chan, Detective Conan, Luffy, Goku, Sailor Moon, Ash Ketchum, Tamagotchi, Kirby, Luigi, Princess Peach, Bowser, Donkey Kong, Pac-Man, Lara Croft, Barbie, Ken|Barbie, Humpty Dumpty, Little Red Riding Hood, The Big Bad Wolf, Goldilocks, The Three Little Pigs, Hansel and Gretel, The Gingerbread Man, The Tortoise and the Hare, Jack and the Beanstalk, Medusa, Zeus, Hercules, Poseidon, Cupid, King Arthur, Merlin, Mermaid, Vampire, Werewolf, Mummy, Witch, Fairy godmother, Genderuwo, Tuyul, Nyi Roro Kidul, Sangkuriang, Dayang Sumbi, Timun Mas, Bawang Merah Bawang Putih, Lutung Kasarung, Roro Jonggrang, Arjuna|Wayang, Bima|Wayang, Srikandi|Wayang, Hanoman|Wayang, Semar|Wayang, Petruk|Wayang, Si Unyil, Pak Raden, Si Komo, Si Pitung, Wiro Sableng, Upin and Ipin, Gundala, Dilan, Si Doel, The Grinch, Father Christmas, Bu Tejo`) },
{ id: "world", g: "Pop", e: "🌍", n: "Places", d: "Egypt, Venice, the Moon", c: W(`Paris, Egypt, Japan, New York, Antarctica, Venice, Bali, Australia, The Great Wall of China, Mount Everest, The Moon, Brazil, Dubai, Eiffel Tower, Statue of Liberty, Taj Mahal, Niagara Falls, Amsterdam, Hawaii, Sahara Desert, Mexico, Iceland, India, Leaning Tower of Pisa, Hollywood, Istanbul, Hong Kong, Switzerland, Borobudur, Jakarta, Yogyakarta, Singapore, Stonehenge, Machu Picchu, Las Vegas, Bermuda Triangle, North Pole, Amazon rainforest, Spain, Scotland, London, Rome, Barcelona, Madrid, Lisbon, Berlin, Munich, Vienna, Prague, Budapest, Athens, Santorini, Brussels, Copenhagen, Stockholm, Oslo, Helsinki, Dublin, Moscow, Cairo, Marrakesh, Cape Town, Nairobi, Madagascar, Mecca, Jerusalem, Petra, Delhi, Mumbai, Kathmandu, The Maldives, Sri Lanka, Bangkok, Phuket, Kuala Lumpur, Hanoi, Angkor Wat, Manila, Beijing, Shanghai, Taipei, Seoul, Tokyo, Kyoto, Osaka, Mount Fuji, Sydney Opera House, Great Barrier Reef, New Zealand, Fiji, Los Angeles, San Francisco, Golden Gate Bridge, Chicago, Miami, Washington, The White House, Times Square, Central Park, Grand Canyon, Disneyland, Toronto, Alaska, Greenland, Cuba, Jamaica, Rio de Janeiro, Christ the Redeemer, Buenos Aires, Patagonia, Easter Island, Galápagos Islands, South Pole, Siberia, The Alps, The Himalayas, Mount Kilimanjaro, Dead Sea, Mediterranean Sea, Pacific Ocean, River Nile, Suez Canal, Panama Canal, The Pyramids, The Colosseum, The Vatican, The Louvre, Notre-Dame, Arc de Triomphe, Palace of Versailles, Sagrada Família, The Acropolis, The Berlin Wall, Red Square, Hagia Sophia, The Forbidden City, Burj Khalifa, Marina Bay Sands, Petronas Towers, Pompeii, Atlantis, Area 51, Mars, The Sun, Outer space, International Space Station, France, Germany, Italy, Greece, Netherlands, Belgium, Norway, Sweden, Finland, Poland, Portugal, Ireland, Turkey, Russia, China, South Korea, Thailand, Vietnam, Malaysia, Philippines, Saudi Arabia, South Africa, Kenya, Morocco, Nigeria, Canada, Argentina, Peru, Chile, Colombia, Surabaya, Bandung, Semarang, Medan, Makassar, Lombok, Labuan Bajo, Sumba, Lake Toba, Mount Bromo, Prambanan, Malioboro, Monas, Raja Ampat, Papua, Kalimantan, Delft, Rotterdam, Oxford, Cambridge, Liverpool, Manchester, Bath, Brighton, Cornwall, Glasgow, Edinburgh, Airport, Desert island, Haunted house`) },
{ id: "london", g: "Our world", e: "☂️", n: "London", d: "Night bus, Pret, pigeons", c: W(`Big Ben, Oyster card, Double-decker bus, Mind the gap, London Eye, Buckingham Palace, Tower Bridge, Platform 9¾, The Shard, Black cab, Winter Wonderland, Camden Market, Night bus, Pret, Meal deal, Fox in the garden, Lime bike, Rush hour, Afternoon tea, King's Guard, Abbey Road, Paddington Bear, Hyde Park, Harrods, Sherlock Holmes, Wembley, Busker, Pigeon, Escalator, River Thames, Estate agent, Primark, West End musical, Phone box, Heathrow, Notting Hill, Queueing, Greggs, Sky Garden, Mouse on the Tube, Trafalgar Square, Piccadilly Circus, Leicester Square, Covent Garden, Oxford Street, Regent Street, Carnaby Street, Portobello Road, Brick Lane, Borough Market, Greenwich, Canary Wharf, Brixton, Shoreditch, Soho, Chinatown, King's Cross, St Pancras, Paddington Station, Victoria Station, Waterloo, Liverpool Street, Baker Street, Bank station, Elizabeth line, Central line, Northern line, Overground, DLR, Thameslink, Replacement bus service, Tube strike, Signal failure, Tube map, Priority seat, Ticket barrier, Lost property office, Tube busker, Stand on the right, Evening Standard, Boris bike, Uber, Thames Clipper, Cable car, Tower of London, Beefeater, Crown Jewels, Westminster Abbey, St Paul's Cathedral, Houses of Parliament, 10 Downing Street, British Museum, Natural History Museum, V&A, Science Museum, Tate Modern, National Gallery, Barbican, Southbank Centre, Royal Albert Hall, Shakespeare's Globe, The Gherkin, The Walkie-Talkie, Battersea Power Station, Millennium Bridge, London Bridge, The Mall, Changing of the Guard, Kew Gardens, Regent's Park, Hampstead Heath, Richmond Park, Primrose Hill, Greenwich Park, London Zoo, Regent's Canal, Narrowboat, SOAS, UCL, The Bartlett, British Library, Senate House, Student halls, Flatmate, Council tax, Damp and mould, Mouse trap, Radiator that won't work, Tiny kitchen, Rent, Tesco, Sainsbury's, Waitrose, Lidl, Aldi, M&S, Boots, Superdrug, IKEA, Uniqlo, Selfridges, Liberty, Hamleys, Fortnum & Mason, Charity shop, Car boot sale, Nando's, Wagamama, Itsu, Dishoom, Five Guys, Costa, Gail's, Greggs sausage roll, Clubcard, Self-checkout, Yellow sticker, Carrier bag, Umbrella in the wind, Drizzle, Heatwave without air con, Sunset at 4 pm, Red post box, Zebra crossing, Look right, Queue jumper, Small talk about weather, Saying sorry for no reason, Cuppa, Builder's tea, Sunday roast, Bank holiday, Notting Hill Carnival, New Year's fireworks, Christmas lights, London Marathon, Wimbledon, Arsenal, Chelsea, Tottenham, West Ham, The Lion King musical, Matilda the Musical, Phantom of the Opera, Banksy, David Bowie, Dog in a pushchair, Swans in the park, Parakeets, Squirrel stealing food, House party, Heathrow Express, Stansted at 4 am`) },
{ id: "nusa", g: "Our world", e: "🇮🇩", n: "Nusantara", d: "Pocong, angkot, tahu bulat", c: W(`Ojek, Rendang, Bakso, Dangdut, Batik, Angklung, Mudik, Becak, Sambal, Warung, Kerupuk, Pocong, Sinetron, Gamelan, Kopi tubruk, Komodo, Borobudur, Nasi Padang, Wayang, Kuntilanak, Indomie, Tukang parkir, Panjat pinang, Kondangan, Arisan, Ondel-ondel, Monas, Angkot, Kerokan, Ketupat, Silat, Congklak, Martabak, Siskamling, Tahu bulat, Sate, Raja Ampat, Gobak sodor, Cicak, Tolak Angin, Upacara bendera, Layangan, Bajaj, Bemo, Delman, Andong, Kopaja, TransJakarta, KRL, Kereta ekonomi, Macet, Polisi tidur, Pak Ogah, Tukang sayur, Tukang bakso, Tukang tahu bulat, Tukang parkir liar, Abang-abang siomay, Mbok jamu, Jamu, Pecel lele, Ayam geprek, Mie ayam, Soto, Rawon, Gudeg, Pempek, Papeda, Ayam betutu, Nasi uduk, Nasi kuning, Tumpeng, Nasi bungkus, Es teh manis, Es campur, Es doger, Cilok, Cireng, Seblak, Batagor, Siomay, Klepon, Onde-onde, Lemper, Kue lapis, Putu, Serabi, Dodol, Bakpia, Rempeyek, Emping, Terasi, Petai, Jengkol, Tempe orek, Kecap manis, Saus sambal sachet, Teh botol, Kopi sachet, Extra Joss, Minyak kayu putih, Minyak telon, Balsem, Koyo, Pijat, Amplop kondangan, Organ tunggal, Tenda biru, Pengantin, Siraman, Selametan, Tahlilan, Halal bihalal, Lebaran, THR, Baju Lebaran, Bedug, Ngabuburit, Takjil, Sahur, Takbiran, Kurban, Nyepi, Ogoh-ogoh, Ngaben, Sekaten, Grebeg, Karapan sapi, Pasola, Kain tenun, Rumah adat, Rumah Gadang, Joglo, Tongkonan, Honai, Keris, Mandau, Blangkon, Peci, Sarung, Kebaya, Daster, Sandal jepit, Sandal hotel, Wayang golek, Reog Ponorogo, Kuda lumpang, Barongan, Tari Saman, Tari Kecak, Jaipongan, Tari piring, Sasando, Kolintang, Kendang, Suling, Dangdut koplo, Saweran, Keroncong, Karaoke keluarga, Ronda malam, Pos ronda, Pak RT, Ibu-ibu PKK, Arisan keluarga, Kerja bakti, Gotong royong, Lomba 17-an, Balap karung, Makan kerupuk, Tarik tambang, Bendera merah putih, Paskibra, Pramuka, Senam pagi, Senam SKJ, Upacara Senin, MOS, Bolos sekolah, Contekan, Warnet, Wartel, Fotokopian, Kos-kosan, Ibu kos, Warteg, Burjo, Angkringan, Pasar malam, Kora-kora, Odong-odong, Layar tancap, Kelereng, Gasing, Bekel, Lompat tali, Petak umpet, Engklek, Tamiya, Gambar umbul, Tazos, Gundu, Ketapel, Egrang, Sundel bolong, Genderuwo, Tuyul, Leak, Dukun, Pawang hujan, Kerasukan, Keris pusaka, Gerhana, Gunung meletus, Banjir, Bromo, Danau Toba, Candi Prambanan, Malioboro, Tugu Jogja, Kota Tua, Taman Mini, Dufan, Ancol, Puncak, Tol Cipali, Rest area, Sawah, Kerbau, Ayam jago, Tokek, Nyamuk demam berdarah, Obat nyamuk bakar, Gayung, Bak mandi, Guling, Ember, Kipas angin, Setrikaan, Rice cooker, Galon, Tabung gas melon, Mati lampu, Token listrik, Gosip tetangga, Sinetron azab, Kuis, Undian sabun, Bungkus Indomie, Stiker di angkot, Tolak bala`) },
{ id: "scot", g: "Our world", e: "🦄", n: "Scotland", d: "Kilts, Nessie, horizontal rain", c: W(`Bagpipes, Haggis, Kilt, Loch Ness Monster, Edinburgh Castle, Ghost tour, Highland cow, Ceilidh, Shortbread, Arthur's Seat, Tartan, Seagull, Unicorn, Irn-Bru, Traffic cone, Golf, Sheep, Hogmanay, Thistle, Caber toss, Cobblestones, Greyfriars Bobby, Porridge, Strong wind, Isle of Skye, Royal Mile, Sword, Knitting, Harry Potter, Braveheart, Deep-fried Mars bar, Puffin, Midges, Robert Burns, Glasgow Subway, Raincoat, Christmas market, Castle ghost, Auld Lang Syne, Sleeper train, Glasgow, Edinburgh, Aberdeen, Inverness, Dundee, St Andrews, Stirling Castle, Loch Lomond, Ben Nevis, Glencoe, Cairngorms, Isle of Mull, Orkney, Shetland, Outer Hebrides, West Highland Way, Glenfinnan Viaduct, The Hogwarts Express, Forth Bridge, Eilean Donan Castle, Hadrian's Wall, Calton Hill, Princes Street, Grassmarket, Victoria Street, The Scott Monument, Holyrood Palace, Dean Village, Camera Obscura, One O'Clock Gun, Edinburgh Fringe, Edinburgh Tattoo, Greyfriars Kirkyard, Mary King's Close, The Elephant House, Diagon Alley, Buchanan Street, George Square, Duke of Wellington statue, Kelvingrove, The Barras market, Charles Rennie Mackintosh, Glasgow School of Art, Glasgow Cathedral, Necropolis, Celtic, Rangers, Shetland pony, Border collie, Highland pony, Red squirrel, Golden eagle, Stag, Salmon, Seal, Otter, Capercaillie, Midge net, Wild camping, Bothy, Croft, Peat bog, Heather, Pine forest, Loch, Glen, Fog, Drizzle, Horizontal rain, Four seasons in one day, Northern Lights, Midwinter darkness, Sunset at half past three, Neeps and tatties, Cullen skink, Black pudding, Square sausage, Tablet, Tunnock's Teacake, Tunnock's Caramel Wafer, Cranachan, Oatcakes, Scotch pie, Scotch egg, Scottish salmon, Fish supper, Battered pizza, Tattie scone, Clootie dumpling, Sporran, Clan chief, Fiddle, Accordion, Highland dancing, Highland Games, Throwing the hammer, Tug of war, Curling, Shinty, Burns Night, Address to a Haggis, Torchlight procession, First-footing, Saltire flag, Mary Queen of Scots, William Wallace, Robert the Bruce, Bonnie Prince Charlie, Macbeth, Sean Connery, Ewan McGregor, David Tennant, Andy Murray, Lewis Capaldi, Annie Lennox, Susan Boyle, Billy Connolly, Sherlock Holmes's author, Dolly the Sheep, Penicillin, The telephone, Outlander, Balamory, Trainspotting, Shrek's accent, Groundskeeper Willie, Wee, Aye, Och aye the noo, Lassie, Bonnie, Ceilidh band, Scottish banknote, Ferry, Cable knit jumper, Harris Tweed, Tartan blanket, Kilt in the wind, Bagpiper on the street, Tour bus, Stone circle, Standing stones, Ruined castle, Secret passage, Dungeon, Haunted hotel, Fairy Pools, Kelpies, Selkie`) },
{ id: "winter", g: "Our world", e: "❄️", n: "Christmas and winter", d: "Tinsel, icicles, countdowns", c: W(`Snowman, Santa Claus, Reindeer, Christmas tree, Snowball fight, Gingerbread man, Christmas cracker, Sledge, Ice skating, Hot chocolate, Fireplace, Advent calendar, Elf, Candy cane, Stocking, Turkey, Fairy lights, Secret Santa, Christmas jumper, Frosty windscreen, Scarf, Gloves, Avalanche, Penguin, Igloo, Skiing, Frozen pond, Carol singers, Wrapping paper, Angel, Boxing Day sale, New Year's resolution, Fireworks, Countdown, Hot water bottle, Shivering, Slipping on ice, Brussels sprouts, Tinsel, Icicle, Rudolph, Mrs Claus, North Pole, Santa's sleigh, Santa's sack, Chimney, Naughty list, Letter to Santa, Christmas Eve, Christmas morning, Boxing Day, New Year's Eve, Midnight, Christmas dinner, Roast potatoes, Stuffing, Gravy, Pigs in blankets, Cranberry sauce, Christmas pudding, Mince pie, Yule log, Panettone, Stollen, Gingerbread house, Chocolate coins, Chocolate orange, Quality Street, Eggnog, Chestnuts, Clementine, Bread sauce, Food coma, Leftover turkey sandwich, Paper crown, Bad cracker joke, Party popper, Party hat, Mistletoe, Holly, Wreath, Bauble, Star on the tree, Christmas card, Gift bag, Gift receipt, Unwanted present, Socks as a present, Last-minute shopping, Christmas playlist, Mariah Carey, The Nutcracker, Nativity play, Three wise men, Shepherd, Church bells, Candlelight, Pantomime, Home Alone, The Grinch, Elf on the Shelf, Frosty the Snowman, Jack Frost, Snow angel, Snowflake, Blizzard, Black ice, Snow shovel, Snow day, Snowboard, Ski lift, Ski jacket, Husky sled, Snow globe, Ice skates, Falling over on the ice, Ice sculpture, Ice rink, Winter Wonderland, Ferris wheel, Hot dog stand, Churros, Hot apple juice, Hot chocolate with marshmallows, Bobble hat, Ear muffs, Mittens, Thermal socks, Long johns, Puffer jacket, Snow boots, Wool blanket, Hand warmer, Chapped lips, Runny nose, Red nose, Sneezing, Cough sweets, Tissues, Cold toes, Visible breath, Foggy glasses, Heating bill, Electric blanket, Log cabin, Polar bear, Robin|Bird, Snowy owl, Arctic fox, Hibernating, Bear in a cave, Northern Lights, Long night, Dark at four o'clock, Ice cube, Frozen lake, Snowplough, Cancelled train, Delayed flight, Traffic jam home, Family photo, Matching pyjamas, Charades, Board game argument, Karaoke at home, Nap after lunch, King's speech, Jools Holland, Auld Lang Syne, Midnight fireworks, Gym membership in January, January sales, Diet in January, Advent candle, Christmas market, Christmas lights, Tangled lights, Pine needles on the floor`) },
{ id: "campus", g: "Our world", e: "🎓", n: "Campus and office", d: "Deadlines, printers, free pizza", c: W(`Deadline, PowerPoint, Group project, Professor, Library, Free pizza, Stapler, Whiteboard, Exam, Graduation, Coffee machine, Printer jam, Video call, Lecture, Plagiarism, Highlighter, Backpack, Sticky note, Office chair, Photocopier, Scholarship, Group photo, Lanyard, Presentation, Microscope, Keyboard, All-nighter, Bibliography, Dissertation, Boss, Intern, Fire drill, Locker, Detention, Calculator, Glue stick, School bus, Lost property, Essay, Canteen, Lecturer, Supervisor, Classmate, Freshers' week, Student card, Student discount, Timetable, Seminar, Workshop, Studio crit, Design review, Model making, Craft knife, Cutting mat, Drawing board, Tracing paper, Floor plan, Portfolio, Sketchbook, Laser cutter, 3D printer, Render crash, Library fine, Library card, Quiet zone, Overdue book, Second-hand book, Footnote, Literature review, Research question, Ethics form, Fieldwork, Interview, Voice recorder, Transcript, Focus group, Survey, Spreadsheet, Pie chart, Bar chart, Conference, Poster presentation, Name badge, Keynote speaker, Question from the audience, More of a comment than a question, Viva, PhD thesis, Upgrade exam, Graduation gown, Graduation cap, Certificate, Yearbook, Reunion, Exam hall, Invigilator, Multiple choice, Essay question, Mind blank, Cheat sheet, Pop quiz, Resit, Extension request, Late submission, Turnitin, Word count, Page numbers, Corrupted file, Wi-Fi down, Low battery, Forgotten password, Software update, USB stick, Hard drive, Projector, HDMI cable, Laser pointer, Whiteboard marker, Chalk, Blackboard, Flip chart, Post-it wall, Mind map, To-do list, Diary, Alarm clock, Snooze button, Instant coffee, Vending machine, Meal prep, Microwave queue, Fridge thief, Birthday cake in the office, Free lunch, Tea break, Lunch break, Water cooler, Small talk, Open-plan office, Hot desk, Meeting room, Meeting that could be an email, You're on mute, Frozen screen, Virtual background, Screen sharing, Reply all, Out of office, Inbox zero, Spam email, Job interview, CV, Cover letter, LinkedIn, First day at work, Uniform, Payslip, Promotion, Pay rise, Coffee run, Working from home, Overtime, Business trip, Team building, Trust fall, Secret Santa, Leaving party, Retirement, Paper jam, Shredder, Filing cabinet, Hole punch, Paper clip, Ballpoint pen, Pencil sharpener, Rubber, Ruler, Correction tape, Compass, Protractor, Bunsen burner, Test tube, Skeleton in the classroom, Globe, Periodic table, School bell, Assembly, Homework, Show and tell, PE kit, Playground, Swings, Head boy, School trip, Packed lunch, School photo, Lollipop lady, Supply teacher, Gap year, Study abroad, Student loan, Laundry room, Fire alarm at 3 am, Noisy flatmate, Group chat, Nap in the library`) }
];

/* ================= WEREWOLF: the same game in different places =================
   who: what each role is called here, with one line for the secret card (the wolves also get a plural). {x} is a player's name. */
const wolf = [
{ id: "glen", e: "🏔️", n: "A Highland village", d: "Snow, one inn, footprints",
  who: { wolf: ["Werewolf", "One of the villagers is dinner. Agree on who, without a sound.", "Werewolves"], seer: ["Seer", "You have the second sight. Each night, learn the truth about one person."], doc: ["Healer", "Each night, keep one person safe. Not the same one twice in a row."], hunt: ["Gamekeeper", "If you go, you take somebody with you."], vill: ["Villager", "No powers, only instincts. Find the wolf before it finds you."] },
  intro: "Snow has closed the only road into the glen. There is one inn, a handful of crofts, and more footprints outside than there should be. Somebody here is not what they say they are.",
  gone: L(`
{x} went out to check on the sheep. The sheep are fine.
They found {x}'s lantern by the loch, still warm.
{x} left the inn last night and never reached the next door.
One boot, one scarf and a very quiet morning. It was {x}.
The bagpipes stopped halfway through the tune. {x} was playing.
{x} said the howling was only the wind. It was not.`), safe: L(`
Scratches on one door, and the healer asleep in a chair beside it. Nobody is missing.
Something circled the village all night and went away hungry.
The snow is full of tracks. They stop at the healer's lamp.`),
  win: "The howling has stopped. The road is open again, and the kettle is on.", lose: "By spring the snow melts. There is nobody left to notice, except one very well-fed neighbour." },
{ id: "kampung", e: "🌙", n: "Kampung at night", d: "Ronda, banana trees, lights out",
  who: { wolf: ["Siluman", "You look like warga by day. Tonight, agree on who disappears.", "The siluman"], seer: ["Orang pintar", "People come to you for answers. Each night, learn the truth about one person."], doc: ["Mantri", "Each night, look after one person. Not the same one twice in a row."], hunt: ["Hansip", "If you go, you take somebody with you."], vill: ["Warga", "No powers, only gossip. Find the siluman."] },
  intro: "The electricity is out, the ronda post is empty, and nobody is hitting the kentongan. One of the warga isn't warga at all.",
  gone: L(`
{x} went to buy mosquito coils. The warung never saw them.
{x}'s sandals are still outside the door. {x} is not behind it.
The Indomie was still hot. {x} was gone.
{x} answered when something called from the banana trees.
{x} said they weren't afraid of the dark. Nobody had asked.
The cats know what happened to {x}. The cats aren't telling.`), safe: L(`
The mantri sat up all night with a thermos of coffee. Everyone woke up.
Something knocked three times. Nobody answered. Well done, everyone.
There are strange prints around one house, and a very tired mantri.`),
  win: "The lights come back on. Somebody fries bakwan for the whole RT.", lose: "The kampung is quiet now. Too quiet. The warung has closed for good." },
{ id: "tube", e: "🚇", n: "The last Tube home", d: "00:31, flickering lights",
  who: { wolf: ["Night rider", "You never tapped in. Agree on who doesn't get off this train.", "Night riders"], seer: ["Station controller", "You can see the cameras. Each night, learn the truth about one person."], doc: ["Off-duty nurse", "Each night, look after one person. Not the same one twice in a row."], hunt: ["Ticket inspector", "If you go, you take somebody with you."], vill: ["Passenger", "You only wanted to go home. Work out who doesn't belong."] },
  intro: "It is 00:31. The last train has stopped between two stations and the lights keep flickering. The driver says it's a signal failure. The driver doesn't sound sure.",
  gone: L(`
The lights came back. {x}'s seat was empty, and still warm.
{x} moved right down inside the carriage. Too far down.
{x} forgot to mind the gap. The gap did not forget {x}.
They found {x}'s Oyster card. Tapped in, never tapped out.
{x} went to ask the driver. There was no driver.
{x} saw it and said it. It was not sorted.`), safe: L(`
The nurse had a blanket, a biscuit and very good timing. Everybody's still here.
The lights flickered, somebody screamed, and it was only a mouse.
The doors opened on an empty platform and closed again. Nobody got off.`),
  win: "The train moves. \"We apologise for the inconvenience,\" says the driver, and means it.", lose: "The train pulls into the depot, empty. Tomorrow it runs again from 05:30." },
{ id: "library", e: "📚", n: "The library at 3 am", d: "Six floors, one deadline",
  who: { wolf: ["Page-eater", "The footnotes weren't enough. Agree on who you eat next.", "Page-eaters"], seer: ["Librarian", "You know who borrowed what. Each night, learn the truth about one person."], doc: ["Barista", "Coffee saves lives. Each night, save one. Not the same one twice in a row."], hunt: ["Security guard", "If you go, you take somebody with you."], vill: ["Student", "Your deadline is at nine. Survive until then."] },
  intro: "Six floors of books, one vending machine, and a deadline at nine. The lights go off row by row. Something has been eating the footnotes, and it is still hungry.",
  gone: L(`
{x}'s laptop is still open. The last word is "aaaaaa".
{x} went down to the rolling stacks. The stacks rolled.
{x}'s coffee is cold and the chair is still spinning.
{x} asked for an extension. It was not granted.
They found {x}'s references. Only the references.
{x} said "shh" to the wrong thing.`), safe: L(`
A double espresso arrived at exactly the right moment. Everyone made it.
Teeth marks on a dictionary, but no students harmed.
Something breathed behind the shelves. The barista breathed back.`),
  win: "The sun comes up, the essays go in, and nobody ever speaks of it again.", lose: "The library opens at nine, as usual. All the chairs are empty, and one book is very, very full." },
{ id: "market", e: "🎡", n: "The Christmas market", d: "Churros, one bad elf",
  who: { wolf: ["Bad elf", "You don't work for Santa. Agree on who gets wrapped tonight.", "Bad elves"], seer: ["Fortune teller", "Your tent has a queue. Each night, learn the truth about one person."], doc: ["Hot chocolate seller", "Each night, keep one person warm. Not the same one twice in a row."], hunt: ["Reindeer keeper", "If you go, you take somebody with you."], vill: ["Shopper", "You came for the lights. Find the bad elf."] },
  intro: "Forty wooden huts, one big wheel, and a brass band that only knows one song. When the lights go out, somebody in a pointy hat is not working for Santa.",
  gone: L(`
{x} queued for churros. The queue moved. {x} didn't.
{x} got on the big wheel. The seat came back empty.
They found {x} gift-wrapped. Terrible news, lovely bow.
The brass band played on. {x} did not.
There is a new figure in the snow globe. It looks a lot like {x}.
{x} asked for a photo with the wrong elf.`), safe: L(`
Someone was handed a very hot chocolate at just the right time. Everyone is here.
A lot of ribbon was found on the ice. Nobody was in it.
The big wheel stopped, creaked, and brought everybody back down.`),
  win: "The lights come on, the band learns a second song, and it starts to snow.", lose: "The market closes. The elf counts the presents. There are exactly as many as there were shoppers." },
{ id: "kos", e: "🧊", n: "The kos-kosan", d: "One fridge, too many labels",
  who: { wolf: ["Fridge thief", "The leftovers ran out. Agree on which tenant is next.", "Fridge thieves"], seer: ["Ibu kos", "You see everything from your window. Each night, learn the truth about one person."], doc: ["Medical student", "Each night, look after one person. Not the same one twice in a row."], hunt: ["Satpam", "If you go, you take somebody with you."], vill: ["Anak kos", "Someone ate your food. Now it's personal."] },
  intro: "Twelve rooms, one fridge, and a name label on everything. Somebody has been eating what isn't theirs. Tonight the food ran out, so they started on the tenants.",
  gone: L(`
{x}'s room is empty. So is the rice cooker.
{x} left a note on the fridge: "I know who it is." Somebody ate the note.
{x} went to boil water for Indomie. The water is still boiling.
{x} paid the rent and vanished. Ibu kos is upset about one of those things.
The laundry came back. {x} did not.
{x} heard a knock and said "siapa?" Wrong question.`), safe: L(`
The fridge door was open, the light was on, and everyone was still in bed.
Somebody shared their last egg, and it saved a life.
There was a noise in the kitchen. It was only the kettle, this time.`),
  win: "The thief is out and the fridge is full. Somebody finally cleans the bathroom.", lose: "All twelve rooms are free. Ibu kos puts up a sign: \"Vacancies. No questions.\"" },
{ id: "ship", e: "⛵", n: "The phinisi", d: "No wind, no signal, singing",
  who: { wolf: ["Siren", "You were never crew. Agree on who hears the song tonight.", "Sirens"], seer: ["Navigator", "You read the stars. Each night, learn the truth about one person."], doc: ["Ship's cook", "Your jamu cures most things. Save one person a night, not the same one twice in a row."], hunt: ["Harpooner", "If you go, you take somebody with you."], vill: ["Sailor", "Trust the rope, not the crew. Find the siren."] },
  intro: "Three days out from Labuan Bajo, with no wind and no signal. Somebody on board has never breathed air before tonight, and is doing a very good job of hiding it.",
  gone: L(`
{x} heard singing. {x} answered.
{x}'s hammock is still swinging.
Wet footprints lead from {x}'s bunk to the rail. None come back.
{x} went up to look at the stars. The stars saw everything.
The cook laid one plate too many. It was {x}'s.
Something pulled {x}'s fishing line. From the other end.`), safe: L(`
The cook sang louder than whatever was out there. Everyone is on board.
Salt water all over the deck, and one very lucky sailor.
Somebody was found at the rail at dawn, holding a cup of jamu, confused but alive.`),
  win: "The wind comes back. Komodo is on the horizon, and everyone who should be here is here.", lose: "The boat is found drifting, neat and empty, with dinner still warm." }
];

/* ================= PHONE GAMES =================
   Liar's dice needs no cards: one entry here keeps it in line with the other games. */
const dice = [
{ id: "classic", e: "🎲", n: "Just dice", d: "No cards in this one", c: [] }
];

/* ================= IN BETWEEN: the two ends of a line, "One end|Other end" =================
   The clue giver gets a spot somewhere between the two, so both ends should be easy to picture and far apart. */
const tween = [
{ id: "everyday", e: "🎚️", n: "Everyday", d: "Hot or cold, cheap or dear", c: L(`
Cold|Hot
Cheap|Expensive
Useless|Essential
Boring|Thrilling
Easy|Hard
Old-fashioned|Futuristic
Quiet|Loud
Tiny|Enormous
Rare|Everywhere
Smells awful|Smells lovely
Messy|Tidy
Soft|Scratchy
Slow|Fast
Dangerous|Safe
Relaxing|Stressful
Ordinary|Luxurious
Light|Heavy
Gone in a day|Lasts for ever
Dry|Wet
Scary|Cuddly
Needs a manual|Works by itself
Morning thing|Night thing
Indoors|Outdoors
Round|Pointy`) },
{ id: "food", e: "🍜", n: "Food", d: "Snack or meal, bland or spicy", c: L(`
Snack|Proper meal
Bland|Spicy
Sweet|Savoury
Breakfast|Dinner
Better hot|Better cold
Street food|Fine dining
Healthy|Pure comfort
Eat with your hands|Needs cutlery
Everyday food|Party food
Kid food|Grown-up food
Quick to cook|Takes all day
Crunchy|Mushy
Light bite|Food coma
Needs sambal|Perfect as it is
Cheap eat|Payday treat
Rainy-day food|Hot-day food
Side dish|Main event
Acquired taste|Everyone loves it
Fine without rice|Needs rice
Home cooking|Only when eating out
For sharing|All mine
Not worth the queue|Worth the queue`) },
{ id: "takes", e: "⚖️", n: "Hot takes", d: "Overrated or underrated", c: L(`
Overrated|Underrated
Bad idea|Great idea
Waste of money|Worth every penny
Cringe|Cool
Guilty pleasure|Proud favourite
Tourist trap|Hidden gem
Childish|Grown-up
Forgettable|Unforgettable
Will be gone next year|Here to stay
Normal|Weird
Red flag|Green flag
Bad habit|Good habit
Nobody asked for it|Everyone needs it
Villain|Hero
Flop|Masterpiece
Terrible gift|Perfect gift
Too much effort|Worth the effort
Worst chore|Best chore
Awful superpower|Amazing superpower
Skip it|Bucket list
Annoying|Charming
Bad first date|Great first date`) },
{ id: "life", e: "🧳", n: "People and trips", d: "Habits, travel, friends", c: L(`
Introvert thing|Extrovert thing
Morning person|Night owl
Planned to the minute|Go with the flow
Day trip|Needs a week
City break|Deep in nature
Pack light|Pack everything
Budget trip|Big splurge
Text me|Call me
Best alone|Best in a group
Stay in|Go out
Summer|Winter
For the photos|For the memories
Rush hour|Sunday morning
Workday mood|Holiday mood
Window seat|Aisle seat
First to arrive|Fashionably late
Talks to strangers|Headphones on
Treasure|Clutter
Walk it|Take the bus
Calm|Chaos
Very early check-in|Last-minute dash
Lazy|Hard-working`) },
{ id: "nusantara", e: "🌴", n: "Nusantara", d: "From anak kos to kondangan", c: L(`
Anak kos food|Kondangan food
Jakarta at rush hour|Empty village road
Mudik essential|Leave it at home
Warung|Mall
Mainstream|Anti-mainstream
Pedas dikit|Pedas level setan
Jajanan SD|Restoran mahal
Naik angkot|Naik pesawat
Lebaran mood|Monday mood
Sinetron|Documentary
Kampung|Ibu kota
Receh|Sultan
Mager|Rajin
Biasa aja|Bikin kangen
Nobody wants it|Oleh-oleh wajib
Jam karet|On time
Dangdut|Jazz
Gorengan|Salad
Gratis|Mahal banget
Hujan deras|Panas terik
Bapak-bapak|Anak muda
Santuy|Panik
Basa-basi|To the point`) }
];

/* ================= FIB OR FACT: "Question|True answer" =================
   The answer has to be true, short, and something nobody at the table is likely to know, so a made-up answer can
   stand next to it. Check a fact before adding it. Write answers plainly: a capital first letter and no full stop. */
const fib = [
{ id: "words", e: "📖", n: "Odd words", d: "Real words, strange meanings", c: L(`
What is an aglet?|The tip of a shoelace
What is a tittle?|The dot over an i or a j
What is the glabella?|The skin between your eyebrows
What is petrichor?|The smell of rain on dry ground
What is the philtrum?|The groove under your nose
What is a borborygmus?|A rumbling stomach
What is a zarf?|A holder for a hot cup
What does it mean to absquatulate?|To leave in a hurry
What is griffonage?|Messy handwriting
What are collywobbles?|Butterflies in the stomach
What is a mondegreen?|A misheard song lyric
What is an interrobang?|A ? and a ! as one mark
What is a lemniscate?|The infinity symbol
What is an octothorpe?|The # sign
What is a dewlap?|Loose skin under an animal's neck
What does sesquipedalian mean?|Using very long words
What is a gongoozler?|Someone who watches canal boats
What is paresthesia?|Pins and needles
What is a murmuration?|A huge flock of starlings
What is apricity?|The warmth of the sun in winter
What does it mean to pandiculate?|To stretch and yawn
What is a lunula?|The pale crescent on a fingernail
What is a ferrule?|The metal band on a pencil
What is Kummerspeck, in German?|Weight gained from sad eating
What does a vexillologist study?|Flags
What is tsundoku, in Japanese?|Buying books and not reading them
What is a nibling?|A niece or a nephew
What is the vomer?|A bone inside your nose
What is a quire?|A set of 24 or 25 sheets of paper
What is fika, in Sweden?|A break for coffee and cake
What is gigil, in the Philippines?|The urge to squeeze something cute
What is komorebi, in Japanese?|Sunlight coming through leaves
What is a pluviophile?|Someone who loves rain`) },
{ id: "scotland", e: "🏴", n: "Scotland", d: "For this very trip", c: L(`
What is the national animal of Scotland?|The unicorn
What does Edinburgh's nickname Auld Reekie mean?|Old Smoky
What is a munro?|A Scottish mountain over 3,000 feet
In Scots, what does it mean to haver?|To talk nonsense
What is a sporran?|The pouch worn with a kilt
In Scots, what does "coorie in" mean?|To snuggle up
What is cranachan?|A dessert of cream, oats and berries
What are neeps and tatties?|Mashed swede and potatoes
What is Edinburgh Castle built on?|An extinct volcano
Sir Nils Olav of Edinburgh Zoo holds a Norwegian army rank. What is he?|A king penguin
Who is the patron saint of Glasgow?|Saint Mungo
What does the name Glasgow probably mean?|Dear green place
What usually sits on the head of Glasgow's Duke of Wellington statue?|A traffic cone
Which Scottish loch holds the most water?|Loch Ness
What breed of dog was Greyfriars Bobby?|A Skye terrier
In Scots, what is a stooshie?|A fuss
In Scots, what does scunnered mean?|Fed up
In Glasgow, what is "a piece"?|A sandwich
In Scotland, what does "going for the messages" mean?|Doing the food shopping
What is Scottish tablet?|A hard, crumbly kind of fudge
What did the Scot John Logie Baird show the public in 1926?|Television
What is a clootie dumpling boiled in?|A cloth
In Scots, what is a bairn?|A child
What is a "close" in Edinburgh's Old Town?|A narrow alley
What kind of weather is dreich?|Dull, damp and grey
What is a quaich?|A shallow cup with two handles
What is Hogmanay?|New Year's Eve in Scotland
What is the Stone of Destiny also called?|The Stone of Scone
What does "ben" mean in Ben Nevis?|Mountain
What does "inver" mean in a name like Inverness?|Mouth of a river
What was Edinburgh's Nor Loch drained to make?|Princes Street Gardens
In Scots, what are breeks?|Trousers
In Scots, what is a bahookie?|Your bottom`) },
{ id: "animals", e: "🦦", n: "Animals", d: "Pufflings and flamboyances", c: L(`
How many hearts does an octopus have?|Three
What is a group of flamingos called?|A flamboyance
What is a baby puffin called?|A puffling
What is a group of owls called?|A parliament
Which animal has fingerprints almost like ours?|The koala
What colour is a polar bear's skin?|Black
Which bird can fly backwards?|The hummingbird
What is a baby echidna called?|A puggle
What shape are wombat droppings?|Cubes
How do sea otters stay together while they sleep?|They hold hands
What is a group of jellyfish called?|A smack
Which bird has eyes bigger than its brain?|The ostrich
What is a group of ferrets called?|A business
What is a female donkey called?|A jenny
What is a baby hedgehog called?|A hoglet
What is a group of rhinos called?|A crash
What is a group of giraffes called?|A tower
What is a group of hippos called?|A bloat
What is a group of porcupines called?|A prickle
What is a group of lemurs called?|A conspiracy
What is a group of zebras called?|A dazzle
What is a group of pandas called?|An embarrassment
How many bones does a shark have?|None
What is a group of otters in the water called?|A raft
What is a group of kangaroos called?|A mob
What is a group of parrots called?|A pandemonium
What is a baby alpaca called?|A cria
What is a group of cats called?|A clowder
What is a male swan called?|A cob
What is a baby eel called?|An elver
How many legs does a lobster have?|Ten
What is a baby hare called?|A leveret
How many eyes does a bee have?|Five
What colour is an octopus's blood?|Blue`) },
{ id: "world", e: "🌍", n: "World facts", d: "True, however it sounds", c: L(`
What was the first product scanned with a barcode, in 1974?|A pack of chewing gum
What does the D in D-Day stand for?|Day
What colour is an aeroplane's black box?|Orange
What was Google first called?|BackRub
The name LEGO comes from Danish words meaning what?|Play well
What did Nintendo sell when it began in 1889?|Playing cards
On which planet is a day longer than a year?|Venus
Which is the only letter in no US state name?|Q
About how long did the shortest war in history last?|About 38 minutes
Which country has the most time zones?|France
In which country was Hawaiian pizza invented?|Canada
To a botanist, what kind of fruit is a banana?|A berry
What colour were most of the first farmed carrots?|Purple
What was the tiny pocket in jeans made for?|A pocket watch
What did SOS originally stand for?|Nothing at all
What colour is a sunset on Mars?|Blue
What was the first toy advertised on television?|Mr Potato Head
What is the fear of the number 13 called?|Triskaidekaphobia
Which food found in ancient tombs was still good to eat?|Honey
Which country has the most islands?|Sweden
Where is the smallest bone in your body?|In your ear
In 1969, what was the first message sent on the ARPANET?|Lo
How long does sunlight take to reach Earth?|About eight minutes
Which planet spins on its side?|Uranus
What is the hardest substance in your body?|Tooth enamel
What is the largest desert on Earth?|Antarctica
Which country's flag is not a rectangle?|Nepal
How many dots are there on a pair of dice?|42
What does karaoke mean in Japanese?|Empty orchestra
What does tsunami mean in Japanese?|Harbour wave
What was bubble wrap first meant to be?|Wallpaper
What was Play-Doh first sold as?|Wallpaper cleaner
What was the first thing sold on eBay?|A broken laser pointer
What did the world's first webcam watch?|A coffee pot
What is the first video on YouTube about?|A trip to the zoo`) },
{ id: "nusantara", e: "🌴", n: "Nusantara", d: "Things we should know", c: L(`
How many feathers are on each wing of the Garuda Pancasila?|17
How many feathers are in the tail of the Garuda Pancasila?|8
Roughly how many languages are spoken in Indonesia?|More than 700
What does the old name Jayakarta mean?|Complete victory
In Old Javanese, what did Nusantara mean?|The outer islands
The name Indonesia comes from Greek words meaning what?|Indian islands
Which Malay word gave English "to run amok"?|Amuk
Which language gave English the word gong?|Javanese
What do the people of Komodo call the Komodo dragon?|Ora
Roughly how many active volcanoes does Indonesia have?|About 130
The Wallace Line runs between Bali and which island?|Lombok
In 1667 the Dutch got the Banda island of Run. What did they give up for it?|Manhattan
Which city in India is Yogyakarta named after?|Ayodhya
What did Bogor's Dutch name, Buitenzorg, mean?|Without a care
The word dangdut copies the sound of what?|A drum
The word becak comes from Hokkien words meaning what?|Horse cart
Which real bird is the Garuda usually linked to?|The Javan hawk-eagle
How many national flowers does Indonesia have?|Three
Which spice made the Banda Islands famous?|Nutmeg
What can a female Komodo dragon do without a male?|Lay eggs that hatch
How many bell-shaped stupas ring the top of Borobudur?|72
Which old poem does "Bhinneka Tunggal Ika" come from?|Sutasoma
In what year did UNESCO list batik as heritage?|2009
In what year did UNESCO list the angklung?|2010
What does bakmi literally mean in Hokkien?|Meat noodles
On which Indonesian island can you find a glacier?|Papua`) }
];

/* ================= DOODLE CHAIN: things to draw =================
   A word or a few. Easy to picture, hard to draw is the fun part. */
const doodle = [
{ id: "easy", e: "✏️", n: "Easy things", d: "Cat, bicycle, umbrella", c: W(`Cat, Bicycle, Umbrella, Rainbow, Snowman, Guitar, Pizza, Rocket, Lighthouse, Elephant, Sunglasses, Camera, Tree house,
Hot air balloon, Octopus, Birthday cake, Teapot, Robot, Sailing boat, Giraffe, Scissors, Ladder, Snail, Castle, Butterfly, Train, Mushroom, Penguin, Volcano,
Ice cream cone, Kite, Alarm clock, Spider web, Backpack, Candle, Dinosaur`) },
{ id: "trip", e: "🏴", n: "This trip", d: "Castles, kilts and rain", c: W(`Bagpipes, Kilt, Loch Ness monster, Highland cow, Edinburgh Castle, Haggis, Rainy day in Glasgow, Suitcase that won't close,
Night bus, View from the train, Tartan scarf, Christmas market, Unicorn, Thistle, Shortbread, Ghost tour, Hill walk in the wind, Missed train, Too many layers,
Group selfie, Souvenir shop, Fish and chips, Steep cobbled street, Seagull stealing chips, Hot chocolate, Frozen fingers, Map held upside down, Snoring roommate,
Key box at the Airbnb, Full Scottish breakfast, Lost glove, Sunset in the afternoon`) },
{ id: "nusantara", e: "🌴", n: "Nusantara", d: "Becak, komodo, gorengan", c: W(`Becak, Ondel-ondel, Wayang kulit, Komodo, Angkot, Nasi tumpeng, Kerupuk, Monas, Borobudur, Durian, Baju batik, Ojek online,
Gerobak bakso, Layangan, Gorengan, Macet, Banjir, Es teh manis, Sambal, Sate, Pasar malam, Rumah gadang, Odong-odong, Kondangan, Mudik, Indomie telur, Cicak,
Nyamuk, Tukang parkir, Warteg, Mati lampu, Hujan angin, Sandal jepit, Delman, Lomba makan kerupuk, Panjat pinang, Upacara bendera`) },
{ id: "tricky", e: "🤯", n: "Tricky", d: "Feelings, moments, ideas", c: W(`Monday morning, Jet lag, Deadline, The Wi-Fi is down, Awkward silence, Last slice of pizza, Airport queue, Brain freeze, Déjà vu,
Low battery, Group chat, Typo, Spoiler, Plot twist, Homesick, Overthinking, Food coma, Sunday evening blues, Inside joke, Bad haircut, Lost in translation,
Autocorrect, Procrastination, Stage fright, Photobomb, Hiccups, Daydream, Snoozing the alarm, Free samples, Out of office, Unread messages, Small talk`) }
];

const games = { wolf, imp, kepo, deep, likely, tod, heads, dice, tween, fib, doodle };
/* the version is a fingerprint of the cards themselves, so nobody has to remember to change it */
let h = 5381; for (const ch of JSON.stringify([games, closers])) h = Math.imul(h, 33) ^ ch.codePointAt(0);
root.NGENG_DECKS = { v: (h >>> 0).toString(36), games, closers };
})(typeof window === "undefined" ? globalThis : window);
