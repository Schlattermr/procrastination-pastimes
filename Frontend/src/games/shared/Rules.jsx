import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useArcade } from '../../arcade/Arcade';
import HouseCard from '../cards/HouseCard';

// Before a game starts neither number is known, so both ways to play are explained
const ChipGoal = ({ target, rounds }) => (
  <>
    <p>You start with 500 chips.</p>
    {!rounds && <p>{target ? 'Reach' : 'Solo: reach'} {(target ?? 1000).toLocaleString('en-US')} to win the game.</p>}
    {!target && <p>{rounds ? 'The' : 'Multiplayer: the'} most chips after {rounds ?? 10} rounds wins. Everyone plays at the same time, and there is no limit to what you can win.</p>}
  </>
);

const HouseCards = ({ cards }) => <span className="rule-cards">{cards.map(([face, color], i) => <HouseCard key={i} card={{ face, color }} />)}</span>;
const HouseRule = ({ cards, name, children }) => (
  <div className="house-rule"><HouseCards cards={cards} /><p><strong>{name}:</strong> {children}</p></div>
);

// What each game's rules card says. "facts" holds what only a game in progress knows.
const RULES = {
  jury: () => (
    <>
      <h3>Goal</h3>
      <p>Win the most votes by arguing well about questions nobody needed an answer to.</p>
      <h3>A case</h3>
      <ul>
        <li>Two players each get a side to defend, whether they agree with it or not, and a secret word that only they can see.</li>
        <li>Both have 30 seconds to argue out loud, one after the other. They should slip in their secret word without anyone noticing.</li>
        <li>During each plea one juror can object. The speaker then has to answer a strange question, and gets 10 seconds more for it.</li>
        <li>Everyone else is the jury. After both pleas the secret words are shown, and each juror votes for the better plea and ticks the words they heard.</li>
      </ul>
      <h3>Kinds of cases</h3>
      <ul>
        <li><strong>Argument:</strong> defend your side of a silly question.</li>
        <li><strong>Sales pitch:</strong> sell something nobody needs.</li>
        <li><strong>Excuse:</strong> explain something that looks very bad.</li>
        <li><strong>Farewell speech:</strong> say goodbye to a thing you lost.</li>
        <li><strong>Job interview:</strong> get hired as somebody who shouldn&apos;t be.</li>
      </ul>
      <p>Every second case also has a twist that tells both speakers how to talk, such as like a robot. If somebody ignores it, the jury can punish that.</p>
      <h3>Points</h3>
      <ul>
        <li>Every vote is worth 1 point.</li>
        <li>If more than half of the jury heard your secret word, you get 1 extra point.</li>
      </ul>
      <p>Everyone argues equally often: twice first and twice second with 3 or 4 players, and once each with more. The most points win.</p>
      <h3>Players</h3>
      <p>You need 3 to 8 people in the same room, each with their own phone or computer. The computer can&apos;t play along, and nothing counts for the leaderboard.</p>
    </>
  ),
  controlroom: () => (
    <>
      <h3>Goal</h3>
      <p>Get the arcade through 4 shifts together, before the power runs out. You all win or all lose.</p>
      <h3>Repairing a machine</h3>
      <ul>
        <li>When a machine breaks, one player sees which machine it is and what&apos;s wrong with it. Shout it out!</li>
        <li>Somebody has the page of the manual that says what helps against that, such as a kick, oil or a hug.</li>
        <li>Somebody has the buttons of that machine, and presses the right one. With 3 or more players, that usually takes three of you.</li>
      </ul>
      <h3>Special shifts</h3>
      <p>Shifts 2 to 4 each have something special, which you&apos;re told before they start. Your machines or pages might go to somebody else halfway, letters might be missing, or everybody has to whisper. Nobody checks how you talk but you.</p>
      <h3>The alarm</h3>
      <p>Once in each of those shifts an alarm goes off. Everyone has to press the same button within 15 seconds, but only one of you can see which. Repairs wait until it&apos;s over.</p>
      <h3>Power</h3>
      <ul>
        <li>A wrong button costs 5% power.</li>
        <li>A machine that isn&apos;t repaired in time costs more: 22% with 2 players, and down to 11% with 8.</li>
        <li>A wrong alarm button costs 5%, and an alarm that isn&apos;t turned off in time 12%.</li>
        <li>Every repair gives back 2%, turning off an alarm 5%, and every finished shift 30%.</li>
      </ul>
      <h3>Shifts</h3>
      <p>Every shift has other machines, buttons and pages, and there&apos;s less time: 40 seconds for a repair in the first shift, and 24 in the last.</p>
      <h3>Players</h3>
      <p>You need 2 to 8 people in the same room, each with their own phone or computer. The computer can&apos;t play along, and nothing counts for the leaderboard.</p>
    </>
  ),
  scavenger: () => (
    <>
      <h3>Goal</h3>
      <p>Have the most points after 8 rounds of running through the house with your phone&apos;s camera. There are four kinds of rounds.</p>
      <h3>Color hunt</h3>
      <p>Point the ring at something that has the color, and scan it. Your phone checks it. The first gets 3 points, the second 2, and everybody else who finds one 1.</p>
      <h3>Photo hunt</h3>
      <p>Take a photo of what the game asks for. Then everybody votes on whether the photos of the others fit. Yours counts if at least half of them say so: 2 points, or 3 for the first photo that counts.</p>
      <h3>Color bank</h3>
      <p>Scan as many different colors as you can. Once anybody has brought a shade to the bank, it&apos;s gone for everyone. The most colors get 3 points, then 2, then 1.</p>
      <h3>Tiny world</h3>
      <p>Take a photo of something from very close. Then everybody has 45 seconds to find each other&apos;s things. The photographer says who was first: 2 points for them, and 1 for the photographer, so it shouldn&apos;t be impossible.</p>
      <h3>Your photos</h3>
      <p>Colors are measured on your phone. Photos only go to the computer that runs the arcade, and are gone when the next round starts.</p>
      <h3>Players</h3>
      <p>You need 2 to 8 people in the same house, each with their own phone. The computer can&apos;t play along, and nothing counts for the leaderboard.</p>
    </>
  ),
  volumeknob: () => (
    <>
      <h3>Goal</h3>
      <p>Have the most points after 6 rounds. Two kinds of rounds take turns.</p>
      <h3>Volume knob</h3>
      <ul>
        <li>First your phone learns how loud silence and your loudest shout are. That&apos;s 0 and 100.</li>
        <li>On your turn you get a sentence and a number. Press the button, and say it exactly that loud within 4 seconds.</li>
        <li>Up to 4 away gives 5 points, up to 10 away 3, and up to 20 away 1.</li>
      </ul>
      <h3>Snack burglar</h3>
      <ul>
        <li>One player&apos;s phone sleeps in the middle of the table and listens. Its owner picks how deep it sleeps.</li>
        <li>The others take turns to do something noisy next to it, such as opening a bag of chips. You have 20 seconds, twice per round.</li>
        <li>Each time it stays asleep you get 1 point. If you wake it or are too slow, you&apos;re out of this round, and its owner gets 1 point.</li>
      </ul>
      <p>Phones measure the sound themselves. Nothing is recorded or sent.</p>
      <h3>Players</h3>
      <p>You need 2 to 8 people in the same house, each with their own phone. The computer can&apos;t play along, and nothing counts for the leaderboard.</p>
    </>
  ),
  fridge: () => (
    <>
      <h3>Goal</h3>
      <p>Point at things in the house with your eyes closed, and have the most points in the end.</p>
      <h3>Your turn</h3>
      <ul>
        <li>Hold your phone flat, like a remote control. Point its top at the thing you get, and press the button.</li>
        <li>Close your eyes and spin around until you hear a sound. There are more spins in later rounds, and something that makes it harder.</li>
        <li>Keep your eyes closed, point at the same thing again, and tap the screen.</li>
      </ul>
      <p>The others make room and keep you away from stairs and sharp corners.</p>
      <h3>Points</h3>
      <p>Up to 10 degrees off gives 5 points, up to 20 degrees 3, and up to 45 degrees 1. There are 4 rounds, or 3 with more than 5 players.</p>
      <h3>Players</h3>
      <p>You need 2 to 8 people in the same house, each with their own phone. The computer can&apos;t play along, and nothing counts for the leaderboard.</p>
    </>
  ),
  thebaby: () => (
    <>
      <h3>Goal</h3>
      <p>Have the fewest meltdowns when the evening is over.</p>
      <h3>The baby</h3>
      <ul>
        <li>One phone is the baby. Leave it in the room with the sound on, and do something else, such as playing another game on the other phones.</li>
        <li>At some point it wakes up and calls for one of you. Everybody is called equally often.</li>
        <li>Within 60 seconds you have to give it the 1 to 3 things it wants, such as being rocked, shushed, patted or left in the dark.</li>
        <li>If you&apos;re too late, it has a meltdown, and that one is yours.</li>
      </ul>
      <p>The night goes on until you press End the night. What the phone hears, sees and feels stays on that phone.</p>
      <h3>Players</h3>
      <p>You need 2 to 10 people and one phone that nobody uses. Nothing counts for the leaderboard.</p>
    </>
  ),
  solitaire: () => (
    <>
      <h3>Goal</h3>
      <p>Move all 52 cards to the four foundations at the top, one for each suit, from ace up to king.</p>
      <h3>Moving cards</h3>
      <ul>
        <li>In the columns, cards go down by one in alternating colors, such as a red 6 on a black 7. You can move a run of cards together.</li>
        <li>Only a king, or a run that starts with one, can go in an empty column.</li>
        <li>Uncovering a face-down card turns it over.</li>
        <li>Draw turns over one card from the stock. When it runs out, turn the discard pile over and go through it again, as often as you like.</li>
      </ul>
      <h3>Controls</h3>
      <ul>
        <li>Drag a card, or click it and then click where it goes. Double-click sends it to its foundation.</li>
        <li>Undo takes back a move. It still counts as one.</li>
        <li>Finish appears once every card is face up and the stock is used. It plays the rest for you.</li>
      </ul>
    </>
  ),
  standoff: ({ players, cardsInPlay }) => (
    <>
      <h3>Goal</h3>
      <p>
        Capture the most cards. The game ends early once nobody can catch the leader
        {players === 2 && `, which here means ${cardsInPlay / 2 + 1} cards`}.
      </p>
      <h3>Each round</h3>
      <ul>
        <li>The leader plays first, face up. The others take turns answering. The highest card takes them all.</li>
        <li>Whoever wins the round leads the next one, so winning costs you the advantage.</li>
      </ul>
      <h3>Special cards</h3>
      <ul>
        <li>Aces are the lowest card, unless someone plays a joker in the same round. Then an ace beats everything.</li>
        <li>A tie for highest means war: everyone adds up to two face-down cards, and the next round takes the whole pot.</li>
      </ul>
    </>
  ),
  crazyeights: () => (
    <>
      <h3>Goal</h3>
      <p>Be the first to get rid of all your cards. Everyone starts with five, or seven when there are two players.</p>
      <h3>Your turn</h3>
      <ul>
        <li>Play a card with the same suit or the same number as the last one.</li>
        <li>An eight goes on anything, and you choose the suit that comes next.</li>
        <li>If you can&apos;t or don&apos;t want to play, draw a card. If it fits you may play a card after all, otherwise your turn is over.</li>
      </ul>
      <h3>Running out</h3>
      <p>When the stock is empty, the played cards are shuffled and used again. If nobody can move any more, the fewest cards win.</p>
    </>
  ),
  memory: ({ limit }) => (
    <>
      <h3>Goal</h3>
      <p>There are 12 pairs on the table, face down. {limit ? `Find them all in ${limit} turns or fewer.` : 'Collect the most. If you play alone, find them all in 26 turns or fewer.'}</p>
      <h3>Your turn</h3>
      <ul>
        <li>Turn over two cards. If they have the same number you keep them and go again.</li>
        <li>If they don&apos;t match they turn back over, and the next player is up.</li>
        <li>Watch the others too: everyone sees every card that is turned over.</li>
      </ul>
      <p>The computer forgets cards now and then, just like people do.</p>
    </>
  ),
  hearts: ({ limit = 50 }) => (
    <>
      <h3>Goal</h3>
      <p>Take as few points as you can. The game ends when someone reaches {limit}, and the lowest score wins.</p>
      <h3>Points</h3>
      <ul>
        <li>Every heart you take costs 1 point, and the queen of spades 13.</li>
        <li>Shooting the moon: if you take all of them, you get none and everyone else gets 26.</li>
      </ul>
      <h3>Each hand</h3>
      <ul>
        <li>First you pass three cards: to the left, then to the right, then across. Every fourth hand nobody passes.</li>
        <li>The two of clubs starts. Everyone plays one card, and must follow the suit if they can.</li>
        <li>The highest card of the suit that was led takes the trick and leads the next one. Aces are high.</li>
        <li>You can&apos;t lead a heart until one has been played, and the first trick can&apos;t hold any points, unless you have nothing else.</li>
      </ul>
    </>
  ),
  videopoker: (facts) => (
    <>
      <h3>Goal</h3>
      <ChipGoal {...facts} />
      <h3>Each hand</h3>
      <ul>
        <li>Bet, and get five cards. Choose the ones you want to hold.</li>
        <li>Draw replaces the others, once. Then your hand is paid out, or your bet is lost.</li>
      </ul>
      <h3>Prizes, times your bet</h3>
      <ul className="hand-ranks">
        <li><strong>250</strong> royal flush: ten to ace, same suit</li>
        <li><strong>50</strong> straight flush: five in a row, same suit</li>
        <li><strong>25</strong> four of a kind</li>
        <li><strong>9</strong> full house: three of a kind and a pair</li>
        <li><strong>6</strong> flush: five of the same suit</li>
        <li><strong>4</strong> straight: five in a row</li>
        <li><strong>3</strong> three of a kind</li>
        <li><strong>2</strong> two pair</li>
        <li><strong>1</strong> pair of jacks, queens, kings or aces</li>
      </ul>
    </>
  ),
  blackjack: (facts) => (
    <>
      <h3>Goal</h3>
      <ChipGoal {...facts} />
      <h3>Each hand</h3>
      <ul>
        <li>Get closer to 21 than the dealer without going over. Face cards are worth 10, and aces 1 or 11.</li>
        <li>An ace with a 10-value card is blackjack and pays 3 to 2.</li>
        <li>The dealer draws to 16 and stands on 17.</li>
      </ul>
      <h3>Your moves</h3>
      <ul>
        <li><strong>Hit</strong> takes a card. <strong>Stand</strong> stops.</li>
        <li><strong>Double</strong> doubles your bet, and you take exactly one more card.</li>
        <li><strong>Split</strong> turns two cards of equal value into two hands, each with its own bet. Split aces get one card each.</li>
      </ul>
    </>
  ),
  poker: () => (
    <>
      <h3>Goal</h3>
      <p>This is Texas Hold&apos;em. Make the best five-card hand from your two cards and the five on the table. Win everyone&apos;s chips to win the game.</p>
      <h3>Each hand</h3>
      <ul>
        <li>Two players must post blinds. They double every six hands.</li>
        <li>There is a round of betting before the flop (three cards), and after the flop, the turn and the river (one card each).</li>
        <li>Check or call to stay in, raise to make it cost more, or fold to give up the hand. If everyone else folds, you win the pot.</li>
      </ul>
      <h3>Hands, best first</h3>
      <ol className="hand-ranks">
        <li><strong>Straight flush</strong> five in a row, same suit</li>
        <li><strong>Four of a kind</strong></li>
        <li><strong>Full house</strong> three of a kind and a pair</li>
        <li><strong>Flush</strong> five of the same suit</li>
        <li><strong>Straight</strong> five in a row</li>
        <li><strong>Three of a kind</strong></li>
        <li><strong>Two pair</strong></li>
        <li><strong>Pair</strong></li>
        <li><strong>High card</strong></li>
      </ol>
    </>
  ),
  connectfour: () => (
    <>
      <h3>Goal</h3>
      <p>Be the first to get four of your discs in a row: across, up and down, or diagonally.</p>
      <h3>Your turn</h3>
      <ul>
        <li>Choose a column. Your disc falls to the lowest free place.</li>
        <li>A full column takes no more discs. If the whole board fills up, it&apos;s a draw.</li>
      </ul>
    </>
  ),
  checkers: () => (
    <>
      <h3>Goal</h3>
      <p>Take all of the other player&apos;s pieces, or leave them without a move.</p>
      <h3>Your turn</h3>
      <ul>
        <li>Pieces move one square forward, diagonally.</li>
        <li>Jump over a piece next to yours to take it. If you can jump you have to, but you may choose which jump.</li>
        <li>If the same piece can jump again, it goes on.</li>
      </ul>
      <h3>Kings</h3>
      <p>A piece that reaches the other side becomes a king, which ends your turn. Kings also move and jump backward.</p>
      <h3>Draws</h3>
      <p>It&apos;s a draw after 40 turns each in which nobody jumps or moves an ordinary piece.</p>
    </>
  ),
  battleship: () => (
    <>
      <h3>Goal</h3>
      <p>Sink the other fleet before yours is gone.</p>
      <h3>Hiding your ships</h3>
      <ul>
        <li>You have five ships, of 5, 4, 3, 3 and 2 cells. They can touch each other, but not overlap.</li>
        <li>Tap a ship, then tap where its top or left end should go. You can also turn it, or shuffle the fleet.</li>
      </ul>
      <h3>Firing</h3>
      <ul>
        <li>Take turns firing one shot. You see right away whether it hit.</li>
        <li>A ship sinks when all of its cells are hit, and then you see where it was.</li>
      </ul>
    </>
  ),
  minesweeper: () => (
    <>
      <h3>Goal</h3>
      <p>Open every cell that has no mine. Opening a mine ends the game.</p>
      <h3>Finding the mines</h3>
      <ul>
        <li>A number tells how many of the eight cells around it have a mine.</li>
        <li>The first cell you open is always safe, and so are the ones around it.</li>
        <li>Mark mines with a flag: right-click, or turn on flag mode. Cells with a flag can&apos;t be opened by accident.</li>
        <li>Once a number has as many flags around it, click it to open the rest of its neighbors.</li>
      </ul>
      <h3>Levels</h3>
      <p>Easy has 10 mines, medium 24 and hard 42. All of them count for the leaderboard.</p>
    </>
  ),
  twenty48: () => (
    <>
      <h3>Goal</h3>
      <p>Make a tile of 2048. After that you can go on for a higher score.</p>
      <h3>Moving</h3>
      <ul>
        <li>Swipe, or use the arrow keys. All tiles slide to that side.</li>
        <li>Two equal tiles that meet become one of twice the value, which is added to your score.</li>
        <li>After every move a new 2 or, now and then, a 4 appears.</li>
        <li>The game is over when the board is full and nothing fits together.</li>
      </ul>
    </>
  ),
  dominoes: ({ goal = 100 }) => (
    <>
      <h3>Goal</h3>
      <p>Be the first to score {goal} points, over as many rounds as it takes.</p>
      <h3>Your turn</h3>
      <ul>
        <li>Everyone starts with seven tiles, or five if there are more than two players.</li>
        <li>Add a tile to either end of the line. The numbers that touch must be the same.</li>
        <li>If nothing fits, you draw until something does. If there is nothing left to draw, you pass.</li>
      </ul>
      <h3>Scoring</h3>
      <ul>
        <li>Whoever plays their last tile wins the round, and scores all the pips the others still hold.</li>
        <li>If nobody can play, the fewest pips win the round, less the pips of the winner&apos;s own tiles. If that&apos;s a tie, nobody scores.</li>
        <li>The winner of a round starts the next one.</li>
      </ul>
    </>
  ),
  allfives: ({ goal = 150 }) => (
    <>
      <h3>Goal</h3>
      <p>Be the first to score {goal} points. Unlike in ordinary dominoes, most of them come during the round.</p>
      <h3>Scoring as you play</h3>
      <ul>
        <li>Add up the open ends after your tile. If that&apos;s a multiple of five, you score it.</li>
        <li>A double at an end counts both of its halves.</li>
      </ul>
      <h3>Your turn</h3>
      <ul>
        <li>Everyone starts with seven tiles, or five if there are more than two players. The numbers that touch must be the same.</li>
        <li>The first double can grow in four directions, once there is a tile on its left and its right.</li>
        <li>If nothing fits, you draw until something does. If there is nothing left to draw, you pass.</li>
      </ul>
      <h3>End of a round</h3>
      <p>Whoever plays their last tile also scores the pips the others still hold, rounded to a multiple of five. If nobody can play, the fewest pips win.</p>
    </>
  ),
  anderson: () => (
    <>
      <h3>Goal</h3>
      <p>It&apos;s like golf: you don&apos;t want points. Get rid of your cards, because what you still hold when someone runs out counts against you. The first to reach 1,000 points loses, and whoever has the fewest then wins.</p>
      <h3>Your turn</h3>
      <ul>
        <li>Play a card with the same color or the same face as the last one. Wild cards, the black ones, go on anything, and you choose the next color.</li>
        <li>If nothing fits, draw one card. If that one fits, play it. If not, your turn is over.</li>
        <li>When someone has one card left, the game announces it. The last card doesn&apos;t do anything any more: it just wins the round.</li>
      </ul>
      <h3>Out of turn</h3>
      <HouseRule cards={[['Four', 'Blue'], ['Four', 'Blue']]} name="Jump in">If you have exactly the same card as the last one, play it at any time. The game goes on from you.</HouseRule>
      <h3>Two at once</h3>
      <HouseRule cards={[['DrawFour', 'Green'], ['DrawFour', 'Green']]} name="Double stack">You can play two identical cards together. They count twice, so these make 8.</HouseRule>
      <HouseRule cards={[['Reverse', 'Yellow'], ['Reverse', 'Yellow']]} name="Double reverse">You play again.</HouseRule>
      <HouseRule cards={[['WildReverseDrawFour'], ['WildReverseDrawFour']]} name="Double wild reverse">You play again, but the 8 or 16 cards come back to you, too. Be careful: if you don&apos;t have another draw card to pass them on, you have to draw them yourself.</HouseRule>
      <h3>Draw cards</h3>
      <p>The next player draws that many and loses their turn, unless they add a draw card that is at least as high. It also has to be wild, or have the same color or face. Then the total goes to the player after them: a red +4 on a red +2 makes 6.</p>
      <HouseRule cards={[['DrawTwo', 'Red'], ['DrawFour', 'Blue']]} name="+2 and +4">Have a color, and go on the same color or face.</HouseRule>
      <HouseRule cards={[['WildDrawSix'], ['WildDrawTen']]} name="Wild +6 and +10">Go on anything.</HouseRule>
      <HouseRule cards={[['WildReverseDrawFour'], ['WildReverseDrawEight']]} name="Wild reverse +4 and +8">These turn the direction around first, so they hit the player before you.</HouseRule>
      <h3>Special cards</h3>
      <HouseRule cards={[['Zero', 'Green']]} name="Zero">Everyone passes their hand on in the direction of play, including those who are out.</HouseRule>
      <HouseRule cards={[['Seven', 'Yellow']]} name="Seven">Swap hands with someone.</HouseRule>
      <HouseRule cards={[['Ten', 'Red']]} name="Ten">Play again.</HouseRule>
      <HouseRule cards={[['Skip', 'Blue']]} name="Skip">The next player loses their turn. With two players, you play again.</HouseRule>
      <HouseRule cards={[['SkipEveryone', 'Green']]} name="Skip everyone">Play again.</HouseRule>
      <HouseRule cards={[['Reverse', 'Yellow']]} name="Reverse">Turns the direction around. With only two players left, the other one is next as usual, and it just changes which way a zero passes the hands.</HouseRule>
      <HouseRule cards={[['DiscardAll', 'Red']]} name="Discard all">Throw away all your cards of its color.</HouseRule>
      <HouseRule cards={[['WildDiscardAll']]} name="Wild discard all">Throw away all your cards of a color you choose.</HouseRule>
      <HouseRule cards={[['WildRoulette']]} name="Wild color roulette">You name a color. The next player draws until it turns up, and loses their turn.</HouseRule>
      <HouseRule cards={[['WildSuddenDeath']]} name="Sudden death">Everyone draws until they have 24 cards, in the order of play. Whoever played it draws last.</HouseRule>
      <h3>Out</h3>
      <p>With 25 cards you&apos;re out, and all 25 count against you at the end of the round. A zero can bring you a smaller hand before that, and then you&apos;re back. If only one player is left, they win the round.</p>
      <p>Whoever wins a round gets 0 points for it, even with cards left.</p>
      <h3>Points</h3>
      <table className="points">
        <thead><tr><th>Card</th><th>Points</th></tr></thead>
        <tbody>
          {[
            [[['Zero', 'Green'], ['Seven', 'Yellow'], ['Ten', 'Red']], 'Numbers', 'What they show: 0 to 10'],
            [[['Skip', 'Blue'], ['SkipEveryone', 'Green'], ['Reverse', 'Yellow'], ['DiscardAll', 'Red'], ['DrawTwo', 'Blue'], ['DrawFour', 'Green']], 'Other cards with a color', '15'],
            [[['WildReverseDrawFour'], ['WildDrawSix'], ['WildReverseDrawEight'], ['WildDrawTen'], ['WildRoulette'], ['WildDiscardAll']], 'Wild cards', '25'],
            [[['WildSuddenDeath']], 'Sudden death', '50'],
          ].map(([cards, name, points]) => (
            <tr key={name}><td>{name}<HouseCards cards={cards} /></td><td>{points}</td></tr>
          ))}
        </tbody>
      </table>
      <p>On the leaderboard, a win is finishing a solo game with the fewest points.</p>
    </>
  ),
  mexicantrain: () => (
    <>
      <h3>Goal</h3>
      <p>Get rid of your tiles. The pips you are left with count against you, and the lowest total after five rounds wins.</p>
      <h3>The trains</h3>
      <ul>
        <li>Every train starts from the engine, a double in the middle: 9-9 in the first round, then 8-8, down to 5-5.</li>
        <li>Play one tile a turn on your own train or on the Mexican train, which belongs to everyone.</li>
        <li>If nothing fits, draw a tile. If that doesn&apos;t fit either, your train opens, and everyone may play on it until you play on it yourself.</li>
      </ul>
      <h3>Doubles</h3>
      <p>A double has to be covered with another tile right away. If you can&apos;t, the next players have to, before they can play anything else. You may also finish the round with a double.</p>
      <h3>End of a round</h3>
      <p>The round ends when someone runs out of tiles, or when nobody can play or draw.</p>
    </>
  ),
  fortytwo: () => (
    <>
      <h3>Goal</h3>
      <p>Play with the partner across from you. The first team with seven marks wins.</p>
      <h3>Points</h3>
      <p>A hand is worth 42 points: one for each of the seven tricks, ten each for 5-5 and 6-4, and five each for 5-0, 4-1 and 3-2.</p>
      <h3>Bidding</h3>
      <ul>
        <li>Everyone gets one chance to bid how many points their team will take, from 30 to 42. If all pass, the dealer has to bid 30 or more.</li>
        <li>84 also means all 42 points, but for two marks.</li>
        <li>The highest bidder chooses the trumps: a number, all doubles, or none.</li>
        <li>If their team makes the bid it gets the mark, otherwise the other team does.</li>
      </ul>
      <h3>Tricks</h3>
      <ul>
        <li>The higher number of the first tile is the suit that everyone must follow if they can. Tiles with the trump number are always trumps.</li>
        <li>The highest trump wins, or else the highest tile of the suit. The double is the highest of its suit.</li>
        <li>Whoever takes the trick leads the next one. The hand ends as soon as the bid is made or lost.</li>
      </ul>
    </>
  ),
};

