namespace Engines;

/// <summary>
/// A family's house rules for a color matching game. Get rid of your cards, because what's left counts against you: whoever
/// reaches <see cref="LosingScore"/> first has lost. Draw cards can be passed on by adding one that's at least as high, two
/// identical cards can be played together, and anyone holding the same card as the last one may jump in.
/// Someone with <see cref="OutAt"/> cards is out, until a zero hands them a smaller hand.
/// All of those cards count against them, too.
/// People act out of turn, so the game runs on a clock: <see cref="Tick"/> lets the computer jump in and take its time.
/// </summary>
public class HouseOfAndersonGame : ITableGame<HouseOfAndersonGame>
{
    public const int HandSize = 7;
    public const int OutAt = 25;
    public const int LosingScore = 1000;
    private const int EventsKept = 8;

    private readonly List<HouseCard>[] hands;
    private readonly int[] totals;
    private readonly int[] roundPoints;
    private List<HouseCard> stock = [];
    private List<HouseCard> pile = [];
    private readonly List<HouseEvent> events = [];
    private int eventCount;
    private readonly int firstSeat;
    private int turn;
    private int direction = 1;
    private int rouletteCards; // How many cards of their color the player whose turn it is has to find

    private DateTime turnAt; // The computer's turn starts then
    private bool isJumpDecided;
    private int? jumper;
    private DateTime jumpAt = DateTime.UnixEpoch;
    [NonSerialized] private DateTime lastTick; // Changes with every poll, so saving it would save every game all the time

    public static HouseOfAndersonGame Create(int players, int firstSeat) => new(players, firstSeat);

    /// <param name="deck">For tests: the seats get seven cards each in turn, then comes the first card of the pile</param>
    public HouseOfAndersonGame(int players, int firstSeat, List<HouseCard>? deck = null)
    {
        hands = [.. Enumerable.Range(0, players).Select(_ => new List<HouseCard>())];
        totals = new int[players];
        roundPoints = new int[players];
        this.firstSeat = firstSeat;
        Deal(deck ?? HouseCard.NewShuffled());
    }

    public int RoundNumber { get; private set; }
    public bool IsRoundOver { get; private set; }
    public int? RoundWinner { get; private set; }
    public HouseColor Color { get; private set; }

    /// <summary>The cards that the next player has to draw, unless they pass them on</summary>
    public int Pending { get; private set; }
    private int pendingValue; // Of the last card that was added

    public HouseCard Top => pile[^1];
    public int StockCount => stock.Count;
    public bool IsClockwise => direction == 1;
    public bool MustPickColor => rouletteCards > 0;
    public IReadOnlyList<HouseEvent> Events => events;
    public IReadOnlyList<int> Totals => totals;
    public IReadOnlyList<int> RoundPoints => roundPoints;
    public IReadOnlyList<HouseCard> Hand(int seat) => hands[seat];

    /// <summary>Only until a zero brings them a hand they can play with</summary>
    public bool IsOut(int seat) => hands[seat].Count >= OutAt;

    /// <summary>Someone who is out can come back, and plays again in the next round</summary>
    public bool IsActive(int seat) => true;

    public int? CurrentSeat => IsRoundOver ? null : turn;
    public bool IsWaiting => DateTime.UtcNow < turnAt;
    public bool IsOver => IsRoundOver && totals.Any(total => total >= LosingScore);

    /// <summary>Whoever has the most points; more than one if they are equal</summary>
    public IReadOnlyList<int> Losers => IsOver ? SeatsWith(totals.Max()) : [];

    /// <summary>The fewest points. Really there is just a loser, but the leaderboard needs a winner.</summary>
    public IReadOnlyList<int> Winners => IsOver ? SeatsWith(totals.Min()) : [];
    private List<int> SeatsWith(int total) => [.. Enumerable.Range(0, totals.Length).Where(seat => totals[seat] == total)];

    private IEnumerable<int> Playing => Enumerable.Range(0, hands.Length).Where(seat => !IsOut(seat));

    /// <summary>Whether it's a card for someone whose turn it is</summary>
    public bool Fits(HouseCard card) =>
        (card.IsWild || card.Color == Color || card.Face == Top.Face)
        && (Pending == 0 || card.Draws >= pendingValue);

