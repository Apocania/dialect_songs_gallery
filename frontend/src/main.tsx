import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './app/App';
import { SiteMotionProvider } from './app/motion';
import { ContentProvider } from './content/ContentProvider';
import { PlayerProvider } from './audio/PlayerProvider';
import './styles/global.css';
import './styles/appearance.css';
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <ContentProvider>
        <PlayerProvider>
          <SiteMotionProvider>
            <App />
          </SiteMotionProvider>
        </PlayerProvider>
      </ContentProvider>
    </BrowserRouter>
  </StrictMode>,
);
