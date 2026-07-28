import type { ObservatoryData } from '../types';
import { useObservatoryStore } from '../store/observatoryStore';
import { formatCoord } from '../utils/coordinates';

export function DataTable({ data }: { data: ObservatoryData }) {
  const open = useObservatoryStore((state) => state.dataTableOpen);
  const setOpen = useObservatoryStore((state) => state.setDataTableOpen);
  const setSelected = useObservatoryStore((state) => state.setSelected);
  if (!open) return null;
  const events = [...data.earthquakes.events].sort((a, b) => b.magnitude - a.magnitude).slice(0, 60);
  return (
    <section className="modal-panel data-modal" role="dialog" aria-modal="true" aria-labelledby="data-title">
      <div className="modal-inner wide">
        <div className="modal-title">
          <h2 id="data-title">Accessible Data Table</h2>
          <button onClick={() => setOpen(false)}>Close</button>
        </div>
        <p>Keyboard-selectable alternatives for dense seismic and borehole objects.</p>
        <div className="table-wrap">
          <table>
            <caption>Largest earthquakes in the local USGS catalog snapshot</caption>
            <thead>
              <tr>
                <th>ID</th>
                <th>Magnitude</th>
                <th>Depth</th>
                <th>Location</th>
                <th>Mechanism</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id}>
                  <td>{event.id}</td>
                  <td>{event.magnitude.toFixed(1)}</td>
                  <td>{event.depthKm.toFixed(1)} km</td>
                  <td>
                    {formatCoord(event.latitude, 'lat')} {formatCoord(event.longitude, 'lon')}
                  </td>
                  <td>{event.mechanism}</td>
                  <td>
                    <button onClick={() => setSelected({ type: 'earthquake', id: event.id })}>Select</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="table-wrap compact-table">
          <table>
            <caption>Borehole summary</caption>
            <thead>
              <tr>
                <th>ID</th>
                <th>Region</th>
                <th>Max depth</th>
                <th>Path</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {data.boreholes.boreholes.map((borehole) => (
                <tr key={borehole.id}>
                  <td>{borehole.id}</td>
                  <td>{borehole.region}</td>
                  <td>{borehole.maxDepthKm.toFixed(2)} km</td>
                  <td>{borehole.deviated ? 'deviated' : 'vertical'}</td>
                  <td>
                    <button onClick={() => setSelected({ type: 'borehole', id: borehole.id })}>Select</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
