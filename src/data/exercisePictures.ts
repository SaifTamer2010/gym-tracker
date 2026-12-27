/**
 * Black-and-white exercise pictures (open licenses, see each entry), from wger.de
 * and Wikimedia Commons. Resized and turned to grayscale for the app.
 */

export interface ExercisePicture {
  src: string
  author: string
  license: 'CC BY-SA 3.0' | 'CC BY-SA 4.0' | 'CC0'
  ai: boolean
  via: 'wger.de' | 'Wikimedia Commons'
}

export const LICENSE_URL: Record<ExercisePicture['license'], string> = {
  'CC BY-SA 3.0': 'https://creativecommons.org/licenses/by-sa/3.0/',
  'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
  CC0: 'https://creativecommons.org/publicdomain/zero/1.0/',
}

const PICTURES: Record<string, ExercisePicture[]> = {
  'flat db press': [
    { src: '/exercises/flat-db-press-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/flat-db-press-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'barbell bench press': [
    { src: '/exercises/barbell-bench-press-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/barbell-bench-press-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'incline db press': [
    { src: '/exercises/incline-db-press-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/incline-db-press-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'butterfly': [
    { src: '/exercises/butterfly-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/butterfly-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'pull-up': [
    { src: '/exercises/pull-up-1.png', author: 'Imobard', license: 'CC BY-SA 4.0', ai: false, via: 'wger.de' },
  ],
  'seated cable row': [
    { src: '/exercises/seated-cable-row-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/seated-cable-row-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  't-bar row': [
    { src: '/exercises/t-bar-row-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/t-bar-row-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'shoulder press machine': [
    { src: '/exercises/shoulder-press-machine-1.png', author: 'wger.de', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/shoulder-press-machine-2.png', author: 'wger.de', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'overhead press': [
    { src: '/exercises/overhead-press-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/overhead-press-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'lateral raises': [
    { src: '/exercises/lateral-raises-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/lateral-raises-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'db curls': [
    { src: '/exercises/db-curls-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/db-curls-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'preacher curl': [
    { src: '/exercises/preacher-curl-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/preacher-curl-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'rope pushdown': [
    { src: '/exercises/rope-pushdown-1.png', author: 'wger.de user', license: 'CC BY-SA 4.0', ai: false, via: 'wger.de' },
  ],
  'hack squat': [
    { src: '/exercises/hack-squat-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/hack-squat-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'walking lunges': [
    { src: '/exercises/walking-lunges-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/walking-lunges-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'hamstring curl': [
    { src: '/exercises/hamstring-curl-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/hamstring-curl-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'lying hamstring curl': [
    { src: '/exercises/lying-hamstring-curl-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
    { src: '/exercises/lying-hamstring-curl-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'wger.de' },
  ],
  'hanging knee raises': [
    { src: '/exercises/hanging-knee-raises-1.png', author: 'wger.de user', license: 'CC BY-SA 4.0', ai: true, via: 'wger.de' },
  ],
  'leg press': [
    { src: '/exercises/leg-press-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
    { src: '/exercises/leg-press-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
  ],
  'leg extension': [
    { src: '/exercises/leg-extension-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
    { src: '/exercises/leg-extension-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
  ],
  'calf raises': [
    { src: '/exercises/calf-raises-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
    { src: '/exercises/calf-raises-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
  ],
  'hip thrust': [
    { src: '/exercises/hip-thrust-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
    { src: '/exercises/hip-thrust-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
  ],
  'overhead triceps extension': [
    { src: '/exercises/overhead-triceps-extension-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
    { src: '/exercises/overhead-triceps-extension-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
  ],
  'lat pulldown': [
    { src: '/exercises/lat-pulldown-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
    { src: '/exercises/lat-pulldown-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
  ],
  'back squat': [
    { src: '/exercises/back-squat-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
    { src: '/exercises/back-squat-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
  ],
  'db romanian deadlift': [
    { src: '/exercises/db-romanian-deadlift-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
    { src: '/exercises/db-romanian-deadlift-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
  ],
  'deadlift': [
    { src: '/exercises/deadlift-1.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
    { src: '/exercises/deadlift-2.png', author: 'Everkinetic', license: 'CC BY-SA 3.0', ai: false, via: 'Wikimedia Commons' },
  ],
}

export function getPictures(name: string): ExercisePicture[] {
  return PICTURES[name.trim().toLowerCase()] ?? []
}
