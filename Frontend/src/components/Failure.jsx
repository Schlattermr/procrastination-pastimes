import { Component } from 'react';
import { FlowLink } from '../PageFlow';

// Without this, one mistake in a game would take the whole page away. App.jsx gives it the path as its key, so another page starts fresh.
class Failure extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="auth" role="alert">
        <h1>Out of order</h1>
        <p>Something went wrong on this page. Your game is still on the server, so trying again usually brings it back.</p>
        <button className="button" onClick={() => this.setState({ failed: false })}>Try again</button>
        <FlowLink to="/homepage" className="button quiet">Back to the arcade</FlowLink>
      </div>
    );
  }
}

export default Failure;
