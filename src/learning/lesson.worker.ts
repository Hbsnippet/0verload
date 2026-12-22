import { runLesson } from "./lesson";
self.onmessage = () => self.postMessage(runLesson());
