const paths={
  pin:'M19 10c0 5-7 12-7 12S5 15 5 10a7 7 0 1 1 14 0ZM14.5 10a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0Z',
  map:'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6 2V5',
  volume:'M3 9h4l5-4v14l-5-4H3zM16 8q4 4 0 8m3-11q7 7 0 14',
  silent:'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m-6 0 6-6',
  camera:'M3 7h4l2-3h6l2 3h4q1 0 1 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 1-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  sunset:'M2 16h20M4 20h16M6 16a6 6 0 0 1 12 0M12 3v3M3 8l2 2m14 0 2-2',
  moon:'M20.5 15A9 9 0 0 1 9 3.5 9 9 0 1 0 20.5 15Z',
  pause:'M8 5v14m8-14v14',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2',
  route:'M8 17.5A2.5 2.5 0 1 1 3 17.5a2.5 2.5 0 1 1 5 0ZM16 6.5a2.5 2.5 0 1 1 5 0 2.5 2.5 0 1 1-5 0ZM8 17.5h9a2.75 2.75 0 0 0 0-5.5H7a2.75 2.75 0 0 1 0-5.5h9',
  bolt:'M14 2 4 14h7l-1 8 10-13h-7z',
  expand:'M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6',
  arrow:'M12 2 3 20l9-4 9 4Z',close:'M6 6l12 12M18 6 6 18',
  rain:'M6 14a4 4 0 1 1 1-8 6 6 0 0 1 11 1 3.6 3.6 0 0 1 0 7M9 13l-2 5m6-5-3 8m7-8-2 5',
  snow:'M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3M3 10l4-1-1-4m12 14-1-4 4-1M3 14l4 1-1 4M18 5l-1 4 4 1',
  left:'M16 4 8 12l8 8',right:'M8 4l8 8-8 8',pedal:'M5 15l7-7 7 7m-14 5 7-7 7 7',brake:'M5 6h14M5 11l7 7 7-7',
  bell:'M4 17h16l-2-3V9a6 6 0 0 0-12 0v5zM10 20q2 3 4 0'
};
export const icon=key=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[key]+'" '+(key==='pause'?'style="stroke-width:3.5"':'')+'/></svg>';
export const fillIcons=root=>root.querySelectorAll('[data-i]').forEach(i=>i.innerHTML=icon(i.dataset.i));
