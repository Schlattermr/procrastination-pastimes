namespace Engines;

public enum CaseKind { Argument, Pitch, Excuse, Farewell, Interview }

/// <summary>A question nobody needed an answer to, and the two sides of it</summary>
public record CourtCase(CaseKind Kind, string Question, string First, string Second)
{
    public bool Mentions(string word) => $"{Question} {First} {Second}".Contains(word, StringComparison.OrdinalIgnoreCase);
}

/// <summary>Everything that can come up in The Jury</summary>
public static class JuryIdeas
{
    public static readonly IReadOnlyList<CourtCase> Cases =
    [
        new(CaseKind.Argument, "Who would last longer locked in a shopping mall?", "A raccoon", "A toddler"),
        new(CaseKind.Argument, "Who makes the better roommate?", "A ghost", "A goose"),
        new(CaseKind.Argument, "What should be an Olympic sport?", "Carrying all the groceries in one trip", "Finding a parking spot"),
        new(CaseKind.Argument, "Which superpower is less useless?", "Talking to furniture", "Flying, but only an inch high"),
        new(CaseKind.Argument, "Who should run the country for a day?", "A kindergarten teacher", "A golden retriever"),
        new(CaseKind.Argument, "What is the worse thing to step on?", "A wet carpet in socks", "A tiny plastic brick"),
        new(CaseKind.Argument, "What belongs in a museum?", "The junk drawer", "The chair with all the clothes"),
        new(CaseKind.Argument, "Who wins in a fight?", "One hundred angry ducks", "Three offended swans"),
        new(CaseKind.Argument, "What is the better pet for an astronaut?", "A snail", "A parrot"),
        new(CaseKind.Argument, "Which invention has done more harm?", "The alarm clock", "The group chat"),
        new(CaseKind.Argument, "What deserves its own holiday?", "The nap", "The leftovers"),
        new(CaseKind.Argument, "Who is the better detective?", "Your grandmother", "A cat at three in the morning"),
        new(CaseKind.Argument, "What is the best thing to shout while jumping off a boat?", "\"Mondays!\"", "\"For the soup!\""),
        new(CaseKind.Argument, "Which is the scarier sound?", "Silence from the children's room", "A dentist saying \"oops\""),
        new(CaseKind.Argument, "What should replace handshakes?", "A short dance", "A respectful bow to each other's shoes"),
        new(CaseKind.Argument, "Who gets the last slice of pizza?", "Whoever paid", "Whoever is the saddest"),
        new(CaseKind.Argument, "What would improve every wedding?", "A bouncy castle", "A referee"),
        new(CaseKind.Argument, "Where should the next world war be settled?", "On a mini golf course", "In a karaoke bar"),
        new(CaseKind.Argument, "Which food is secretly evil?", "The raisin in the cookie", "The pickle on the burger"),
        new(CaseKind.Argument, "What is the better getaway vehicle?", "A shopping cart", "A very fast horse"),
        new(CaseKind.Argument, "Who should narrate your life?", "A sports commentator", "A disappointed librarian"),
        new(CaseKind.Argument, "What do aliens want from us?", "Our recipe for grilled cheese", "To borrow a ladder"),
        new(CaseKind.Argument, "What is the better excuse for being late?", "\"A goat was involved\"", "\"I was early for tomorrow\""),
        new(CaseKind.Argument, "Which animal would be worst if it could talk?", "The pigeon", "The cat"),
        new(CaseKind.Argument, "What should be against the law?", "Reply all", "Socks with holes"),
        new(CaseKind.Argument, "Which job would a dragon be good at?", "Running a bakery", "Selling insurance"),
        new(CaseKind.Argument, "What is the best weapon against zombies?", "A leaf blower", "A trampoline"),
        new(CaseKind.Argument, "Who has the harder life?", "A garden gnome", "A bathroom scale"),
        new(CaseKind.Argument, "What would you rather have for hands?", "Spatulas", "Maracas"),
        new(CaseKind.Argument, "Which season should be canceled?", "Spring, for the pollen", "Winter, for the scraping of windows"),
        new(CaseKind.Argument, "What is the more impressive thing to juggle?", "Responsibilities", "Live lobsters"),
        new(CaseKind.Argument, "Who should be on the money?", "The inventor of the sandwich", "The person who held the door for you"),
        new(CaseKind.Argument, "What should elevators play?", "Dramatic movie trailers", "Whale songs"),
        new(CaseKind.Argument, "What makes a better hat?", "A lampshade", "A loaf of bread"),
        new(CaseKind.Argument, "Which superstition is true?", "Toast always lands on the buttered side", "The other line is always faster"),
        new(CaseKind.Argument, "Who is the real boss of the house?", "The Wi-Fi router", "The washing machine"),
        new(CaseKind.Argument, "Which pirate would you sail with?", "The one who gets seasick", "The one who can't read maps"),
        new(CaseKind.Argument, "What is the best use for a time machine?", "Taking back one text message", "Eating the same breakfast twice"),
        new(CaseKind.Argument, "What should knights have ridden instead of horses?", "Ostriches", "Very large dogs"),
        new(CaseKind.Argument, "Who would win a staring contest?", "A portrait in a museum", "A baby on a train"),
        new(CaseKind.Argument, "What is the worst thing to find in your shoe?", "A spider", "A warm slice of cheese"),
        new(CaseKind.Argument, "Who would be the worst wedding singer?", "A foghorn", "Your uncle after two drinks"),
        new(CaseKind.Argument, "What should every house have?", "A secret passage", "A fireman's pole"),
        new(CaseKind.Argument, "Which is the more useful tail?", "A monkey's", "A beaver's"),
        new(CaseKind.Argument, "What is the best bed for one night?", "A pile of leaves", "A bowling lane"),
        new(CaseKind.Argument, "Who should referee family board games?", "A retired judge", "A hungry bear"),
        new(CaseKind.Argument, "What is the better smell?", "Rain on a hot street", "A freshly opened tennis ball can"),
        new(CaseKind.Argument, "Which vegetable would win an election?", "The potato", "The carrot"),
        new(CaseKind.Argument, "What should clouds be made of?", "Mashed potatoes", "Bubble wrap"),
        new(CaseKind.Argument, "Who is the worst person to be stuck in traffic with?", "Someone who hums", "Someone who narrates"),
        new(CaseKind.Argument, "What deserves a statue?", "The snooze button", "The last person who refilled the printer"),
        new(CaseKind.Argument, "Which fairy tale character is the real villain?", "Goldilocks", "The prince who needed a shoe"),
        new(CaseKind.Argument, "What is the better way to travel?", "By hot air balloon", "By very long slide"),
        new(CaseKind.Argument, "Which animal should deliver the mail?", "Kangaroos", "Owls with a lunch break"),
        new(CaseKind.Argument, "What is harder?", "Folding a fitted sheet", "Leaving a party quietly"),
        new(CaseKind.Argument, "What is the best sandwich?", "Peanut butter and jelly", "Anything somebody else made"),
        new(CaseKind.Argument, "Which room is the most haunted?", "The basement", "The guest bathroom"),
        new(CaseKind.Argument, "What would be worse to have as a ringtone?", "Your own laugh", "A rooster"),
        new(CaseKind.Argument, "What should the moon be used for?", "Parking", "A very big movie screen"),
        new(CaseKind.Argument, "Who works harder?", "An ant", "A phone at two percent"),

        new(CaseKind.Pitch, "What should the jury buy?", "A spoon with a hole in it", "A chair with one leg"),
        new(CaseKind.Pitch, "What should the jury buy?", "Socks sold one at a time", "A hat for your knee"),
        new(CaseKind.Pitch, "What should the jury buy?", "Bottled Tuesday air", "A candle that smells like homework"),
        new(CaseKind.Pitch, "What should the jury buy?", "An umbrella for indoors", "Sunglasses for your dog's tail"),
        new(CaseKind.Pitch, "What should the jury buy?", "A clock that only knows lunchtime", "A map of your own kitchen"),
        new(CaseKind.Pitch, "What should the jury buy?", "Pre-popped bubble wrap", "A book with only the last page"),
        new(CaseKind.Pitch, "What should the jury buy?", "A pillow full of gravel", "An alarm that only whispers"),
        new(CaseKind.Pitch, "What should the jury buy?", "A time-share in a tree house", "Half a canoe"),
        new(CaseKind.Pitch, "What should the jury buy?", "Invisible paint", "Dehydrated water"),
        new(CaseKind.Pitch, "What should the jury buy?", "A toothbrush for two", "A backpack for your backpack"),
        new(CaseKind.Pitch, "What should the jury buy?", "A very small elevator", "A doorbell for your fridge"),
        new(CaseKind.Pitch, "What should the jury buy?", "Gloves with six fingers", "Shoes that squeak your name"),
        new(CaseKind.Pitch, "What should the jury buy?", "A used birthday cake", "A ladder that only goes down"),
        new(CaseKind.Pitch, "What should the jury buy?", "A pet rock with a passport", "A fish tank for cereal"),
        new(CaseKind.Pitch, "What should the jury buy?", "A subscription to gravel", "A fan club for your neighbor"),
        new(CaseKind.Pitch, "What should the jury buy?", "Edible furniture", "Furniture that sighs when you sit down"),

        new(CaseKind.Excuse, "Why is there a goat in the living room?", "It won a bet", "It's here about the job"),
        new(CaseKind.Excuse, "Why did you miss the wedding?", "You were stuck in a revolving door", "You went to the wrong one and stayed for cake"),
        new(CaseKind.Excuse, "Who ate the entire cake?", "It was self-defense", "You were checking it for poison"),
        new(CaseKind.Excuse, "Why is the car on the roof?", "It was the only free parking spot", "It climbed up by itself, and now it's scared"),
        new(CaseKind.Excuse, "Why are you wearing a wetsuit to work?", "The forecast said so", "You lost all your other clothes to a seal"),
        new(CaseKind.Excuse, "Why is your homework on fire?", "The ending needed more drama", "It was cold in the classroom"),
        new(CaseKind.Excuse, "Why did you wave at a stranger for five minutes?", "You were drying your hand", "You were directing invisible traffic"),
        new(CaseKind.Excuse, "Why does the house smell like fish?", "Someone is practicing for a fish convention", "It's the new air freshener, \"Harbor Morning\""),
        new(CaseKind.Excuse, "Why did you bring a canoe to the library?", "The sign said \"quiet waters\"", "You were returning it"),
        new(CaseKind.Excuse, "Why is the neighbor's gnome in your bed?", "It had a long day", "It was sleepwalking"),
        new(CaseKind.Excuse, "Why did you leave the movie after two minutes?", "The popcorn was looking at you", "You already knew everyone in it"),
        new(CaseKind.Excuse, "Why is there glue on the ceiling?", "You were making the house taller", "The floor was full"),
        new(CaseKind.Excuse, "Why did you order forty pizzas?", "You were asked to bring \"a few\"", "The phone froze on \"yes\""),
        new(CaseKind.Excuse, "Why is the cat blue?", "It's going through something", "It applied for a part in a movie"),
        new(CaseKind.Excuse, "Why were you asleep in the meeting?", "You were showing what not to do", "Your eyes were on a lunch break"),
        new(CaseKind.Excuse, "Why did you run from the parade?", "A tuba was following you", "You thought you were winning a race"),

        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "Your last clean sock", "The TV remote behind the couch"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "An empty bottle of ketchup", "A houseplant you forgot"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "The leftover pizza that someone else ate", "A balloon that got away"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "Your favorite pen", "The good scissors"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "A sandcastle at high tide", "A snowman in March"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "The last cookie", "The first scratch-free day of your phone"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "Your old pillow", "A broken shopping cart"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "The weekend", "Your lunch break"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "An umbrella on a windy day", "One glove of a pair"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "The goldfish you won at the fair", "The toaster that burned everything"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "Your New Year's resolution", "A gym membership"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "The mug without a handle", "The chair that always wobbled"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "A password you will never remember", "The Wi-Fi on a train"),
        new(CaseKind.Farewell, "Who deserves the sadder goodbye?", "Your bangs after a home haircut", "The cake you dropped"),

