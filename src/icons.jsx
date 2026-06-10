// Lightweight inline SVG icon library — single stroke style.
// Usage: <Icon name="home" size={20} />
const ICONS = {
  back: <path d="M15 5L8 12l7 7" />,
  close: <><path d="M6 6l12 12" /><path d="M18 6L6 18" /></>,
  menu: <><path d="M4 7h16" /><path d="M4 12h16" /><path d="M4 17h16" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="M16 16l4 4" /></>,
  filter: <><path d="M3 5h18" /><path d="M6 12h12" /><path d="M10 19h4" /></>,
  arrowRight: <><path d="M5 12h14" /><path d="M13 5l7 7-7 7" /></>,
  arrowUp: <><path d="M12 19V5" /><path d="M5 12l7-7 7 7" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-8 8-8s8 3.6 8 8" /></>,
  users: <><circle cx="9" cy="8" r="3.5" /><path d="M2 21c0-3.9 3.1-7 7-7s7 3.1 7 7" /><circle cx="17" cy="6" r="2.5" /><path d="M14 14c2.8 0 6 1.5 6 5" /></>,
  car: <><path d="M5 16h14M5 16v3M19 16v3M5 16l2-7h10l2 7" /><circle cx="8" cy="16" r="1.4" fill="currentColor" stroke="none" /><circle cx="16" cy="16" r="1.4" fill="currentColor" stroke="none" /></>,
  steering: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="2.5" /><path d="M3.5 11h6M14.5 11h6M12 14.5v6" /></>,
  pin: <><path d="M12 22s7-7 7-13a7 7 0 10-14 0c0 6 7 13 7 13z" /><circle cx="12" cy="9" r="2.5" /></>,
  pinFilled: <path d="M12 22s7-7 7-13a7 7 0 10-14 0c0 6 7 13 7 13zm0-11.5a2 2 0 110-4 2 2 0 010 4z" fill="currentColor" stroke="none" />,
  flag: <><path d="M5 3v18" /><path d="M5 4h11l-2 4 2 4H5" /></>,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  calendar: <><rect x="4" y="5" width="16" height="16" rx="2" /><path d="M8 3v4M16 3v4M4 10h16" /></>,
  chat: <path d="M4 5h16v11H9l-5 4V5z" />,
  send: <><path d="M21 3L3 11l8 2 2 8 8-18z" /><path d="M11 13l4-4" /></>,
  star: <path d="M12 3l2.6 6 6.4.5-4.9 4.3 1.5 6.2L12 17l-5.6 3 1.5-6.2L3 9.5 9.4 9 12 3z" />,
  starFilled: <path d="M12 3l2.6 6 6.4.5-4.9 4.3 1.5 6.2L12 17l-5.6 3 1.5-6.2L3 9.5 9.4 9 12 3z" fill="currentColor" stroke="none" />,
  shield: <path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" />,
  shieldCheck: <><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3z" /><path d="M9 12l2 2 4-4" /></>,
  card: <><rect x="3" y="6" width="18" height="13" rx="2" /><path d="M3 11h18" /></>,
  cash: <><rect x="3" y="6" width="18" height="13" rx="2" /><circle cx="12" cy="12.5" r="2.5" /></>,
  check: <path d="M5 12l5 5 9-11" />,
  checkCircle: <><circle cx="12" cy="12" r="9" /><path d="M8 12l3 3 5-6" /></>,
  plus: <><path d="M12 5v14" /><path d="M5 12h14" /></>,
  minus: <path d="M5 12h14" />,
  bell: <><path d="M6 16V11a6 6 0 1112 0v5l1.5 2H4.5L6 16z" /><path d="M10 21h4" /></>,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 00.4 1.9l.1.1a2 2 0 11-2.9 2.9l-.1-.1a1.7 1.7 0 00-1.9-.4 1.7 1.7 0 00-1 1.5V21a2 2 0 11-4 0v-.1A1.7 1.7 0 008.9 19.4a1.7 1.7 0 00-1.9.4l-.1.1a2 2 0 11-2.9-2.9l.1-.1a1.7 1.7 0 00.4-1.9 1.7 1.7 0 00-1.5-1H3a2 2 0 110-4h.1A1.7 1.7 0 004.6 8.9a1.7 1.7 0 00-.4-1.9l-.1-.1a2 2 0 112.9-2.9l.1.1a1.7 1.7 0 001.9.4H9a1.7 1.7 0 001-1.5V3a2 2 0 114 0v.1a1.7 1.7 0 001 1.5 1.7 1.7 0 001.9-.4l.1-.1a2 2 0 112.9 2.9l-.1.1a1.7 1.7 0 00-.4 1.9V9a1.7 1.7 0 001.5 1H21a2 2 0 110 4h-.1a1.7 1.7 0 00-1.5 1z" /></>,
  camera: <><path d="M4 7h3l2-3h6l2 3h3v12H4V7z" /><circle cx="12" cy="13" r="3.5" /></>,
  upload: <><path d="M12 3v12" /><path d="M7 8l5-5 5 5" /><path d="M4 17v3h16v-3" /></>,
  id: <><rect x="3" y="5" width="18" height="14" rx="2" /><circle cx="9" cy="11" r="2" /><path d="M14 10h4M14 13h4M5 16h6" /></>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></>,
  eyeOff: <><path d="M3 3l18 18" /><path d="M10.5 6.5C11 6.4 11.5 6.4 12 6.4c6 0 10 5.6 10 5.6s-1.3 1.9-3.5 3.5" /><path d="M6.5 7.5C3.7 9.3 2 12 2 12s4 7 10 7c1.5 0 2.8-.4 4-.9" /><path d="M9.5 9.5a3 3 0 004.2 4.2" /></>,
  edit: <><path d="M4 20h4l10-10-4-4L4 16v4z" /><path d="M14 6l4 4" /></>,
  sliders: <><path d="M4 6h12M4 12h6M4 18h14" /><circle cx="18" cy="6" r="2" /><circle cx="12" cy="12" r="2" /><circle cx="20" cy="18" r="2" /></>,
  trash: <><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /></>,
  info: <><circle cx="12" cy="12" r="9" /><path d="M12 11v5" /><circle cx="12" cy="8" r="0.5" fill="currentColor" stroke="none" /></>,
  alert: <><path d="M12 3l10 18H2L12 3z" /><path d="M12 10v5" /><circle cx="12" cy="18" r="0.5" fill="currentColor" stroke="none" /></>,
  route: <><circle cx="6" cy="6" r="2.5" /><circle cx="18" cy="18" r="2.5" /><path d="M6 8.5v3a4 4 0 004 4h4a4 4 0 014 4" /></>,
  history: <><path d="M3 12a9 9 0 109-9 9 9 0 00-9 9z" /><path d="M3 4v5h5" /><path d="M12 7v5l3 2" /></>,
  heart: <path d="M12 21s-8-5.3-8-11a5 5 0 019-3 5 5 0 019 3c0 5.7-8 11-8 11z" />,
  phone: <path d="M5 4h3l2 5-3 2a13 13 0 006 6l2-3 5 2v3a2 2 0 01-2 2A17 17 0 013 7a2 2 0 012-2z" />,
  qr: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3M20 14v7M14 18h3M14 21h7" /></>,
  zap: <path d="M13 2L3 14h7l-1 8 10-12h-7l1-8z" />,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18" /><path d="M12 3a13 13 0 010 18 13 13 0 010-18z" /></>,
  swap: <><path d="M7 4v16" /><path d="M3 8l4-4 4 4" /><path d="M17 20V4" /><path d="M21 16l-4 4-4-4" /></>,
  dot: <circle cx="12" cy="12" r="3" fill="currentColor" stroke="none" />,
  more: <><circle cx="6" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" /><circle cx="18" cy="12" r="1.4" fill="currentColor" stroke="none" /></>,
  chevronDown: <path d="M6 9l6 6 6-6" />,
  logout: <><path d="M9 4H5a2 2 0 00-2 2v12a2 2 0 002 2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></>,
};

function Icon({ name, size = 20, stroke = 1.6, color = 'currentColor', style }) {
  const d = ICONS[name];
  if (!d) return null;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0, display: 'inline-block', verticalAlign: 'middle', ...style }}
    >
      {d}
    </svg>
  );
}

export { Icon };
