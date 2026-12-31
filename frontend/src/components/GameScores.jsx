const PLACES = ['1st', '2nd', '3rd', '4th', '5th'];

const GameScores = ({ game, leaders }) => {
  if (!leaders) return <p className="muted">{leaders === null ? 'Loading…' : "The leaderboard isn't available right now."}</p>;
  const rows = leaders.filter((row) => row.GameName === game.name);
  if (rows.length === 0) return <p className="muted">No wins yet. Be the first!</p>;
  return (
    <ol className="score-list">
      {rows.map(({ Username, Wins }, i) => (
        <li key={Username}><span>{PLACES[i]}</span><span className="score-name">{Username}</span><span>{Wins}</span></li>
      ))}
    </ol>
  );
};

export default GameScores;
