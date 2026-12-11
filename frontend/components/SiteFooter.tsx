import Link from "next/link";

export default function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto flex max-w-7xl flex-col gap-2 px-4 py-6 text-xs text-muted md:flex-row md:items-center md:justify-between md:px-6">
        <p>Research model output. Not an official landslide warning.</p>
        <p className="flex flex-wrap gap-x-4 gap-y-1">
          <Link className="hover:text-ink" href="/about/#cite">Cite SLATE</Link>
          <a className="hover:text-ink" href="https://github.com/slateindia/slateindia.github.io">Source code</a>
          <a className="hover:text-ink" href="https://doi.org/10.5281/zenodo.23068752">doi:10.5281/zenodo.23068752</a>
          <span>Kishan Tiwari, 2026</span>
        </p>
      </div>
    </footer>
  );
}
