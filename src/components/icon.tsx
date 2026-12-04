const PATHS = {
  courses: ['M3 5a1 1 0 0 1 1-1h5a3 3 0 0 1 3 3v13a2.5 2.5 0 0 0-2.5-2H4a1 1 0 0 1-1-1z', 'M21 5a1 1 0 0 0-1-1h-5a3 3 0 0 0-3 3v13a2.5 2.5 0 0 1 2.5-2H20a1 1 0 0 0 1-1z'],
  tasks: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M8 12.5l3 3 5-6'],
  calendar: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2z', 'M3 10h18', 'M8 3v4', 'M16 3v4'],
  semesters: ['M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z'],
  settings: ['M4 6h9', 'M17 6h3', 'M4 12h3', 'M11 12h9', 'M4 18h11', 'M19 18h1', 'M15 4a2 2 0 1 1 0 4 2 2 0 0 1 0-4z', 'M9 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z', 'M17 16a2 2 0 1 1 0 4 2 2 0 0 1 0-4z'],
  plus: ['M12 5v14', 'M5 12h14'],
  back: ['M15 5l-7 7 7 7'],
  next: ['M9 5l7 7-7 7'],
  edit: ['M4 20l1-4L16.5 4.5a2 2 0 0 1 3 3L8 19z'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13', 'M10 11v5', 'M14 11v5'],
  close: ['M6 6l12 12', 'M18 6L6 18'],
  down: ['M6 9l6 6 6-6'],
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {PATHS[name].map(d => <path key={d} d={d} />)}
    </svg>
  );
}
