import type {NativeRouteProps} from "./registry";
import {Header,Section,FAQ} from "./Sections";
export default function Cookies({content}:NativeRouteProps){return <div className="track-page"><Header c={content}/><Section s={content.sections[0]}/><Section s={content.sections[1]}/><FAQ c={content}/></div>}
