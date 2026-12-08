import type { Meta, StoryObj } from '@storybook/react-vite';
import { Gantt } from './Gantt';

const meta = {
  title: 'Gantt',
  component: Gantt,
  args: { label: 'Project Alpha' },
} satisfies Meta<typeof Gantt>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Empty: Story = {};
