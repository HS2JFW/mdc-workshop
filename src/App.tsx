import { MoralCenterDashboard } from './components/MoralCenterDashboard';
import { PolicyNlpSentimentDashboardView } from './components/moral-center/views/PolicyNlpSentimentDashboardView';
import { logoutSystem } from './components/moral-center/utils/adminAuthService';

function App() {
  const isNlpEmbedPanel =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('page') === 'policy-nlp-sentiment' &&
    new URLSearchParams(window.location.search).get('embed') === 'panel';

  if (isNlpEmbedPanel) {
    return <PolicyNlpSentimentDashboardView embedded />;
  }

  const handleLogout = () => {
    logoutSystem();
  };

  return <MoralCenterDashboard onLogout={handleLogout} />;
}

export default App;
