import { Suspense } from 'react';
import useWallStore from './store/useWallStore';
import MaterialSelector from './components/MaterialSelector';
import LayerList from './components/LayerList';
import View2D from './components/View2D';
import View3D from './components/View3D';
import RValuePanel from './components/RValuePanel';
import './App.css';

function App() {
  const { settings, setViewMode, setUnitSystem } = useWallStore();

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <h1 className="app-title">Wall Enclosure Builder</h1>
        <div className="header-controls">
          {/* View mode toggle */}
          <div className="toggle-group">
            <button
              className={`toggle-btn ${settings.viewMode === '2d' ? 'active' : ''}`}
              onClick={() => setViewMode('2d')}
            >
              2D
            </button>
            <button
              className={`toggle-btn ${settings.viewMode === '3d' ? 'active' : ''}`}
              onClick={() => setViewMode('3d')}
            >
              3D
            </button>
          </div>

          {/* Unit toggle */}
          <div className="toggle-group">
            <button
              className={`toggle-btn ${settings.unitSystem === 'imperial' ? 'active' : ''}`}
              onClick={() => setUnitSystem('imperial')}
            >
              Imperial
            </button>
            <button
              className={`toggle-btn ${settings.unitSystem === 'metric' ? 'active' : ''}`}
              onClick={() => setUnitSystem('metric')}
            >
              Metric
            </button>
          </div>

        </div>
      </header>

      {/* Main content */}
      <main className="app-main">
        {/* Left panel - Material selector and layer list */}
        <aside className="left-panel">
          <div className="material-selector-wrapper">
            <MaterialSelector />
          </div>
          <div className="layer-list-wrapper">
            <LayerList />
          </div>
        </aside>

        {/* Center - View area */}
        <section className="view-area">
          <Suspense
            fallback={
              <div className="loading">
                <span>Loading...</span>
              </div>
            }
          >
            {settings.viewMode === '2d' ? <View2D /> : <View3D />}
          </Suspense>
        </section>

        {/* Right panel - R-value summary */}
        <aside className="right-panel">
          <RValuePanel />
        </aside>
      </main>
    </div>
  );
}

export default App;