// A button that deals out the game's rules card. The 3D room stops drawing while it's being read.
const Rules = ({ game, title, facts = {} }) => {
  const [open, setOpen] = useState(false);
  const dialogRef = useRef(null);
  const { room } = useArcade();

  useEffect(() => {
    if (!open) return undefined;
    dialogRef.current.showModal();
    room?.rest(true);
    return () => room?.rest(false);
  }, [open, room]);

  const Text = RULES[game];
  const close = () => dialogRef.current.close();

  return (
    <>
      <button className="button quiet" aria-haspopup="dialog" onClick={() => setOpen(true)}>Rules</button>
      {open && createPortal(
        <dialog
          ref={dialogRef}
          className={`rules-card ${game}`}
          aria-labelledby="rules-title"
          onClose={() => setOpen(false)}
          onClick={(e) => e.target === e.currentTarget && close()} // The backdrop
        >
          <div className="rules-turn" onAnimationEnd={(e) => e.currentTarget.classList.add('landed')}>
            <div className="rules-front">
              <header>
                <h2 id="rules-title">{title} rules</h2>
                <button className="button quiet" onClick={close}>Close</button>
              </header>
              <div className="rules-text" tabIndex={0} role="group" aria-label="Rules"><Text {...facts} /></div>
            </div>
            <div className="rules-back" aria-hidden="true" />
          </div>
        </dialog>,
        document.body
      )}
    </>
  );
};

export default Rules;
