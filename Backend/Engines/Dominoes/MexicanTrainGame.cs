namespace Engines;

/// <summary>What a player did on their last turn</summary>
/// <param name="IsStuck">Couldn't play, so their train is open to everyone</param>
public record TrainTurn(IReadOnlyList<Domino> Played, bool Drew, bool IsStuck);

/// <param name="Pips">What everyone was left with</param>
/// <param name="Winner">Who ran out of tiles, or null if nobody could play any more</param>
public record TrainRound(int Number, IReadOnlyList<int> Pips, int? Winner);

/// <summary>
/// Mexican Train for 2 to 6 players, with the tiles up to double nine. Everyone builds a train from the engine, a double in the middle.
/// You can play on your own train, on the Mexican train, and on the trains of players who got stuck. A double has to be covered
/// before anything else is played. The pips you are left with count against you, and the lowest total after five rounds wins.
/// </summary>
public class MexicanTrainGame : ITableGame<MexicanTrainGame>
{
    public const int Rounds = 5;
    private const int Highest = 9;
    private const int SearchLimit = 4000; // Steps the computer may take to find its longest train

    private readonly List<Domino>[] hands;
    private readonly List<PlacedDomino>[] trains; // One for each seat, then the Mexican train
    private readonly bool[] open;
    private readonly int[] totals;
    private readonly TrainTurn?[] lastTurns;
    private List<Domino> boneyard = [];
    private List<Domino> played = []; // By the current player in this turn
    private int turn;
    private int passes; // In a row, by players who couldn't draw either

    public int Players => hands.Length;
    public int RoundNumber { get; private set; }

    /// <summary>The double that every train starts from</summary>
    public int Engine => Highest + 1 - RoundNumber;
    public int MexicanTrain => Players;
    public IReadOnlyList<IReadOnlyList<PlacedDomino>> Trains => trains;

    /// <summary>The train with a double that has to be covered</summary>
    public int? OpenDouble { get; private set; }

    /// <summary>The current player drew a tile that fits, and has to play it or another one</summary>
    public bool HasDrawn { get; private set; }
    public int BoneyardCount => boneyard.Count;
    public IReadOnlyList<int> Totals => totals;
    public IReadOnlyList<TrainTurn?> LastTurns => lastTurns;
    public IReadOnlyList<Domino> Hand(int seat) => hands[seat];
    public bool IsOpen(int seat) => open[seat];

    /// <summary>The last finished round. The next one starts when someone calls <see cref="NextRound"/>.</summary>
    public TrainRound? LastRound { get; private set; }
    public bool IsRoundOver => LastRound?.Number == RoundNumber;
    public int? CurrentSeat => IsRoundOver ? null : turn;
    public bool IsOver => IsRoundOver && RoundNumber == Rounds;
    public IReadOnlyList<int> Winners => IsOver ? Enumerable.Range(0, Players).Where(seat => totals[seat] == totals.Min()).ToList() : [];

    public MexicanTrainGame(int players, int firstSeat = 0, List<Domino>? tiles = null)
    {
        hands = Enumerable.Range(0, players).Select(_ => new List<Domino>()).ToArray();
        trains = Enumerable.Range(0, players + 1).Select(_ => new List<PlacedDomino>()).ToArray();
        open = new bool[players];
        totals = new int[players];
        lastTurns = new TrainTurn?[players];
        Deal(tiles ?? Domino.NewShuffled(Highest), firstSeat);
    }

    public static MexicanTrainGame Create(int players, int firstSeat) => new(players, firstSeat);
    public bool IsActive(int seat) => true; // Nobody is knocked out

    /// <summary>The number that the next tile on a train needs</summary>
    public int EndOf(int train) => trains[train].Count > 0 ? trains[train][^1].To : Engine;

    /// <summary>The trains where this player can add this tile</summary>
    public IReadOnlyList<int> TrainsFor(int seat, Domino tile) => Enumerable.Range(0, trains.Length)
        .Where(train => OpenDouble != null ? train == OpenDouble : train == seat || train == MexicanTrain || open[train])
        .Where(train => tile.Has(EndOf(train))).ToList();

    public bool CanPlay(int seat) => seat == CurrentSeat && hands[seat].Any(tile => TrainsFor(seat, tile).Count > 0);

