/**
 * Stills for the written lessons: one picture per part, taken from the finished video and stored at
 * /images/school/<lesson>/<part number>.webp. Each number is the second the part starts at in the
 * video (the picture plays it from there); null = the part has no picture. `wide` lessons have the
 * strip with burned-in captions cropped off, so their pictures are 960x416 instead of 960x540.
 * Pure data, no imports.
 */
export type LessonPictures = { readonly wide?: true; readonly parts: readonly (number | null)[] };

/**
 * Lessons whose video is still being made: how many of the written sections have a labeled still
 * from the new video, in order, at the same /images/school/<lesson>/<number>.webp address.
 */
export const SCHOOL_STILLS: Readonly<Record<string, number>> = {
  "refrigeration-cycle": 5,
  "volts-amps-ohms": 5,
  "switches-and-loads": 4,
};

export const SCHOOL_PICTURES: Readonly<Record<string, LessonPictures>> = {
  "ai-data-center-cooling": { parts: [0, 7, 37, 62, 93, 111, 126, 143, 173, 186, 205, 232, 243, 260, 276, 287, 307, null] },
  "air-handler": { wide: true, parts: [0, 15, 45, null, 95, 123, 181, 210, 236, 250, 293, null] },
  "boiler-relief-valve": { wide: true, parts: [0, 16, 36, 53, 79, 99, 128, 161, 182] },
  "boiler-unit": { parts: [0, 14, 56, 148, 230, 340, 470, null] },
  "building-automation": { parts: [0, 22, 36, 77, 115, 146, 170, 192, 212, 270, 283, 303, 336, 388, 416, 465, 558] },
  "capacitors-fail": { wide: true, parts: [0, 52, 116, 174, 247, 333, 421] },
  "case-file-cracked-heat-exchanger": { wide: true, parts: [0, 52, 134, 185, 234, 297, 349, 431] },
  "central-air-conditioner": { parts: [0, 55, 117, 172, 219, 253, 295, 350] },
  "chiller-plant-room": { parts: [0, 67, 123, 145, 223, 273, 314, 360, 391, 469, 502] },
  "commercial-boiler": { wide: true, parts: [0, 15, 45, 86, 113, 142, 162, 185, 225, 256, 303, 337, 382, 403] },
  "commercial-building": { parts: [0, 13, 64, 107, 200, 279, 365, 409, 442, 484, 579, 657, 705] },
  "complete-chiller-plant": { wide: true, parts: [0, null, 57, 127, 171, 217, 269, 315, 416, 434, 545, 624, 722, null] },
  "compressor-wont-start": { parts: [0, 31, 83, 139, 224, 309, 404, 446] },
  "condenser-fan-not-spinning": { wide: true, parts: [0, 10, 32, 60, 110, 176, 218, 239, 288, 306] },
  "duct-sizing-install": { parts: [0, 30, 172, 334, 644, 780, 1032, 1117, 1206, 1504] },
  "electric-motor": { wide: true, parts: [0, 14, 43, 94, 132, 193, 209, null, 263, 281] },
  "five-home-systems": { parts: [0, 42, 93, 145, 186, 233, 277] },
  "furnace-overheating": { parts: [0, 7, 23, 51, 74, null, 144, 165, 180, 217, 244] },
  "furnace-sequence": { parts: [0, 33, 72, 116, 134, 188, 216, 260, 291, 317, 360] },
  "geothermal": { parts: [0, 18, 77, 111, 161, 196, 239, 286, 335, 380, 424, 478, 500, 524, 577] },
  "heat-pump-whole-house": { parts: [0, 14, 67, 94, 142, 178, 224, 280, 323, 373, 443, 492, 526, 561] },
  "hydronic-system": { parts: [0, 17, 64, 94, 105, 134, 161, 191, 217, 233, 281, 307, 342, 364, 410, null, 452, 516] },
  "ice-rink": { parts: [0, 20, 58, 80, 114, 131, 164, 182, 212, 262, 285, 318, 381, 391, 439, 481, 531, 576, 615, 635] },
  "inducer-runs-no-heat": { parts: [0, 18, 49, 91, null, null, 177, 212, null, 267] },
  "inside-40-ton-rtu": { wide: true, parts: [0, 30, 75, 117, 153, 164, 208, 235, 249, 311] },
  "lights-then-shuts-off": { wide: true, parts: [0, 16, 80, 152, 177, 214] },
  "mini-split": { parts: [0, 12, 63, 176, 255, 489, 562, 590, 624] },
  "read-any-schematic": { parts: [0, 26, null, 99, 118, 144, null, 195, 234, 257] },
  "reciprocating-compressor": { parts: [0, 19, 43, 83, 142, 171] },
  "rtu-cooling-to-heating": { wide: true, parts: [0, 20, 38, 54, 110, 159, 225] },
  "rtu-fails-at-3pm": { wide: true, parts: [0, 47, 119, 158, 228, 309, 368] },
  "screw-compressor": { parts: [0, 24, 39, 64, 105, 131, 156, 199] },
  "scroll-compressor": { parts: [0, 24, 39, 72, 110, 171, null] },
  "sensible-latent-heat": { wide: true, parts: [0, 11, 42, null, 125, 169] },
  "superheat-subcooling": { parts: [0, 20, 109, 167, 222, 268] },
  "supermarket-refrigeration": { parts: [0, 8, 27, 40, 69, 86, 114, 141, 160, 167, 196, 221, 232, 249, 264, 275, 293, 305, 331] },
  "thermostat-calls-no-heat": { parts: [0, 6, 28, 62, 79, null, null, 153, 193, 224, 239] },
  "vfd-how-it-works": { parts: [0, 31, 84, 121, 175, 263, 285, 353, 428] },
  "vfd-troubleshooting": { parts: [0, 35, 78, 171, 256, 297, 373, 396, 422, 494] },
  "water-vs-air-cooled-chiller": { wide: true, parts: [0, 17, 35, 65, 94, 120, 176, 228, 252, 304, 345] },
};
