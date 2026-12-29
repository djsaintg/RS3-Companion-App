// Full-size RS3 world map tab (community map by mejrs).
export const WORLD_MAP_URL = 'https://mejrs.github.io/rs3';

export default function WorldMap({ hidden }: { hidden: boolean }) {
  return (
    <div className={hidden ? 'hidden' : 'animate-fadeIn'}>
      <div className="rounded-xl overflow-hidden border border-aurora-border">
        <iframe
          src={WORLD_MAP_URL}
          title="RS3 World Map"
          className="w-full h-[calc(100vh-230px)] min-h-[480px] bg-aurora-deep block"
          sandbox="allow-scripts allow-same-origin"
        />
        <div className="bg-aurora-card px-3 py-1.5 text-[10px] text-gray-500 flex items-center justify-between">
          <span>RS3 Interactive Map: pan &amp; zoom to find locations. Stays where you left it when you switch tabs.</span>
          <a href={WORLD_MAP_URL} target="_blank" rel="noopener noreferrer" className="text-cyan-600 hover:text-cyan-400">Open in browser ↗</a>
        </div>
      </div>
    </div>
  );
}
