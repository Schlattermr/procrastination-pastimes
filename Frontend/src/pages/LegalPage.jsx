import { Link } from 'react-router-dom';
import Close from '../components/Close';
import { CONTACT, IS_DRAFT, LAW, OWNER, UPDATED } from '../legal';

const Contact = () => (CONTACT ? <a href={`mailto:${CONTACT}`}>{CONTACT}</a> : '[contact address]');
const owner = OWNER || '[name of the owner]';

const Privacy = () => (
  <>
    <p>Procrastination Pastimes is run by {owner} (&ldquo;we&rdquo;). You can play without an account and without telling us who you are. There are no ads and no trackers, and we don&apos;t sell or share your information for advertising.</p>

    <h2>What we keep</h2>
    <ul>
      <li><strong>Your account, if you make one:</strong> your username, and your password in a scrambled form (a bcrypt hash) that we can&apos;t turn back. We don&apos;t ask for your real name or email address.</li>
      <li><strong>Your results, if you&apos;re logged in:</strong> which games you finished and when, whether you won, and your number of moves in Solitaire.</li>
      <li><strong>Games in progress:</strong> the cards, boards and moves, what you write and draw in Scribble Gossip, and the name you type in to play with others. They are removed some time after nobody has played them for 7 days, or 6 hours for games with several players.</li>
      <li><strong>Your login:</strong> a scrambled code and which account it belongs to. It stops working when you log out, or after 8 hours without activity.</li>
      <li><strong>Your IP address:</strong> held briefly in the server&apos;s memory to limit how many games and logins one address can start. If someone enters a wrong password, the address is also written to the server&apos;s log, so we can spot people guessing passwords.</li>
    </ul>

    <h2>What others can see</h2>
    <p>Your username and wins can appear on the leaderboard, and your moves in the daily Solitaire scores. People in the same game see the name you typed in, and what you wrote and drew in Scribble Gossip once the books are opened. Don&apos;t use your real name if you&apos;d rather keep it private.</p>

    <h2>What stays in your browser</h2>
    <p>Logging in sets one cookie, which keeps you logged in and does nothing else. Your browser also remembers your settings, the name you last played with, and which games you were in. Clearing this site&apos;s data in your browser removes all of it.</p>

    <h2>Why we use it</h2>
    <p>We use your account, results and games to run the arcade for you, as the <Link to="/terms">terms</Link> describe. We use IP addresses because we have a legitimate interest in keeping the site safe. We don&apos;t use any of it to make automated decisions about you.</p>

    <h2>Who else handles it</h2>
    <p>The company that hosts our server stores this information for us. It may be in another country than yours. Otherwise we only hand information over if the law requires it.</p>
    <p>Nothing is for sale at the moment. If that changes, a payment company will handle your card details, and we&apos;ll update this page first.</p>

    <h2>How long we keep it</h2>
    <p>We keep your account and results until you delete your account, and log entries only for as long as we need them to deal with abuse.</p>

    <h2>Your choices</h2>
    <p>You can see your results on <Link to="/record">your record</Link>, and delete your account at the bottom of that page. That removes your username, password and results right away. Games in progress aren&apos;t linked to your account, and go away by themselves.</p>
    <p>Write to <Contact /> to get a copy of your information, correct it, or object to how we use it. We don&apos;t have your email address, so we&apos;ll first ask you to show that the account is yours. We answer within a month, and it&apos;s free.</p>
    <p>Depending on where you live, such as in the EU, the UK or California, the law may give you these and other rights. You can also complain to your data protection authority.</p>

    <h2>Children</h2>
    <p>Accounts are for people of 13 and older, or older still where the law asks for it. If a younger child has made one, write to us and we&apos;ll delete it.</p>

    <h2>Changes</h2>
    <p>If this policy changes, we&apos;ll post the new one here with a new date. We&apos;ll announce big changes on the site before they start.</p>
  </>
);

