/** Hill towns and landslide-affected places, for choosing a point by name (coordinates rounded to 0.01°). */
export const PLACES: [string, number, number][] = [
  ["Aizawl, Mizoram", 23.73, 92.72],
  ["Darjeeling, West Bengal", 27.04, 88.26],
  ["Dehradun, Uttarakhand", 30.32, 78.03],
  ["Dharamshala, Himachal Pradesh", 32.22, 76.32],
  ["Gangtok, Sikkim", 27.33, 88.61],
  ["Guwahati, Assam", 26.14, 91.74],
  ["Imphal, Manipur", 24.82, 93.94],
  ["Itanagar, Arunachal Pradesh", 27.08, 93.61],
  ["Joshimath, Uttarakhand", 30.56, 79.56],
  ["Kalpetta (Wayanad), Kerala", 11.61, 76.08],
  ["Kedarnath, Uttarakhand", 30.73, 79.07],
  ["Kohima, Nagaland", 25.67, 94.11],
  ["Kullu, Himachal Pradesh", 31.96, 77.11],
  ["Madikeri (Kodagu), Karnataka", 12.42, 75.74],
  ["Mahabaleshwar, Maharashtra", 17.92, 73.66],
  ["Malin, Maharashtra", 19.16, 73.69],
  ["Manali, Himachal Pradesh", 32.24, 77.19],
  ["Mandi, Himachal Pradesh", 31.71, 76.93],
  ["Munnar, Kerala", 10.09, 77.06],
  ["Mussoorie, Uttarakhand", 30.46, 78.07],
  ["Nainital, Uttarakhand", 29.38, 79.46],
  ["Ooty, Tamil Nadu", 11.41, 76.70],
  ["Pithoragarh, Uttarakhand", 29.58, 80.22],
  ["Rudraprayag, Uttarakhand", 30.28, 78.98],
  ["Shillong, Meghalaya", 25.57, 91.88],
  ["Shimla, Himachal Pradesh", 31.10, 77.17],
  ["Srinagar, Jammu and Kashmir", 34.08, 74.80],
  ["Uttarkashi, Uttarakhand", 30.73, 78.44],
];

/** Documented landslide disasters: date and a place within the affected area. */
export const KEY_EVENTS: { date: string; label: string; lat: number; lon: number }[] = [
  { date: "2013-06-17", label: "Kedarnath, Uttarakhand (17 Jun 2013)", lat: 30.73, lon: 79.07 },
  { date: "2018-08-16", label: "Kerala floods, Munnar (16 Aug 2018)", lat: 10.09, lon: 77.06 },
  { date: "2023-07-10", label: "Himachal Pradesh, Shimla (10 Jul 2023)", lat: 31.10, lon: 77.20 },
  { date: "2023-08-14", label: "Himachal Pradesh, Shimla (14 Aug 2023)", lat: 31.10, lon: 77.20 },
];

/** Name (with state) of the listed place within 30 km of a point, if any. */
export function nearPlace(lat: number, lon: number): string | null {
  let best: string | null = null, bd = 30;
  for (const [n, a, b] of PLACES) {
    const d = 111 * Math.hypot(a - lat, (b - lon) * Math.cos((lat * Math.PI) / 180));
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

/** Bounds of the study domain (mainland India) for input checks. */
export const LAT = [6, 38], LON = [68, 98];
export const validPoint = (lat: string, lon: string) => {
  const a = Number(lat), b = Number(lon);
  return lat.trim() !== "" && lon.trim() !== "" && Number.isFinite(a) && Number.isFinite(b) && a >= LAT[0] && a <= LAT[1] && b >= LON[0] && b <= LON[1];
};
