/**
 * Exercise library info: category, compound or not, a short description, and
 * an ESTIMATED share of work per muscle.
 *
 * The shares are rough estimates drawn from what EMG studies report (muscle
 * activity as % of max). Studies don't measure a "share" that adds up to 100,
 * and results change with form, grip, angle and load, so each share is a range.
 * Example anchor: Rodríguez-Ridao et al. 2020 (bench at 30° incline: upper
 * chest and front delt work about equally, ~30% vs ~33% of max).
 */

export type Category = 'chest' | 'back' | 'shoulders' | 'arms' | 'legs' | 'core'

export const CATEGORIES: { id: Category; label: string }[] = [
  { id: 'chest', label: 'Chest' },
  { id: 'back', label: 'Back' },
  { id: 'shoulders', label: 'Shoulders' },
  { id: 'arms', label: 'Arms' },
  { id: 'legs', label: 'Legs' },
  { id: 'core', label: 'Core' },
]

export const CATEGORY_LABEL: Record<Category, string> = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])) as Record<Category, string>

/** [muscle, min %, max %] */
export type MuscleShare = [muscle: string, min: number, max: number]

export interface ExerciseInfo {
  category: Category
  /** Works more than one joint (e.g. shoulder + elbow). */
  compound: boolean
  description: string
  muscles: MuscleShare[]
}