    /// <summary>Whether anyone may play it now, even out of turn</summary>
    public bool CanJumpIn(HouseCard card) => !IsRoundOver && rouletteCards == 0 && card == Top;

    public bool Play(int seat, HousePlay play)
    {
        var (card, count, chosen, discard, target) = play;
        var hand = hands[seat];
        if (IsRoundOver || rouletteCards > 0 || IsOut(seat)) return false;
        if (count is not (1 or 2) || hand.Count(c => c == card) < count) return false;

        var isTurn = seat == turn && Fits(card);
        if (!isTurn && !CanJumpIn(card)) return false;
        if (hand.Count > count) // The last card doesn't do anything any more
        {
            if (card.IsWild && card.Face != HouseFace.WildRoulette && !IsColor(chosen)) return false;
            if (card.Face == HouseFace.WildDiscardAll && !IsColor(discard)) return false;
            if (card.Face == HouseFace.Seven && (target is not { } other || other == seat || !Playing.Contains(other))) return false;
        }

        if (!card.IsWild || card.Face == HouseFace.WildRoulette) chosen = null; // Roulette lets the next player choose
        var hadOne = hands.Select(cards => cards.Count == 1).ToList();
        for (var i = 0; i < count; i++)
        {
            hand.Remove(card);
            pile.Add(card);
        }
        turn = seat;
        Color = card.Color ?? chosen ?? Color;
        Log(seat, isTurn ? HouseEventKind.Played : HouseEventKind.JumpedIn, card, count, card.Face == HouseFace.Seven ? target : null, chosen);
        if (hand.Count > 0) Apply(play);
        if (hands[seat].Count == 0) EndRound(seat);
        for (var other = 0; other < hands.Length && !IsRoundOver; other++)
        {
            if (hands[other].Count == 1 && !hadOne[other]) Log(other, HouseEventKind.OneLeft);
        }
        StartClock();
        return true;
    }

    private static bool IsColor(HouseColor? color) => color is { } value && Enum.IsDefined(value);

    private void Apply(HousePlay play)
    {
        var (card, count, _, discard, target) = play;
        var two = Playing.Count() == 2;
        if (card.Reverses && count == 1) direction = -direction; // Two of them cancel each other out
        if (card.Draws > 0)
        {
            Pending += card.Draws * count;
            pendingValue = card.Draws;
        }

        // After two draw cards that reverse, what is pending is back at whoever played them
        var again = card.Face is HouseFace.Ten or HouseFace.SkipEveryone
            || (card.Reverses && count == 2)
            || (two && card.Face is HouseFace.Skip or HouseFace.Reverse);
        if (again) return;

        switch (card.Face)
        {
            case HouseFace.Skip:
                NextTurn(1 + count);
                return;
            case HouseFace.Zero:
                PassHands(count);
                break;
            case HouseFace.Seven:
                (hands[turn], hands[target!.Value]) = (hands[target.Value], hands[turn]);
                break;
            case HouseFace.DiscardAll or HouseFace.WildDiscardAll:
                var color = card.Color ?? discard;
                pile.InsertRange(pile.Count - count, hands[turn].Where(c => c.Color == color));
                hands[turn].RemoveAll(c => c.Color == color);
                break;
            case HouseFace.WildRoulette:
                rouletteCards = count;
                break;
            case HouseFace.WildSuddenDeath:
                // In the order of play, and whoever played it last
                foreach (var seat in Enumerable.Range(1, hands.Length).Select(step => Wrap(turn + direction * step)).Where(seat => !IsOut(seat)))
                {
                    var before = hands[seat].Count;
                    while (hands[seat].Count < OutAt - 1 && DrawCard(seat)) { }
                    if (hands[seat].Count > before) Log(seat, HouseEventKind.Drew, count: hands[seat].Count - before);
                }
                break;
        }
        NextTurn();
    }

    // Everyone's hand goes to the next seat, including the hands of those who are out
    private void PassHands(int times)
    {
        var wereOut = hands.Select((_, seat) => IsOut(seat)).ToList();
        var old = hands.ToArray();
        for (var seat = 0; seat < hands.Length; seat++)
        {
            hands[Wrap(seat + direction * times)] = old[seat];
        }
        for (var seat = 0; seat < hands.Length; seat++)
        {
            if (IsOut(seat) != wereOut[seat]) Log(seat, IsOut(seat) ? HouseEventKind.Out : HouseEventKind.Back);
        }
    }

