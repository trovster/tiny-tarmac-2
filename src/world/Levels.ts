export type Mood = 'noon' | 'dusk' | 'canyon' | 'night' | 'christmas'
/** What stands at a delivery. */
export type Place = 'ranch' | 'fuel' | 'barn' | 'diner' | 'motel' | 'trading' | 'adobe' | 'chapel' | 'camp' | 'shack' | 'mill' | 'dish' | 'hangar' | 'cabin' | 'lodge' | 'workshop'
/** Landmarks out in the desert, to steer by. */
export type Mark = 'mesa' | 'watertower' | 'windpump' | 'pumpjack' | 'mast' | 'plane' | 'arch' | 'bus' | 'bones' | 'billboard' | 'wagons' | 'ruins' | 'oasis' | 'saucer' | 'solar' | 'xmastree' | 'igloo' | 'snowmen' | 'pond' | 'playa' | 'cars' | 'graves' | 'tents'
/** How a dead end is shut. */
export type End = 'roadblock' | 'rockfall' | 'mine' | 'wreck'
type XZ = [x: number, z: number]

/**
 * A level is drawn by hand: north is -z, east is +x, in metres. Everything along the road is a share of its length (0 to 1).
 * tests/sim.test.mjs checks that nothing overlaps, every shortcut is worth it, and every dead end is shut.
 */
export interface LevelDef {
  id: string; name: string; mood: Mood
  /** Where the loose rocks and plants fall. */
  seed: number
  /** The main road from the gate of the depot, heading east. */
  road: XZ[]
  /** Five deliveries, in order: where the loop leaves the road, which side (1 is the driver's left) and what is there. */
  stops: [at: number, side: 1 | -1, place: Place][]
  /** Shortcuts: where they leave the road and join it again, and how far they bow out (m). */
  cuts: [from: number, to: number, bow: number][]
  /** Dead ends: where they leave, the turn off (degrees, positive is left), length (m), how much they curl (degrees), how they are shut, and which shortcut they fork from, if not the road. */
  spurs: [at: number, turn: number, length: number, curl: number, end: End, cut?: number][]
  sites: [mark: Mark, x: number, z: number, turn?: number, size?: number][]
  river?: XZ[]
  rail?: XZ[]
  /** How many other vehicles drive the main road, the other way. */
  traffic: number
  /** Telegraph poles along the road. */
  poles?: boolean
  rocks: number
  cacti: number
  /** 0 to 1: how much of the grip snow takes away. */
  snow: number
  /** The bot's time (s) on the main road, checked by tests/play.mjs. Beat it for the second star. */
  par: number
}

