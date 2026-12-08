import type { Preview } from '@storybook/react-vite';
import '../src/styles.css';

const preview: Preview = {
  parameters: {
    controls: { matchers: { color: /(background|color)$/i, date: /Date$/i } },
    // Any axe violation fails the story test (and the CI run).
    a11y: { test: 'error' },
  },
  tags: ['autodocs'],
};

export default preview;