        new(CaseKind.Interview, "Who should be the new lifeguard?", "A vampire", "A garden statue"),
        new(CaseKind.Interview, "Who should be the new babysitter?", "A pirate captain", "A very old turtle"),
        new(CaseKind.Interview, "Who should be the new weather reporter?", "A snowman", "A fortune teller who is always wrong"),
        new(CaseKind.Interview, "Who should be the new chef?", "A hungry bear", "A robot without a nose"),
        new(CaseKind.Interview, "Who should be the new pilot?", "A chicken", "Someone who is afraid of birds"),
        new(CaseKind.Interview, "Who should be the new librarian?", "An opera singer", "A marching band"),
        new(CaseKind.Interview, "Who should be the new mayor?", "The town pigeon", "A ghost who never left"),
        new(CaseKind.Interview, "Who should be the new dentist?", "A shark", "A candy maker"),
        new(CaseKind.Interview, "Who should be the new bus driver?", "A race car driver", "Someone who loves the scenic route"),
        new(CaseKind.Interview, "Who should be the new night guard?", "A sleepwalker", "A cat burglar"),
        new(CaseKind.Interview, "Who should be the new school principal?", "A wizard who failed", "A strict flamingo"),
        new(CaseKind.Interview, "Who should be the new astronaut?", "A homesick cowboy", "A bag of potatoes"),
        new(CaseKind.Interview, "Who should be the new hairdresser?", "A lion", "A pair of very nervous twins"),
        new(CaseKind.Interview, "Who should be the new wedding planner?", "A tornado chaser", "A lonely skeleton"),
        new(CaseKind.Interview, "Who should be the new zookeeper?", "A mouse with big plans", "Someone who can't say no to a monkey"),
        new(CaseKind.Interview, "Who should be the new secret agent?", "A mime", "A celebrity with a loud laugh"),
    ];

    /// <summary>What the speakers slip into their plea</summary>
    public static readonly IReadOnlyList<string> Words =
    [
        "trampoline", "mustache", "cactus", "submarine", "pancake", "volcano", "umbrella", "penguin", "saxophone", "lasagna", "wizard", "bathtub",
        "pineapple", "skeleton", "helicopter", "marshmallow", "tuxedo", "chainsaw", "flamingo", "elevator", "walrus", "glitter", "dentist", "avocado",
        "accordion", "dinosaur", "toothbrush", "parachute", "mermaid", "lawnmower", "broccoli", "burglar", "igloo", "jellyfish", "ketchup", "ladder",
        "magician", "noodle", "octopus", "pajamas", "robot", "snowman", "tornado", "unicorn", "vampire", "waffle", "yodeling", "zebra",
        "anchor", "banjo", "bagpipes", "beekeeper", "bubblegum", "caterpillar", "chandelier", "cheesecake", "chimney", "clarinet", "coconut", "compass",
        "crocodile", "cucumber", "detective", "doorknob", "dragonfly", "earthquake", "firefly", "fireworks", "gargoyle", "giraffe", "goblin", "hammock",
        "hedgehog", "honeymoon", "iceberg", "janitor", "kangaroo", "lighthouse", "lobster", "macaroni", "meatball", "microscope", "ostrich", "paperclip",
        "peacock", "pretzel", "quicksand", "raccoon", "rollercoaster", "sausage", "scarecrow", "shipwreck", "sombrero", "spaghetti", "spatula", "stapler",
        "tambourine", "telescope", "toboggan", "trombone", "turnip", "typewriter", "ukulele", "wheelbarrow", "xylophone",
    ];

    /// <summary>How both speakers of a case have to talk</summary>
    public static readonly IReadOnlyList<string> Twists =
    [
        "Whisper all of it.", "Talk like a sports commentator.", "Start every sentence with \"Your Honor\".",
        "Only ask questions.", "Talk like the villain in a movie.", "Pretend that you're about to cry.",
        "Don't say \"the\".", "Talk as if it's a bedtime story.", "Sing the last sentence.",
        "Talk like a tour guide.", "Use as many food words as you can.", "Talk very, very slowly.",
        "Talk like a robot.", "Keep a completely straight face. Whoever laughs looks guilty.", "Talk as if it all happened a hundred years ago.",
        "Don't use your hands.", "Talk like a proud grandparent.", "Name a price for everything.",
    ];

    /// <summary>What a juror throws at the speaker with an objection</summary>
    public static readonly IReadOnlyList<string> Objections =
    [
        "How does your mother feel about that?", "Say that again, but as an opera.", "Explain it to a five-year-old.",
        "What does this have to do with cheese?", "Now say something nice about the other side.", "Give us the movie trailer version.",
        "Is that a fact, or did you dream it?", "Tell us about the time it went wrong.", "Put it in a rhyme.",
        "What would a pirate say to that?", "Prove it with a sound effect.", "Say that in three words.",
        "Which animal agrees with you?", "Describe the smell.", "What is the worst thing about your own side?",
        "Say it like you're breaking up with someone.", "What did you mean by that exactly?", "How much will that cost us?",
        "Give us a famous quote that you just made up.", "What did the witness in the back see?", "Explain it with only your hands for five seconds.",
        "Would you say that to a judge's face?", "What happens in the sequel?", "Say it like a secret.",
        "Who taught you that?", "Tell us the moral of the story.",
    ];
}
