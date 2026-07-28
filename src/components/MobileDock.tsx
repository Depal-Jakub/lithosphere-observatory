import type { RenderMode } from '../types';
import { useObservatoryStore } from '../store/observatoryStore';
import { Icon } from './Icon';

const items: Array<{ label: string; mode?: RenderMode; tool?: 'transect'; icon: Parameters<typeof Icon>[0]['name'] }> = [
  { label: 'Orbit', mode: 'surface', icon: 'globe' },
  { label: 'Slice', mode: 'cutaway', icon: 'slice' },
  { label: 'Transect', tool: 'transect', icon: 'transect' },
  { label: 'Seismic', mode: 'seismic', icon: 'wave' },
  { label: 'Borehole', mode: 'boreholes', icon: 'borehole' },
  { label: 'Reset', icon: 'reset' },
];

export function MobileDock() {
  const mode = useObservatoryStore((state) => state.mode);
  const activeTool = useObservatoryStore((state) => state.activeTool);
  const setMode = useObservatoryStore((state) => state.setMode);
  const setActiveTool = useObservatoryStore((state) => state.setActiveTool);
  const resetView = useObservatoryStore((state) => state.resetView);
  return (
    <nav className="mobile-dock" aria-label="Mobile tools">
      {items.map((item) => {
        const active = (item.mode && mode === item.mode) || (item.tool && activeTool === item.tool);
        return (
          <button
            key={item.label}
            className={active ? 'active' : ''}
            onClick={() => {
              if (item.mode) setMode(item.mode);
              if (item.tool) {
                setMode('cutaway');
                setActiveTool(item.tool);
              }
              if (item.label === 'Reset') resetView();
            }}
          >
            <Icon name={item.icon} />
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}
