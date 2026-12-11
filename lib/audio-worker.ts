import { measureAudio, type DecodedAudio } from './audio-analyzer';

self.onmessage = (event: MessageEvent<DecodedAudio>) => {
  try { self.postMessage({ result: measureAudio(event.data) }); }
  catch (error) { self.postMessage({ error: error instanceof Error ? error.message : 'measure' }); }
};
