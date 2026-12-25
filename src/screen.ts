// The shape of the window. The camera's angle is fixed from top to bottom, so on a phone held upright much less fits from left to right.
const shape = (): number => (typeof innerWidth === 'number' && typeof innerHeight === 'number' && innerHeight > 0 ? innerWidth / innerHeight : 1.6);
/** A phone held upright. */
export const upright = (): boolean => shape() < 0.8;
/** How far back to stand so that something wide fits as well as it does on a laptop: `want` there, up to `most` times as far on a narrow screen. */
export const fit = (want: number, most = 2.1): number => want * Math.min(most, Math.max(1, (1.5 / shape()) ** 0.65));
