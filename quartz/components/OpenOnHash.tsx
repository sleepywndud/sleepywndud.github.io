// @ts-ignore
import script from "./scripts/openonhash.inline"
import { QuartzComponent, QuartzComponentConstructor } from "./types"

// When a link points at a collapsed section (e.g. Past-Papers.md#91578-differentiation),
// open that <details> and scroll to it.
const OpenOnHash: QuartzComponent = () => null

OpenOnHash.afterDOMLoaded = script

export default (() => OpenOnHash) satisfies QuartzComponentConstructor
