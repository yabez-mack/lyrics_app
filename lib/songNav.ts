/** The songs currently listed on Home, in order, so the song page can go to the previous / next one. */
let queue: any[] = [];

export function setSongQueue(list: any[]) {
  queue = list;
}

export function getSongQueue() {
  return queue;
}