    private int Wrap(int seat) => (seat % hands.Length + hands.Length) % hands.Length;

    /// <summary>
    /// Takes the cards that others piled up or, if nothing fits, draws one card. If that one fits, it's still their turn.
    /// </summary>
    public bool Draw(int seat)
    {
        if (seat != CurrentSeat || rouletteCards > 0) return false;
        var before = hands[seat].Count;
        if (Pending > 0)
        {
            for (; Pending > 0 && !IsOut(seat) && DrawCard(seat); Pending--) { }
            Pending = 0;
            Drew(seat, before);
            if (!IsRoundOver) NextTurn();
        }
        else
        {
            if (hands[seat].Any(Fits)) return false;
            DrawCard(seat);
            Drew(seat, before);
            if (!IsRoundOver && (IsOut(seat) || !hands[seat].Any(Fits))) NextTurn();
        }
        StartClock();
        return true;
    }

    /// <summary>After a roulette card: names a color, then draws until it turns up</summary>
    public bool PickColor(int seat, HouseColor color)
    {
        if (seat != CurrentSeat || rouletteCards == 0 || !IsColor(color)) return false;
        Color = color;
        Log(seat, HouseEventKind.PickedColor, color: color);
        var before = hands[seat].Count;
        while (rouletteCards > 0 && !IsOut(seat) && DrawCard(seat))
        {
            if (hands[seat][^1].Color == color) rouletteCards--;
        }
        rouletteCards = 0;
        Drew(seat, before);
        if (!IsRoundOver) NextTurn();
        StartClock();
        return true;
    }

    public bool NextRound()
    {
        if (!IsRoundOver || IsOver) return false;
        Deal(HouseCard.NewShuffled());
        return true;
    }

    private void Deal(List<HouseCard> deck)
    {
        RoundNumber++;
        IsRoundOver = false;
        RoundWinner = null;
        Array.Clear(roundPoints);
        events.Clear();
        direction = 1;
        Pending = rouletteCards = 0;
        for (var seat = 0; seat < hands.Length; seat++)
        {
            hands[seat] = deck.GetRange(seat * HandSize, HandSize);
        }
        stock = deck.GetRange(hands.Length * HandSize, deck.Count - hands.Length * HandSize);

        // The first card is a number, which doesn't do anything yet
        var first = stock.FindIndex(card => card.Face <= HouseFace.Ten);
        pile = [stock[first]];
        stock.RemoveAt(first);
        Color = Top.Color!.Value;
        turn = (firstSeat + RoundNumber - 1) % hands.Length;
        StartClock();
    }

    private bool DrawCard(int seat)
    {
        if (stock.Count == 0)
        {
            var used = pile.GetRange(0, pile.Count - 1).ToArray();
            Random.Shared.Shuffle(used);
            stock = [.. used];
            pile = [Top];
        }
        if (stock.Count == 0) return false;
        hands[seat].Add(stock[0]);
        stock.RemoveAt(0);
        return true;
    }

    private void Drew(int seat, int before)
    {
        Log(seat, HouseEventKind.Drew, count: hands[seat].Count - before);
        CheckOut(seat);
    }

    private void CheckOut(int seat)
    {
        if (!IsOut(seat)) return;
        Log(seat, HouseEventKind.Out);
        if (Playing.Count() == 1) EndRound(Playing.Single());
    }

    private void NextTurn(int steps = 1)
    {
        for (var i = 0; i < steps; i++)
        {
            do turn = Wrap(turn + direction); while (IsOut(turn));
        }
    }

    private void EndRound(int winner)
    {
        IsRoundOver = true;
        RoundWinner = winner;
        for (var seat = 0; seat < hands.Length; seat++)
        {
            roundPoints[seat] = seat == winner ? 0 : hands[seat].Sum(card => card.Points);
            totals[seat] += roundPoints[seat];
        }
    }

    private void Log(int seat, HouseEventKind kind, HouseCard? card = null, int count = 0, int? other = null, HouseColor? color = null)
    {
        events.Add(new(++eventCount, seat, kind, card, count, other, color));
        if (events.Count > EventsKept) events.RemoveAt(0);
    }

    // --- The clock and the computer ---

