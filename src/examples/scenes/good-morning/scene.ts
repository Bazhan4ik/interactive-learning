import { defineVideoScene } from '#scenes';
import text from './text.md?raw';
import video from './video.scene';

export default defineVideoScene({ title: 'Good morning', text, video });