    public bool Play(int seat, int handIndex, int train)
    {
        if (seat != CurrentSeat || handIndex < 0 || handIndex >= hands[seat].Count || !TrainsFor(seat, hands[seat][handIndex]).Contains(train)) return false;

        var tile = hands[seat][handIndex];
        var number = EndOf(train);
        hands[seat].RemoveAt(handIndex);
        trains[train].Add(new PlacedDomino(number, tile.Other(number)));
        played.Add(tile);
        if (train == seat) open[seat] = false;
        passes = 0;
        OpenDouble = tile.IsDouble ? train : null;

        if (hands[seat].Count == 0)
        {
            Note(isStuck: false);
            FinishRound(seat);
        }
        else if (tile.IsDouble)
        {
            HasDrawn = false; // Covering it is a new turn for the same player
        }
        else
        {
            Note(isStuck: false);
            EndTurn();
        }
        return true;
    }

    /// <summary>Takes one tile. If it doesn't fit either, the player's train opens and the turn is over. Only allowed when nothing fits.</summary>
    public bool Draw(int seat)
    {
        if (seat != CurrentSeat || CanPlay(seat)) return false;

        if (boneyard.Count > 0)
        {
            hands[seat].Add(boneyard[^1]);
            boneyard.RemoveAt(boneyard.Count - 1);
            HasDrawn = true;
            passes = 0;
            if (CanPlay(seat)) return true;
        }
        else
        {
            passes++;
        }

        open[seat] = true;
        Note(isStuck: true);
        if (passes == Players) FinishRound(null);
        else EndTurn();
        return true;
    }

    public bool NextRound()
    {
        if (!IsRoundOver || IsOver) return false;
        Deal(Domino.NewShuffled(Highest), LastRound!.Winner ?? (turn + 1) % Players);
        return true;
    }

    /// <summary>Keeps the longest train it can make for itself, and plays the other tiles elsewhere first</summary>
    public void PlayComputerTurn()
    {
        if (CurrentSeat is not { } seat) return;
        if (!CanPlay(seat))
        {
            Draw(seat);
            return;
        }

        var hand = hands[seat];
        var plan = LongestTrain(hand, EndOf(seat));
        var best = hand.SelectMany(tile => TrainsFor(seat, tile).Select(train => (Tile: tile, Train: train))).MaxBy(move =>
        {
            var score = move.Tile.Pips;
            if (move.Train == seat) score += (plan.Count > 0 && plan[0] == move.Tile ? 15 : 0) + (open[seat] ? 25 : 0);
            else score += plan.Contains(move.Tile) ? -10 : 30;
            // A double needs another tile right away
            if (move.Tile.IsDouble) score += hand.Any(other => other != move.Tile && other.Has(move.Tile.High)) || hand.Count == 1 ? 12 : -25;
            return score;
        });
        Play(seat, hand.IndexOf(best.Tile), best.Train);
    }

    private static List<Domino> LongestTrain(List<Domino> hand, int start)
    {
        List<Domino> best = [];
        var steps = 0;
        Extend(start, []);
        return best;

        void Extend(int number, List<Domino> train)
        {
            if (train.Count > best.Count) best = [.. train];
            foreach (var tile in hand)
            {
                if (!tile.Has(number) || train.Contains(tile) || ++steps > SearchLimit) continue;
                train.Add(tile);
                Extend(tile.Other(number), train);
                train.RemoveAt(train.Count - 1);
            }
        }
    }

    private void Note(bool isStuck) => lastTurns[turn] = new TrainTurn([.. played], HasDrawn, isStuck);

    private void EndTurn()
    {
        HasDrawn = false;
        played = [];
        turn = (turn + 1) % Players;
    }

    private void FinishRound(int? winner)
    {
        var pips = hands.Select(hand => hand.Sum(tile => tile.Pips)).ToList();
        for (var seat = 0; seat < Players; seat++) totals[seat] += pips[seat];
        LastRound = new TrainRound(RoundNumber, pips, winner);
    }

    private void Deal(List<Domino> tiles, int leader)
    {
        RoundNumber++;
        tiles.Remove(new Domino(Engine, Engine));
        var size = Players switch { 2 => 12, 3 => 11, 4 => 10, 5 => 8, _ => 7 };
        for (var seat = 0; seat < Players; seat++)
        {
            hands[seat].Clear();
            hands[seat].AddRange(tiles.GetRange(seat * size, size));
            hands[seat].Sort((a, b) => (b.High, b.Low).CompareTo((a.High, a.Low)));
            open[seat] = false;
            lastTurns[seat] = null;
        }
        foreach (var train in trains) train.Clear();
        boneyard = tiles.GetRange(Players * size, tiles.Count - Players * size);
        OpenDouble = null;
        HasDrawn = false;
        played = [];
        passes = 0;
        turn = leader;
    }
}
