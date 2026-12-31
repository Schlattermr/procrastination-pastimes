import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, expect, test, vi } from 'vitest';
import App from './App';

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => [] })));
});

test.each([
  ['/', 'Procrastination Pastimes'],
  ['/login', 'Login'],
  ['/register', 'Register'],
  ['/waiting-room', 'Waiting Area'],
])('%s renders the "%s" heading', async (path, heading) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
  expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
});

test.each(['/war', '/solitaire'])('%s renders the game', async (path) => {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>
  );
  expect(await screen.findByRole('button', { name: 'Go to Homepage' })).toBeInTheDocument();
});