export const LEVELS: LevelDef[] = [
  { // Easy bends through ranch country, over the railway.
    traffic: 2, id: 'dust', name: 'Dust Road', mood: 'noon', seed: 7,
    road: [[-280, 60], [-225, 48], [-172, -20], [-110, -105], [-30, -125], [35, -70], [70, 15], [130, 92], [215, 98], [272, 35], [290, -50], [318, -135]],
    stops: [[0.06, 1, 'ranch'], [0.44, -1, 'fuel'], [0.535, 1, 'barn'], [0.82, -1, 'diner'], [0.91, 1, 'motel']],
    cuts: [[0.165, 0.425, -10], [0.6, 0.812, -4]],
    spurs: [[0.085, -75, 120, -40, 'roadblock'], [0.2, 80, 110, 50, 'rockfall'], [0.3, 70, 95, -60, 'wreck'], [0.5, -80, 130, 60, 'roadblock'], [0.72, -80, 100, 70, 'rockfall']],
    sites: [['windpump', -262, 8], ['watertower', -118, -20], ['wagons', -23, -25, 5], ['wagons', 16, 84, 33], ['pumpjack', -120, 60, 30], ['pumpjack', -95, 78, 75], ['pumpjack', -70, 56, 10], ['billboard', -262, 96, 20], ['bus', -30, 150, 110], ['bones', 190, -70, 40], ['cars', 150, 20, 60], ['billboard', 240, 128, -10], ['windpump', 225, -20], ['oasis', 130, -150, 0, 16], ['mesa', -250, -170, 0, 26], ['mesa', 210, -190, 0, 20], ['tents', 60, -160, 30]],
    rail: [[40, -250], [2, -165], [-24, -60], [-8, 40], [50, 140], [90, 250]],
    river: [[-200, -250], [-192, -180], [-165, -122], [-128, -82], [-92, -45], [-62, 0], [-50, 60], [-62, 130], [-75, 190], [-70, 250]],
    poles: true, rocks: 110, cacti: 460, snow: 0, par: 125,
  },
  { // A slalom, up one side of a mesa and down the next.
    traffic: 2, id: 'mesa', name: 'Mesa Run', mood: 'dusk', seed: 19,
    road: [[-280, -120], [-235, -90], [-222, 20], [-190, 130], [-128, 130], [-100, 20], [-85, -100], [-35, -155], [22, -100], [35, 20], [62, 130], [122, 140], [152, 30], [170, -90], [225, -140], [285, -90], [310, 10]],
    stops: [[0.055, 1, 'trading'], [0.325, 1, 'adobe'], [0.48, 1, 'chapel'], [0.775, -1, 'adobe'], [0.91, -1, 'adobe']],
    cuts: [[0.115, 0.3, 10], [0.555, 0.74, -10]],
    spurs: [[0.17, -80, 120, -50, 'rockfall'], [0.205, -70, 70, 30, 'mine'], [0.5, -90, 46, 0, 'rockfall', 0], [0.362, -85, 56, 0, 'roadblock'], [0.44, 80, 70, -60, 'roadblock'], [0.665, -60, 72, -20, 'wreck'], [0.5, -75, 46, 0, 'rockfall', 1], [0.86, 60, 75, 60, 'mine']],
    sites: [['mesa', -158, 116, 0, 13], ['mesa', -33, -92, 0, 24], ['mesa', -25, 22, 0, 20], ['mesa', 92, 112, 0, 14], ['mesa', 242, -24, 0, 20], ['mesa', -150, -62, 0, 19], ['mesa', -140, -160, 0, 30], ['mesa', 107, -120, 0, 25], ['mesa', -30, 130, 0, 26], ['mesa', 240, 110, 0, 30], ['mesa', 310, 180, 0, 26], ['arch', -50, 76, 25], ['ruins', 95, -40, 15], ['bones', 215, 30, 70], ['graves', 5, -190, 10], ['tents', -300, 60, 40], ['ruins', -300, 10, -20], ['cars', 185, 190, 30]],
    rocks: 130, cacti: 430, snow: 0, par: 170,
  },
  { // Switchbacks down to the river and over it three times.
    traffic: 3, id: 'canyon', name: 'Canyon Pass', mood: 'canyon', seed: 31,
    road: [[-280, -150], [-200, -172], [-60, -178], [60, -165], [140, -140], [165, -92], [120, -58], [20, -48], [-100, -55], [-180, -28], [-205, 25], [-160, 66], [-50, 70], [80, 62], [185, 72], [245, 118], [310, 150]],
    stops: [[0.075, 1, 'shack'], [0.175, -1, 'mill'], [0.468, -1, 'camp'], [0.785, -1, 'shack'], [0.88, 1, 'mill']],
    cuts: [[0.275, 0.415, 12], [0.51, 0.715, 0]],
    spurs: [[0.05, -75, 85, 30, 'rockfall'], [0.12, -80, 58, 10, 'mine'], [0.33, 60, 110, -70, 'rockfall'], [0.37, 70, 76, 0, 'mine'], [0.6, -80, 80, 20, 'roadblock'], [0.63, 75, 50, 0, 'rockfall'], [0.68, -60, 100, 50, 'mine'], [0.84, -80, 110, -30, 'wreck'], [0.95, -60, 60, 40, 'rockfall']],
    sites: [['mesa', 116, -104, 0, 21], ['mesa', -128, -84, 0, 12], ['mesa', -175, -80, 0, 13], ['mesa', 60, 5, 0, 22], ['mesa', 112, 6, 0, 21], ['mesa', -300, 40, 0, 30], ['mesa', -55, 192, 0, 28], ['mesa', 300, 40, 0, 32], ['mesa', 290, -160, 0, 34], ['mesa', 41, 150, 0, 21], ['mesa', 170, 200, 0, 24], ['arch', 230, 10, 60], ['tents', 84, -210, 20], ['bones', 240, -30, 20], ['ruins', -260, 140, 30], ['oasis', -190, 190, 0, 15]],
    river: [[70, -250], [40, -165], [10, -100], [20, -48], [-10, 10], [-30, 70], [10, 150], [-10, 250]],
    rocks: 170, cacti: 260, snow: 0, par: 160,
  },
  { // A figure of eight in the dark, round a dry lake.
    traffic: 3, id: 'night', name: 'Night Haul', mood: 'night', seed: 43,
    road: [[-280, -110], [-200, -128], [-110, -100], [0, 0], [85, 88], [175, 132], [265, 95], [298, 0], [265, -95], [175, -132], [85, -88], [0, 0], [-85, 92], [-165, 145], [-245, 125], [-255, 50], [-185, 5], [-120, 0]],
    stops: [[0.06, 1, 'fuel'], [0.15, 1, 'motel'], [0.26, -1, 'dish'], [0.575, -1, 'hangar'], [0.93, 1, 'diner']],
    cuts: [[0.33, 0.56, -10], [0.79, 0.92, 0]],
    spurs: [[0.11, -85, 100, -40, 'roadblock'], [0.31, -80, 90, 60, 'rockfall'], [0.4, -70, 60, -60, 'wreck'], [0.47, -75, 50, 60, 'roadblock'], [0.5, -80, 62, -40, 'wreck', 0], [0.215, 62, 62, -10, 'rockfall'], [0.745, 75, 90, 30, 'roadblock'], [0.84, 70, 90, -20, 'mine']],
    sites: [['playa', 190, 0, 0, 46], ['saucer', 90, 190, 0, 9], ['plane', 100, -185, 60], ['plane', 40, -165, 20], ['mast', 20, 70], ['solar', -30, -120, 0], ['billboard', -200, -160, -10], ['cars', 132, -40, 30], ['bus', -60, 190, 70], ['bones', -180, 70, 30], ['watertower', 112, 44], ['mesa', 330, 190, 0, 26], ['mesa', -310, 200, 0, 28], ['mesa', 330, -200, 0, 26], ['pumpjack', 40, 190, 40], ['pumpjack', 18, 205, 100]],
    river: [[-60, -250], [-70, -180], [-85, -130], [-95, -86], [-88, -30], [-75, 30], [-82, 88], [-95, 150], [-105, 200], [-110, 250]],
    poles: true, rocks: 80, cacti: 430, snow: 0, par: 180,
  },
  { // Round the edge of the valley and in to the tree in the middle.
    traffic: 4, id: 'christmas', name: 'Christmas', mood: 'christmas', seed: 25,
    road: [[-280, 120], [-200, 145], [-80, 168], [70, 168], [195, 142], [265, 62], [262, -50], [190, -132], [60, -162], [-80, -155], [-180, -108], [-200, -20], [-140, 48], [-35, 76], [60, 52], [88, -18], [40, -60]],
    stops: [[0.09, -1, 'cabin'], [0.26, 1, 'lodge'], [0.49, -1, 'chapel'], [0.6, 1, 'barn'], [0.92, -1, 'workshop']],
    cuts: [[0.315, 0.475, 10], [0.665, 0.82, 12]],
    spurs: [[0.05, 75, 90, -40, 'roadblock'], [0.182, 80, 58, 30, 'rockfall'], [0.215, -75, 56, 40, 'roadblock'], [0.38, -80, 60, 60, 'rockfall'], [0.56, -70, 60, -40, 'mine'], [0.74, -80, 95, 40, 'roadblock'], [0.86, -75, 60, 0, 'rockfall']],
    sites: [['xmastree', 12, -72], ['pond', -60, -40, 0, 34], ['igloo', -120, -50, 20, 5], ['snowmen', 45, 0, 10], ['snowmen', -110, 200, 0], ['snowmen', 150, 60, 40], ['mesa', -300, -190, 0, 30], ['mesa', 325, 200, 0, 30], ['mesa', 330, -190, 0, 30], ['cars', 0, 205, 80], ['igloo', 180, -20, 0, 5], ['pond', 170, 20, 0, 22], ['graves', 200, -200, 10]],
    rocks: 60, cacti: 520, snow: 0.45, par: 180,
  },
]
