import { render } from 'preact';

const root = document.getElementById('app');
if (!root) throw new Error('Missing app mount element');

render(
  <main>
    <h1>Browser 4X</h1>
    <p>The game is in foundation development. A playable match is not available yet.</p>
  </main>,
  root,
);