    private void StartClock()
    {
        turnAt = DateTime.UtcNow.AddMilliseconds(Random.Shared.Next(1500, 2400));
        isJumpDecided = false;
        jumper = null;
    }

    /// <summary>Makes everything that is planned happen this much sooner</summary>
    public void PassTime(TimeSpan time)
    {
        turnAt -= time;
        jumpAt -= time;
    }

    /// <summary>Does what is due by now for the seats that the computer plays, apart from their turns</summary>
    public void Tick(Func<int, bool> isAutomatic)
    {
        var now = DateTime.UtcNow;
        if (lastTick != default && now - lastTick > TimeSpan.FromSeconds(5)) PassTime(lastTick - now); // Nobody was watching, so the game waited
        lastTick = now;
        if (IsRoundOver) return;

        if (!isJumpDecided)
        {
            isJumpDecided = true;
            var able = Playing.Where(seat => seat != turn && isAutomatic(seat) && CanJumpIn(Top) && hands[seat].Contains(Top)).ToArray();
            if (able.Length > 0 && Top.Face != HouseFace.WildSuddenDeath && Random.Shared.Next(100) < 65)
            {
                jumper = able[Random.Shared.Next(able.Length)];
                jumpAt = now.AddMilliseconds(Random.Shared.Next(700, 1400));
            }
        }
        if (jumper is { } seatToJump && jumpAt <= now && isAutomatic(seatToJump))
        {
            Play(seatToJump, PlanFor(seatToJump, Top));
        }
    }

    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;
        if (rouletteCards > 0)
        {
            PickColor(seat, BestColor(hands[seat]));
            return;
        }
        var plays = hands[seat].Where(Fits).Distinct().Select(card => PlanFor(seat, card)).ToList();
        if (plays.Count == 0) Draw(seat);
        else Play(seat, plays.MaxBy(play => Worth(seat, play, plays.Count)));
    }

    private List<HouseCard> Rest(int seat, HouseCard card)
    {
        var rest = hands[seat].ToList();
        rest.Remove(card);
        rest.Remove(card);
        return rest;
    }

    private HousePlay PlanFor(int seat, HouseCard card)
    {
        var rest = Rest(seat, card);
        HouseColor? discard = card.Face == HouseFace.WildDiscardAll ? BestColor(rest) : null;
        var next = card.IsWild ? BestColor(rest.Where(c => c.Color != discard)) : (HouseColor?)null;
        var target = Playing.Where(other => other != seat).MinBy(other => hands[other].Count);
        var count = Math.Min(hands[seat].Count(c => c == card), 2);
        // Two of them would come back, so only with another draw card to pass them on
        if (card.Draws > 0 && card.Reverses && rest.Count > 0 && !rest.Any(c => c.Draws >= card.Draws && (c.IsWild || c.Color == next))) count = 1;
        return new(card, count, next, discard, card.Face == HouseFace.Seven ? target : null);
    }

    private static HouseColor BestColor(IEnumerable<HouseCard> cards) =>
        cards.Where(card => !card.IsWild).GroupBy(card => card.Color!.Value).MaxBy(group => group.Count())?.Key ?? (HouseColor)Random.Shared.Next(4);

    // How much the computer likes a play: getting rid of many points, and being mean when someone is about to win
    private double Worth(int seat, HousePlay play, int choices)
    {
        var card = play.Card;
        var rest = Rest(seat, card);
        if (rest.Count == 0) return 1000;
        var fewest = Playing.Where(other => other != seat).Min(other => hands[other].Count);
        var isUrgent = fewest <= 3;
        var worth = play.Count * (8 + card.Points * 0.5);
        if (card.IsWild && Pending == 0 && choices > 1 && !isUrgent) worth -= 40; // Save it for later
        return worth + card.Face switch
        {
            HouseFace.Zero => (rest.Count - hands[Wrap(seat - direction * play.Count)].Count) * 6,
            HouseFace.Seven => (rest.Count - fewest) * 6,
            HouseFace.DiscardAll => rest.Count(c => c.Color == card.Color) * 12,
            HouseFace.WildDiscardAll => rest.Count(c => c.Color == play.Discard) * 12,
            HouseFace.WildSuddenDeath => rest.Count > 15 ? 40 : isUrgent ? 20 : -300,
            _ => card.Draws > 0 && isUrgent ? 40 : 0
        };
    }
}
