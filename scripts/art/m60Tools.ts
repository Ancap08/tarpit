// Milestone 60 review tooling: where ffmpeg lives (as scripts/art/art_paths.py has it for the Python scripts).
import { existsSync } from 'node:fs';

export const FFMPEG = existsSync('/opt/homebrew/bin/ffmpeg') ? '/opt/homebrew/bin/ffmpeg' : 'ffmpeg';
