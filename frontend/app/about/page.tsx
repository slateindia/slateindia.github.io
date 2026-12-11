import Link from "next/link";
import { Card, PageHead } from "@/components/ui";
import Read from "@/components/Read";

const DOI = "https://doi.org/10.5281/zenodo.23068752";

export default function About() {
  return (
    <Read narrow>
      <PageHead title="About" sub="SLATE, the Slope Landslide Analytics and Triggering Explorer, is a research application for landslide susceptibility and rainfall triggering in India. It is not a warning service." />
      <div className="space-y-4">
        <Card title="What it does">
          <p className="text-sm leading-relaxed">SLATE shows where slopes are predisposed to fail, how the rainfall of any day from 1991 to 2025 compares with conditions that triggered landslides, and where rainfall thresholds and machine-learning nowcasts agree. Every map and number comes from the archived results of the study "National landslide susceptibility and rainfall-triggering thresholds in India: spatial transferability, inventory bias and machine learning" (manuscript under review), or from its fitted models applied to the archived rainfall.</p>
        </Card>
        <Card title="How the results can be checked">
          <p className="text-sm leading-relaxed">All computation runs in your browser, from static files. The engine is tested against an independent Python implementation that calls the original libraries, on every rainfall cell for 48 dates across the record. Rainfall-event features are identical, thresholds and scores agree to the last digits of the arithmetic, and no alert decision differs. The test, the reference implementation and the commands that repeat them are in the <a className="link" href="https://github.com/slateindia/slateindia.github.io">source repository</a>.</p>
        </Card>
        <Card title="Limits">
          <ul className="list-disc space-y-1.5 pl-4 text-sm leading-relaxed">
            <li>Daily rainfall on a 0.25° grid misses short bursts and orographic detail. When extreme rainfall was spatially uniform, as in Kerala in 2018, no method singled out the affected cells.</li>
            <li>The test period is dominated by events of 2013 to 2016. No independent test exists for 2017 to 2025.</li>
            <li>Catalogue locations are uncertain by up to 25 km, and cells without a record may still contain unreported landslides.</li>
            <li>The two-tier combination has not been validated prospectively, and the application is not connected to live rainfall.</li>
            <li>For official landslide and rainfall warnings, follow the Geological Survey of India, the India Meteorological Department, and your state and district disaster management authorities.</li>
          </ul>
        </Card>
        <Card title="Data sources">
          <p className="text-sm leading-relaxed">India Meteorological Department 0.25° daily gridded rainfall; Copernicus GLO-90 elevation; SoilGrids 2.0; ESA WorldCover 2021; WorldPop 2020; GEM Global Active Faults; USGS ComCat; Generalized Geology of the World; NASA Global Landslide Catalog; the Kerala 2018 and Himachal Pradesh 2023 landslide inventories; DataMeet state boundaries; OpenStreetMap base map. Files are listed on the <Link className="link" href="/data">data page</Link>.</p>
        </Card>
        <Card title="Privacy">
          <p className="text-sm leading-relaxed">SLATE has no accounts, sets no cookies and stores nothing about you. All calculations run in your browser. The point and date you choose are kept in the page address so that a result can be shared; like any web address, it reaches the server when the page is loaded or a shared link is opened. The base map is loaded from OpenStreetMap, whose tile servers receive the map area you view (see the <a className="link" href="https://osmfoundation.org/wiki/Privacy_Policy">OpenStreetMap Foundation privacy policy</a>). The site is hosted on GitHub Pages, which keeps standard server logs (see the <a className="link" href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">GitHub privacy statement</a>).</p>
        </Card>
        <div id="cite" className="scroll-mt-16"><Card title="How to cite">
          <p className="rounded-md bg-paper px-3 py-2.5 text-sm leading-relaxed">Tiwari, K., 2026. SLATE: Slope Landslide Analytics and Triggering Explorer, version 1.1.0. Zenodo. <a className="link" href={DOI}>{DOI}</a></p>
          <p className="mt-2.5 text-sm text-muted">Contact: Kishan Tiwari, <a className="link" href="mailto:kishantiwari@iitkgp.ac.in">kishantiwari@iitkgp.ac.in</a>. Source code under the MIT licence; data under CC BY 4.0 (see the <Link className="link" href="/data">data page</Link>).</p>
        </Card></div>
      </div>
    </Read>
  );
}
