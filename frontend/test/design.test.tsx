import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, test, vi } from 'vitest';
import { ThemeProvider, useTheme } from '../src/context/ThemeContext';
import { Button, IconButton } from '../src/components/common/Button';
import { Input } from '../src/components/common/Input';

function Toggle() {
  const { theme, toggleTheme } = useTheme();
  return <button onClick={toggleTheme}>{theme}</button>;
}
const mount = () =>
  render(
    <ThemeProvider>
      <Toggle />
    </ThemeProvider>,
  );
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});
test('dark default, toggle and reload', () => {
  mount();
  fireEvent.click(screen.getByText('dark'));
  cleanup();
  mount();
  expect(screen.getByText('light')).toBeTruthy();
});
test('valid legacy preference migrates without clearing other keys', () => {
  localStorage.setItem('omniwear-theme', 'light');
  localStorage.setItem('other', 'keep');
  mount();
  expect(localStorage.getItem('gamehub-theme')).toBe('light');
  expect(localStorage.getItem('other')).toBe('keep');
  fireEvent.click(screen.getByText('light'));
  cleanup();
  mount();
  expect(screen.getByText('dark')).toBeTruthy();
});
test('reject invalid preference', () => {
  localStorage.setItem('gamehub-theme', 'invalid');
  mount();
  expect(screen.getByText('dark')).toBeTruthy();
});
test('blocked storage keeps in-memory theme', () => {
  const deny = () => {
    throw new Error('denied');
  };
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(deny);
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(deny);
  mount();
  fireEvent.click(screen.getByText('dark'));
  expect(document.documentElement.classList.contains('light')).toBe(true);
});
test('button variants are non-submit and pending controls block activation', () => {
  const click = vi.fn();
  render(
    <form>
      {(['primary', 'secondary', 'outline', 'ghost', 'danger'] as const).map(
        (variant) => (
          <Button key={variant} variant={variant}>
            {variant}
          </Button>
        ),
      )}
      <Button loading onClick={click}>
        Pending
      </Button>
      <Button disabled onClick={click}>
        Disabled
      </Button>
      <IconButton aria-label="Close">×</IconButton>
    </form>,
  );
  for (const b of screen.getAllByRole('button'))
    expect(b.getAttribute('type')).toBe('button');
  for (const name of ['Pending', 'Disabled'])
    fireEvent.click(screen.getByText(name));
  expect(click).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Close' })).toBeTruthy();
});
test('field binds label and announced error', () => {
  render(<Input label="Tên" error="Required" />);
  const input = screen.getByLabelText('Tên');
  expect(input.getAttribute('aria-invalid')).toBe('true');
  expect(input.getAttribute('aria-describedby')).toBe(
    screen.getByRole('alert').id,
  );
});