const Terms = () => (
  <>
    <p>These are the rules for using Procrastination Pastimes, run by {owner} (&ldquo;we&rdquo;). By playing here you agree to them. If you don&apos;t, please don&apos;t use the site.</p>

    <h2>Your account</h2>
    <ul>
      <li>You can play without one. To make one, you have to be at least 13, or older where the law asks for it. If you&apos;re under 18, ask a parent or guardian to read this with you.</li>
      <li>Keep your password to yourself. There is no way to recover it by email, because we don&apos;t have your address.</li>
      <li>Pick a username that isn&apos;t hateful, obscene, or meant to pass for someone else.</li>
    </ul>

    <h2>Fair play</h2>
    <p>Please don&apos;t cheat, play with bots, harass other players, break into accounts, or try to overload or damage the site. Found a security problem? Tell us at <Contact /> rather than using it.</p>

    <h2>Play chips are not money</h2>
    <p>The casino games are only for fun. Chips have no value. You can&apos;t buy them, sell them, or exchange them for money or prizes, and winning here says nothing about winning at real gambling.</p>

    <h2>Paying for things</h2>
    <p>The arcade is free, and nothing is for sale at the moment. If we start selling extras, you&apos;ll see the full price before you pay. They will only change how things look, and never help anyone win. The <Link to="/refunds">refund policy</Link> will apply.</p>

    <h2>What belongs to whom</h2>
    <p>The site&apos;s code, art, music and original names belong to us or to the people who let us use them. You may use the site for yourself, and share pictures and videos of your games. We aren&apos;t connected to any maker of board or card games.</p>

    <h2>When things go wrong</h2>
    <p>We do our best, but we offer the site as it is. It may be unavailable, have mistakes, or lose games and scores. We may change or stop games, or the whole site.</p>
    <p>As far as the law allows, we aren&apos;t responsible for indirect losses, and our total responsibility to you is limited to what you paid us in the 12 months before. Nothing here limits responsibility that the law doesn&apos;t let us limit, or takes away your rights as a consumer.</p>

    <h2>Ending it</h2>
    <p>You can stop at any time, and delete your account at the bottom of <Link to="/record">your record</Link>. We may block or delete accounts that break these rules. Unless it&apos;s urgent or serious, we&apos;ll warn you first if we can.</p>

    <h2>The law and changes</h2>
    <p>The law of {LAW || '[state or country]'} applies. If you&apos;re a consumer, you also keep the protection of the law where you live, and can go to court there.</p>
    <p>If these terms change, we&apos;ll post the new ones here with a new date, and announce big changes on the site before they start. Questions? Write to <Contact />.</p>
  </>
);

const Refunds = () => (
  <>
    <p>Nothing is for sale in the arcade at the moment. This is what will apply to anything we sell, such as a supporter pass.</p>

    <h2>14 days to change your mind</h2>
    <p>You can get all of your money back within 14 days of paying. You don&apos;t have to give a reason, and it doesn&apos;t matter if you&apos;ve already used what you bought.</p>

    <h2>After 14 days</h2>
    <p>We&apos;ll still give you your money back if:</p>
    <ul>
      <li>you were charged twice, or for something you didn&apos;t order;</li>
      <li>what you bought doesn&apos;t work as described, and we can&apos;t fix it within a reasonable time.</li>
    </ul>

    <h2>How to ask</h2>
    <p>Write to <Contact /> with your username, the date, and the email address or number on your receipt. Never send us your card number.</p>

    <h2>What happens next</h2>
    <ul>
      <li>We send the money back within 14 days of your request, to the card or account you paid with. Your bank may need some more days to show it.</li>
      <li>The extras you bought are then removed from your account. Your results and achievements stay.</li>
    </ul>
    <p>If a payment looks wrong, please write to us before you dispute it with your bank. It&apos;s usually faster.</p>

    <h2>Your legal rights</h2>
    <p>This policy comes on top of the rights the law gives you where you live, and doesn&apos;t replace any of them.</p>
  </>
);

const PAGES = {
  privacy: { title: 'Privacy policy', Text: Privacy },
  terms: { title: 'Terms of use', Text: Terms },
  refunds: { title: 'Refund policy', Text: Refunds },
};

const LegalPage = ({ name }) => {
  const { title, Text } = PAGES[name];
  return (
    <article className="auth legal">
      <Close />
      <h1>{title}</h1>
      {IS_DRAFT && <p className="draft"><strong>This is a draft.</strong> The owner&apos;s details still have to be filled in.</p>}
      <p className="muted">Last changed on {UPDATED}</p>
      <Text />
      <LegalLinks />
    </article>
  );
};

export const LegalLinks = () => (
  <nav className="legal-links" aria-label="Policies">
    <Link to="/privacy">Privacy</Link>
    <Link to="/terms">Terms</Link>
    <Link to="/refunds">Refunds</Link>
  </nav>
);

export default LegalPage;
