import { useObservatoryStore } from '../store/observatoryStore';

export function IntroOverlay() {
  const introComplete = useObservatoryStore((state) => state.introComplete);
  const setIntroComplete = useObservatoryStore((state) => state.setIntroComplete);
  const setMode = useObservatoryStore((state) => state.setMode);
  if (introComplete) return null;
  const enter = () => {
    if (!window.location.hash.includes('mode=')) setMode('cutaway');
    setIntroComplete(true);
  };
  return (
    <section className="intro-overlay" aria-label="Observatory intro">
      <div className="intro-copy">
        <h1>LITHOSPHERE</h1>
        <p>Deep Earth Observatory</p>
        <span>Drag to orbit. Scroll to inspect depth.</span>
        <div className="intro-actions">
          <button className="primary" onClick={enter}>
            Enter observatory
          </button>
          <button onClick={enter}>Skip intro</button>
        </div>
      </div>
      <div className="intro-seismogram" aria-hidden="true">
        {Array.from({ length: 84 }, (_, index) => (
          <span key={index} style={{ height: `${8 + Math.abs(Math.sin(index * 0.45) * Math.cos(index * 0.09)) * 54}px` }} />
        ))}
      </div>
    </section>
  );
}
