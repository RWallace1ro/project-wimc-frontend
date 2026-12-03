// Free accounts can keep up to FREE_PHOTO_LIMIT closet photos; the one-time
// "Unlock Everything" purchase (or a legacy subscription) removes the limit.
//
// Counting asks Cloudinary for every section's image list (merging each card's
// sub-sections), the same lists the closet itself shows. Those lists are cached
// by Cloudinary's CDN for about a minute, so the limit is deliberately soft: a
// few photos added in quick succession can slip past 50. Nothing already
// uploaded is ever removed.
import { fetchImagesForSection } from "./CloudinaryAPI";

export const FREE_PHOTO_LIMIT = 50;

/** Total photos across the main closet's cards. Returns 0 on any failure
 *  (fail open — never block someone because a lookup hiccuped). */
export async function countClosetPhotos(sectionTags) {
  try {
    const lists = await Promise.all(sectionTags.map((t) => fetchImagesForSection(t)));
    const seen = new Set();
    for (const url of lists.flat()) if (url) seen.add(url);
    return seen.size;
  } catch {
    return 0;
  }
}
