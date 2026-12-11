import { ReactNode } from "react";

/**
 * Tool layout: a toolbar, the map filling the viewport below the header, and a side panel that scrolls on its own.
 * On narrow screens the map takes the upper part of the screen and the panel follows.
 */
export default function Workspace({ title, toolbar, map, panel, below }: { title: string; toolbar?: ReactNode; map: ReactNode; panel: ReactNode; below?: ReactNode }) {
  return (
    <main className="lg:grid lg:h-[calc(100dvh-3.5rem)] lg:grid-cols-[minmax(0,1fr)_400px]">
      <div className="flex min-h-0 flex-col">
        <div className="flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-line bg-white px-4 py-2.5">
          <h1 className="mr-2 self-center text-[15px] font-semibold tracking-tight">{title}</h1>
          {toolbar}
        </div>
        <div className={`min-h-0 ${below ? "overflow-auto" : "flex-1"}`}>
          <div className={below ? "h-[46dvh] min-h-[300px]" : "h-[56dvh] lg:h-full"}>{map}</div>
          {below}
        </div>
      </div>
      <aside id="panel" className="min-h-0 scroll-mt-14 border-t border-line bg-white lg:overflow-auto lg:border-l lg:border-t-0">{panel}</aside>
    </main>
  );
}
