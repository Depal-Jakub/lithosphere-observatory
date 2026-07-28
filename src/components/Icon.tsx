interface IconProps {
  name:
    | 'globe'
    | 'slice'
    | 'layers'
    | 'wave'
    | 'borehole'
    | 'volume'
    | 'transect'
    | 'target'
    | 'reset'
    | 'export'
    | 'play'
    | 'pause'
    | 'previous'
    | 'next'
    | 'info'
    | 'table'
    | 'fullscreen'
    | 'probe'
    | 'measure';
}

export function Icon({ name }: IconProps) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="icon">
      {name === 'globe' && (
        <>
          <circle cx="12" cy="12" r="8.5" {...common} />
          <path d="M3.5 12h17M12 3.5c2.2 2.4 3.2 5.2 3.2 8.5s-1 6.1-3.2 8.5M12 3.5C9.8 5.9 8.8 8.7 8.8 12s1 6.1 3.2 8.5" {...common} />
        </>
      )}
      {name === 'slice' && (
        <>
          <path d="M5 19 19 5M7 6.5A8 8 0 0 1 17.5 17" {...common} />
          <path d="M6 15.5a8 8 0 0 0 7.5 2.3" {...common} />
        </>
      )}
      {name === 'layers' && (
        <>
          <path d="m12 3 8 4.3-8 4.3-8-4.3L12 3Z" {...common} />
          <path d="m4 12 8 4.3 8-4.3M4 16.5l8 4.3 8-4.3" {...common} />
        </>
      )}
      {name === 'wave' && <path d="M2.5 12h3l1.4-5.5 2.7 11 2.5-10 2.1 8 1.5-3.5h5.8" {...common} />}
      {name === 'borehole' && (
        <>
          <path d="M12 2v20M7 6l10 3M7 12l10 3M7 18l10 3" {...common} />
          <circle cx="12" cy="12" r="2" {...common} />
        </>
      )}
      {name === 'volume' && (
        <>
          <path d="M12 3 20 7.5v9L12 21l-8-4.5v-9L12 3Z" {...common} />
          <path d="M12 12 20 7.5M12 12v9M12 12 4 7.5" {...common} />
        </>
      )}
      {name === 'transect' && (
        <>
          <path d="M4 18c4-9 8 1 16-12" {...common} />
          <circle cx="4" cy="18" r="1.6" {...common} />
          <circle cx="20" cy="6" r="1.6" {...common} />
        </>
      )}
      {name === 'target' && (
        <>
          <circle cx="12" cy="12" r="7" {...common} />
          <circle cx="12" cy="12" r="2.5" {...common} />
          <path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" {...common} />
        </>
      )}
      {name === 'reset' && <path d="M19 7v5h-5M18 12a6 6 0 1 1-1.7-4.2L19 10.5" {...common} />}
      {name === 'export' && (
        <>
          <path d="M12 3v10M8 7l4-4 4 4" {...common} />
          <path d="M5 13v6h14v-6" {...common} />
        </>
      )}
      {name === 'play' && <path d="M8 5v14l11-7L8 5Z" fill="currentColor" />}
      {name === 'pause' && (
        <>
          <path d="M8 5v14M16 5v14" {...common} />
        </>
      )}
      {name === 'previous' && <path d="m14.5 6-6 6 6 6" {...common} />}
      {name === 'next' && <path d="m9.5 6 6 6-6 6" {...common} />}
      {name === 'info' && (
        <>
          <circle cx="12" cy="12" r="8.5" {...common} />
          <path d="M12 10.5V17M12 7.2v.1" {...common} />
        </>
      )}
      {name === 'table' && (
        <>
          <rect x="4" y="5" width="16" height="14" rx="1.5" {...common} />
          <path d="M4 10h16M9 5v14M15 5v14" {...common} />
        </>
      )}
      {name === 'fullscreen' && <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" {...common} />}
      {name === 'probe' && (
        <>
          <path d="M12 3v7M12 14v7M3 12h7M14 12h7" {...common} />
          <circle cx="12" cy="12" r="2.2" {...common} />
        </>
      )}
      {name === 'measure' && (
        <>
          <path d="M4 17 17 4l3 3L7 20l-3-3Z" {...common} />
          <path d="m14 7 3 3M11 10l2 2M8 13l3 3" {...common} />
        </>
      )}
    </svg>
  );
}
