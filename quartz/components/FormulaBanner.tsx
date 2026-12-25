// @ts-ignore
import script from "./scripts/formulabanner.inline"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { joinSegments, pathToRoot } from "../util/path"

// Animated banner under the homepage top bar: calculus formulas swirl around, then form the star.
// Drawn live as vectors, so it stays sharp at any size. The formula outlines are in
// quartz/static/formula-banner.json and only load on pages that show the banner.
// Colour: change `color` below (it follows light and dark mode).
const FormulaBanner: QuartzComponent = ({ fileData }: QuartzComponentProps) => (
  <canvas
    class="formula-banner"
    role="img"
    aria-label="Calculus formulas swirling together into a star"
    data-src={joinSegments(pathToRoot(fileData.slug!), "static", "formula-banner.json")}
  ></canvas>
)

FormulaBanner.afterDOMLoaded = script
FormulaBanner.css = `
.formula-banner {
  display: block;
  width: 100%;
  aspect-ratio: 10 / 1;
  color: var(--dark);
}
`

export default (() => FormulaBanner) satisfies QuartzComponentConstructor
