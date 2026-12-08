import type {NativeRouteProps} from "./registry";
import {Header,Section,FAQ} from "./Sections";
export default function Pricing({content}:NativeRouteProps){return <div className="track-page"><Header c={content}/><Section s={content.sections[0]}/><Section s={content.sections[1]}/><Section s={content.sections[2]}/><FAQ c={content}/><a href="/">Check a track free</a></div>}
