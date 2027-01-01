const paths: Record<string, React.ReactNode> = {
  diya: <><path d="M4 18c2 7 22 7 24 0z" /><path d="M16 15c-5-3-1-8 0-11 1 3 5 8 0 11z" /></>,
  mandala: <><circle cx="16" cy="16" r="12" /><circle cx="16" cy="16" r="5" /><path d="M16 4v7M16 21v7M4 16h7M21 16h7" /></>,
  brush: <><path d="M27 5L14 18" /><path d="M13 19c-5 0-4 6-9 8 6 2 12 0 11-6z" /></>,
  gift: <><path d="M5 13h22v14H5zM3 9h26v4H3zM16 9v18" /><path d="M16 9c-8 0-7-9 0 0 7-9 8 0 0 0z" /></>,
};

export default function Icon({ name }: { name: string }) {
  return (
    <svg className="icon" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths[name]}
    </svg>
  );
}
