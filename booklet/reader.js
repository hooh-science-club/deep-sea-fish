'use strict';
const viewer = document.querySelector('#viewer');
const pages = document.querySelector('#pages');
const chapters = document.querySelector('#chapters');
const previous = document.querySelector('#prev');
const next = document.querySelector('#next');
const zoom = document.querySelector('#zoom');
const error = document.querySelector('#error');
const last = chapters.options.length;
const pointers = new Map();
let current = 1, first = 1, count = 1;
let width, height, x, y, scale = 1;
let gesture = null;

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
function pageFromURL() {
  const page = Number(location.hash.slice(1));
  return Number.isInteger(page) && page >= 1 && page <= last ? page : 1;
}
function position() {
  const gapX = viewer.clientWidth - width * scale;
  const gapY = viewer.clientHeight - height * scale;
  x = gapX > 0 ? gapX / 2 : clamp(x, gapX, 0);
  y = gapY > 0 ? gapY / 2 : clamp(y, gapY, 0);
  pages.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + scale + ')';
  const enlarged = scale > 1;
  if (pages.classList.contains('enlarged') !== enlarged) {
    pages.classList.toggle('enlarged', enlarged);
    zoom.setAttribute('aria-pressed', String(enlarged));
    document.querySelector('#size').textContent = enlarged ? '全体' : '拡大';
  }
}
function fit() {
  const inset = viewer.clientWidth < 600 ? 4 : 14;
  const ratio = count * 210 / 297;
  height = Math.min(viewer.clientHeight - inset * 2, (viewer.clientWidth - inset * 2) / ratio);
  width = height * ratio;
  pages.style.width = width + 'px';
  pages.style.height = height + 'px';
  scale = 1;
  position();
}
function show(page) {
  current = clamp(page, 1, last);
  const spread = current !== 1 && current !== last && viewer.clientWidth >= 800
    && viewer.clientWidth >= viewer.clientHeight * 1.08;
  first = spread ? current - current % 2 : current;
  count = spread ? 2 : 1;
  gesture = null;
  pointers.clear();
  if (pages.dataset.group !== first + '-' + count) {
    pages.dataset.group = first + '-' + count;
    pages.classList.toggle('spread', spread);
    error.hidden = true;
    const images = [];
    for (let i = first; i < first + count; i++) {
      const image = new Image();
      image.alt = chapters.options[i - 1].text;
      image.draggable = false;
      image.onerror = () => { if (pages.contains(image)) error.hidden = false; };
      image.src = 'page-' + i + '.jpg';
      images.push(image);
    }
    pages.replaceChildren(...images);
  }
  chapters.value = current;
  previous.disabled = first === 1;
  next.disabled = first + count > last;
  document.querySelector('#counter').textContent = (spread ? first + '–' + (first + 1) : first) + ' / ' + last;
  fit();
}
function go(page) {
  if (page < 1 || page > last) return;
  history.replaceState(null, '', '#' + page);
  show(page);
}
function turn(forward) {
  go(forward ? first + count : first - 1);
}
previous.onclick = () => turn(false);
next.onclick = () => turn(true);
chapters.onchange = () => go(Number(chapters.value));
zoom.onclick = () => {
  if (scale > 1) return fit();
  scale = 2;
  // Start at the top of the selected page, where the article begins.
  x = viewer.clientWidth / 2 - width * scale * (current - first + .5) / count;
  y = 0;
  position();
};
document.addEventListener('keydown', event => {
  if (event.target === chapters || event.metaKey || event.ctrlKey || event.altKey) return;
  switch (event.key) {
    case 'ArrowLeft': turn(false); break;
    case 'ArrowRight': turn(true); break;
    case 'Home': go(1); break;
    case 'End': go(last); break;
    case 'Escape': fit(); break;
    default: return;
  }
  event.preventDefault();
});

function point(event) {
  const rect = viewer.getBoundingClientRect();
  return {x:event.clientX - rect.left, y:event.clientY - rect.top};
}
function touchCenter() {
  const [a, b] = pointers.values();
  if (!b) return a;
  return {x:(a.x + b.x) / 2, y:(a.y + b.y) / 2, distance:Math.max(1, Math.hypot(a.x - b.x,a.y - b.y))};
}
function beginGesture(pinched) {
  gesture = {start:touchCenter(), x, y, scale, pinched, moved:false};
}
viewer.addEventListener('pointerdown', event => {
  if (event.button !== 0 || pointers.size >= 2 || error.contains(event.target)) return;
  viewer.setPointerCapture(event.pointerId);
  pointers.set(event.pointerId, point(event));
  beginGesture(pointers.size === 2);
});
viewer.addEventListener('pointermove', event => {
  if (!pointers.has(event.pointerId)) return;
  pointers.set(event.pointerId, point(event));
  const center = touchCenter();
  const {start} = gesture;
  if (Math.hypot(center.x - start.x, center.y - start.y) > 6) gesture.moved = true;
  if (pointers.size === 2) {
    scale = clamp(gesture.scale * center.distance / start.distance, 1, 4);
  }
  if (scale === 1 && !gesture.pinched) return;
  // Keep the point under the fingers in place as their distance changes.
  x = center.x - (start.x - gesture.x) * scale / gesture.scale;
  y = center.y - (start.y - gesture.y) * scale / gesture.scale;
  position();
});
function release(event) {
  if (!pointers.delete(event.pointerId)) return;
  if (pointers.size) return beginGesture(true);
  const {start, pinched, moved} = gesture;
  gesture = null;
  if (event.type !== 'pointerup' || pinched) return;
  const end = point(event), dx = end.x - start.x, dy = end.y - start.y;
  if (scale === 1 && Math.abs(dx) > 42 && Math.abs(dx) > Math.abs(dy) * 1.4) {
    turn(dx < 0);
  } else if (!moved && Math.hypot(dx,dy) < 7 && start.x >= x && start.x <= x + width * scale
      && start.y >= y && start.y <= y + height * scale) {
    if (scale > 1) return fit();
    scale = 2;
    x = start.x - (start.x - x) * scale;
    y = start.y - (start.y - y) * scale;
    position();
  }
}
for (const name of ['pointerup','pointercancel','lostpointercapture']) viewer.addEventListener(name, release);
window.addEventListener('hashchange', () => show(pageFromURL()));
new ResizeObserver(() => show(current)).observe(viewer);
show(pageFromURL());
