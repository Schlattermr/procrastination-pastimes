import PixelArt from '../../components/PixelArt';
import PlayingCard from '../cards/PlayingCard';
import Domino from '../dominoes/Domino';

// One of the pictures of a game in catalog.js
const Picture = ({ card }) => {
  if (card.domino) return <Domino tile={card.domino} className="card" />;
  if (card.number) return <PlayingCard card={card} />;
  return (
    <div className="card picture" style={{ color: card.color }} role="img">
      {card.sprite ? <PixelArt name={card.sprite} /> : card.text}
    </div>
  );
};

export default Picture;
