import type {NativeRouteProps} from "./registry";
import {Header,Section,FAQ} from "./Sections";
import ContactForm from "./ContactForm";
export default function Contact({content}:NativeRouteProps){return <div className="track-page"><Header c={content}/><ContactForm/><Section s={content.sections[0]}/><Section s={content.sections[1]}/><FAQ c={content}/></div>}