const INFO: Record<string, ExerciseInfo> = {
  // ---------- Chest ----------
  'flat db press': {
    category: 'chest',
    compound: true,
    description:
      'Lie flat on a bench and press two dumbbells up from chest level until your arms are straight. Builds the whole chest. Each arm works alone, so a weak side can’t hide, and you get a deeper stretch than with a bar.',
    muscles: [
      ['Chest', 50, 60],
      ['Triceps', 20, 25],
      ['Front delts', 20, 25],
    ],
  },
  'barbell bench press': {
    category: 'chest',
    compound: true,
    description:
      'Lie flat, lower the bar to your mid chest, and press it back up. The classic chest builder. You can lift the most weight here, so it’s great for strength.',
    muscles: [
      ['Chest', 45, 55],
      ['Triceps', 25, 30],
      ['Front delts', 20, 25],
    ],
  },
  'incline db press': {
    category: 'chest',
    compound: true,
    description:
      'Set the bench to about 30° and press two dumbbells up over your upper chest. Targets the upper chest. Going steeper than 30° shifts the work to your front delts.',
    muscles: [
      ['Upper chest', 40, 50],
      ['Front delts', 30, 35],
      ['Triceps', 20, 25],
    ],
  },
  butterfly: {
    category: 'chest',
    compound: false,
    description:
      'Sit in the machine with a soft bend in your elbows and bring the handles together in front of you. Isolates the chest with almost no triceps help. Good finisher after presses.',
    muscles: [
      ['Chest', 80, 90],
      ['Front delts', 10, 20],
    ],
  },

  // ---------- Back ----------
  'lat pulldown': {
    category: 'back',
    compound: true,
    description:
      'Sit under the bar, grip it a little wider than your shoulders, and pull it down to your upper chest. Builds back width (the lats). Lead with your elbows, not your hands.',
    muscles: [
      ['Lats', 45, 55],
      ['Biceps', 20, 25],
      ['Mid back', 15, 20],
      ['Rear delts', 5, 10],
    ],
  },
  'pull-up': {
    category: 'back',
    compound: true,
    description:
      'Hang from a bar and pull your chest up toward it, then lower all the way down. One of the best back builders, using your own body weight.',
    muscles: [
      ['Lats', 45, 55],
      ['Biceps', 20, 25],
      ['Mid back', 15, 20],
      ['Core', 5, 10],
    ],
  },
  'seated cable row': {
    category: 'back',
    compound: true,
    description:
      'Sit tall, pull the handle to your belly and squeeze your shoulder blades together. Builds back thickness. Keep your chest up and don’t rock your body.',
    muscles: [
      ['Mid back', 30, 35],
      ['Lats', 30, 35],
      ['Biceps', 15, 20],
      ['Rear delts', 10, 15],
    ],
  },
  't-bar row': {
    category: 'back',
    compound: true,
    description:
      'Lean over with a flat back and row the handle to your chest. A heavy row for back thickness. Keep your back flat the whole time.',
    muscles: [
      ['Mid back', 30, 35],
      ['Lats', 30, 35],
      ['Biceps', 15, 20],
      ['Rear delts', 10, 15],
      ['Lower back', 5, 5],
    ],
  },
  'single-arm low row': {
    category: 'back',
    compound: true,
    description:
      'Row a low cable handle with one arm, pulling your elbow back past your hip. Hits the lats hard, and lets you fix a weaker side.',
    muscles: [
      ['Lats', 40, 50],
      ['Mid back', 25, 30],
      ['Biceps', 15, 20],
      ['Rear delts', 5, 10],
    ],
  },
  deadlift: {
    category: 'back',
    compound: true,
    description:
      'Stand with the bar over your mid foot, grip it, and stand up straight by pushing the floor away. Works your whole back side, from your upper back down to your hamstrings. Keep your back flat.',
    muscles: [
      ['Glutes', 25, 30],
      ['Hamstrings', 20, 25],
      ['Lower back', 20, 25],
      ['Quads', 15, 20],
      ['Upper back & traps', 10, 15],
    ],
  },

  // ---------- Shoulders ----------
  'shoulder press machine': {
    category: 'shoulders',
    compound: true,
    description:
      'Sit with the handles at shoulder height and press them overhead. Builds the front of the shoulders. The machine keeps you steady, so you can push hard safely.',
    muscles: [
      ['Front delts', 45, 55],
      ['Triceps', 25, 30],
      ['Side delts', 15, 20],
      ['Upper chest', 5, 5],
    ],
  },
  'overhead press': {
    category: 'shoulders',
    compound: true,
    description:
      'Stand and press a bar from your shoulders to straight overhead. Builds shoulder strength. Squeeze your glutes and abs so your lower back doesn’t arch.',
    muscles: [
      ['Front delts', 40, 50],
      ['Triceps', 25, 30],
      ['Side delts', 15, 20],
      ['Core & upper traps', 5, 10],
    ],
  },
  'lateral raises': {
    category: 'shoulders',
    compound: false,
    description:
      'Raise two dumbbells out to your sides until your arms are level with your shoulders. Builds the side delts, which make your shoulders look wider. Use light weight and control it.',
    muscles: [
      ['Side delts', 65, 75],
      ['Upper traps', 10, 15],
      ['Front delts', 10, 15],
      ['Rotator cuff', 5, 5],
    ],
  },
  'face pulls': {
    category: 'shoulders',
    compound: false,
    description:
      'Pull a rope toward your face with your elbows high, pulling the rope apart at the end. Builds the rear delts and keeps your shoulders healthy. Great balance for lots of pressing.',
    muscles: [
      ['Rear delts', 45, 55],
      ['Mid back & traps', 30, 35],
      ['Rotator cuff', 15, 20],
    ],
  },

  // ---------- Arms ----------
  'db curls': {
    category: 'arms',
    compound: false,
    description:
      'Stand with dumbbells at your sides and curl them up by bending your elbows. Keep your elbows still. Builds the biceps.',
    muscles: [
      ['Biceps', 60, 70],
      ['Brachialis', 20, 25],
      ['Forearms', 10, 15],
    ],
  },
  'preacher curl': {
    category: 'arms',
    compound: false,
    description:
      'Rest your upper arm on the preacher pad and curl the weight up. The pad stops you from swinging, so the biceps do all the work, especially at the bottom.',
    muscles: [
      ['Biceps', 65, 75],
      ['Brachialis', 20, 25],
      ['Forearms', 5, 10],
    ],
  },
  'rope pushdown': {
    category: 'arms',
    compound: false,
    description:
      'Stand at a high cable, keep your elbows at your sides, and push the rope down until your arms are straight, spreading the ends at the bottom. Builds the triceps, mostly the outer (lateral) head.',
    muscles: [
      ['Triceps lateral head', 35, 40],
      ['Triceps medial head', 30, 35],
      ['Triceps long head', 20, 25],
      ['Forearms', 5, 5],
    ],
  },
  'overhead triceps extension': {
    category: 'arms',
    compound: false,
    description:
      'Face away from the cable, hold the rope behind your head, and straighten your arms overhead. The stretch overhead works the long head of the triceps more than pushdowns do.',
    muscles: [
      ['Triceps long head', 40, 45],
      ['Triceps lateral head', 25, 30],
      ['Triceps medial head', 25, 30],
      ['Forearms', 5, 5],
    ],
  },

  // ---------- Legs ----------
  'leg press': {
    category: 'legs',
    compound: true,
    description:
      'Sit in the machine, put your feet on the platform about hip-width apart, and push it away without locking your knees. Builds the quads with little load on your back.',
    muscles: [
      ['Quads', 55, 65],
      ['Glutes', 20, 25],
      ['Adductors', 5, 10],
      ['Hamstrings', 5, 10],
    ],
  },
  'hack squat': {
    category: 'legs',
    compound: true,
    description:
      'Stand on the machine with your back on the pad and squat down deep, then push back up. Very quad-focused, and the pad keeps your back safe.',
    muscles: [
      ['Quads', 60, 70],
      ['Glutes', 15, 20],
      ['Adductors', 10, 15],
      ['Hamstrings', 5, 5],
    ],
  },
  'back squat': {
    category: 'legs',
    compound: true,
    description:
      'Hold a bar on your upper back, sit down between your heels until your thighs are at least level, and stand back up. The king of leg exercises: quads, glutes and core together.',
    muscles: [
      ['Quads', 40, 50],
      ['Glutes', 25, 30],
      ['Adductors', 10, 15],
      ['Hamstrings', 5, 10],
      ['Lower back & core', 5, 5],
    ],
  },
  'db romanian deadlift': {
    category: 'legs',
    compound: true,
    description:
      'Hold dumbbells in front of your thighs, push your hips back with soft knees, and lower until you feel a stretch in your hamstrings. Then stand up. Keep your back flat.',
    muscles: [
      ['Hamstrings', 45, 55],
      ['Glutes', 30, 35],
      ['Lower back', 10, 15],
      ['Grip & forearms', 5, 5],
    ],
  },
  'walking lunges': {
    category: 'legs',
    compound: true,
    description:
      'Step forward, lower until your back knee nearly touches the floor, then step through into the next lunge. Works each leg alone, and is good for balance and glutes.',
    muscles: [
      ['Quads', 40, 50],
      ['Glutes', 30, 35],
      ['Adductors', 10, 15],
      ['Hamstrings', 5, 10],
    ],
  },
  'hip thrust': {
    category: 'legs',
    compound: false,
    description:
      'Upper back on a bench (or the machine pad), weight on your hips: drive your hips up until your body is straight from knees to shoulders and squeeze. The best glute builder.',
    muscles: [
      ['Glutes', 60, 70],
      ['Hamstrings', 15, 20],
      ['Quads', 10, 15],
      ['Lower back', 5, 5],
    ],
  },
  'leg extension': {
    category: 'legs',
    compound: false,
    description:
      'Sit in the machine with the pad on your lower shins and straighten your legs. Isolates the quads, including the rectus femoris that presses and squats hit less.',
    muscles: [['Quads', 100, 100]],
  },
  'hamstring curl': {
    category: 'legs',
    compound: false,
    description:
      'Sit in the machine with the pad behind your lower legs and curl your heels down and back. Isolates the hamstrings. Seated curls give the hamstrings a good stretch.',
    muscles: [
      ['Hamstrings', 85, 90],
      ['Calves', 10, 15],
    ],
  },
  'lying hamstring curl': {
    category: 'legs',
    compound: false,
    description:
      'Lie face down with the pad behind your ankles and curl your heels toward your glutes. Isolates the hamstrings. Keep your hips pressed into the pad.',
    muscles: [
      ['Hamstrings', 80, 90],
      ['Calves', 10, 20],
    ],
  },
  'calf raises': {
    category: 'legs',
    compound: false,
    description:
      'Stand on the edge of the platform, drop your heels for a full stretch, then rise up as high as you can on your toes. Pause at the top and the bottom.',
    muscles: [
      ['Gastrocnemius (upper calf)', 60, 70],
      ['Soleus (lower calf)', 30, 40],
    ],
  },

  // ---------- Core ----------
  plank: {
    category: 'core',
    compound: false,
    description:
      'Hold a straight line from head to heels on your forearms and toes. Squeeze your glutes and abs. Builds core strength that protects your lower back in heavy lifts.',
    muscles: [
      ['Abs', 35, 45],
      ['Obliques', 30, 35],
      ['Deep core', 20, 25],
      ['Shoulders', 5, 5],
    ],
  },
  'hanging knee raises': {
    category: 'core',
    compound: false,
    description:
      'Hang from a bar and pull your knees up toward your chest, curling your pelvis up at the top. Lower slowly with no swinging. Works the lower abs and hip flexors.',
    muscles: [
      ['Hip flexors', 40, 50],
      ['Abs', 35, 45],
      ['Obliques', 10, 15],
    ],
  },
}

export const ESTIMATE_NOTE =
  'These % are estimates based on what EMG studies report. They are not exact: the split changes with your form, grip, angle and weight.'

export function getExerciseInfo(name: string): ExerciseInfo | undefined {
  return INFO[name.trim().toLowerCase()]
}
