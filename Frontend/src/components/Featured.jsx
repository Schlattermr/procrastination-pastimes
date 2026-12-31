import HouseCard from '../games/cards/HouseCard';
import Rules from '../games/shared/Rules';
import { FlowLink } from '../PageFlow';

const CARDS = [['WildReverseDrawEight'], ['Seven', 'Red'], ['WildSuddenDeath'], ['Zero', 'Blue'], ['WildDrawTen']];

// The poster for our own game, in the middle of the first thing visitors see
const Featured = () => (
  <section className="poster anderson" aria-labelledby="poster-title">
    <div className="poster-fan" aria-hidden="true">
      {CARDS.map(([face, color], i) => <HouseCard key={face} card={{ face, color }} style={{ '--i': i - 2 }} />)}
    </div>
    <p className="poster-new">New: the family game</p>
    <h2 id="poster-title">House of Anderson</h2>
    <p>Pile it on, jump in, swap hands. Just don&apos;t be the first to 1,000 points.</p>
    <div className="stop-buttons">
      <FlowLink to="/anderson" className="button">Play now</FlowLink>
      <Rules game="anderson" title="House of Anderson" />
    </div>
  </section>
);

export default Featured;
