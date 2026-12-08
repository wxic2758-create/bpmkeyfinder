import type {NativeRouteProps} from "./registry";
import {Header,Section,FAQ} from "./Sections";
export default function Privacy({content}:NativeRouteProps){return <div className="track-page"><Header c={content}/><Section s={content.sections[0]}/><Section s={content.sections[1]}/><Section s={content.sections[2]}/><Section s={content.sections[3]}/><FAQ c={content}/></div>}
