import type { Metadata } from 'next';
import appIcon from './app-icon.png';
import '@fontsource-variable/inter';
import '@fontsource-variable/plus-jakarta-sans';
import '@fontsource-variable/jetbrains-mono';
import './styles/base.css';
import './styles/workspace.css';
import './styles/theme.css';
import './styles/shell.css';
import './styles/dashboard.css';
import './styles/program.css';
import './styles/community.css';
import './styles/map-ui.css';

export const metadata: Metadata = {
  title: 'УЛЕТАЙ — админка',
  description: 'Панель управления контентом фестиваля УЛЕТАЙ.',
  icons: { icon: appIcon.src, apple: appIcon.src },
  robots: {
    index: false,
    follow: false,
  },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
