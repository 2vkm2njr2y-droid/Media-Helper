let pdfjsLib;

const language = await window.mediaApp.getLanguage();
const copy = language === 'en-US' ? {
  appName: 'Ningran Media Player', openFolder: 'Open Folder', noFolder: 'No folder selected',
  emptyTitle: 'Open a media folder', supportedTypes: 'Supports video, images, audio, and PDF documents',
  chooseFolder: 'Choose Folder', playlist: 'Playlist', files: (count) => `${count} files`,
  filterLabel: 'Filter media type', all: 'All media', video: 'Video', image: 'Image', audio: 'Audio', pdf: 'PDF document',
  playlistHint: 'Files will appear here after you choose a folder.', noCategoryFiles: 'No viewable files in this category.',
  noSupportedFiles: 'This folder contains no supported media files.', imageHelp: 'Scroll: previous/next image | Ctrl + scroll: zoom | Drag when zoomed',
  playPause: 'Play or pause', progress: 'Video progress', mute: 'Mute', volume: 'Volume', fullscreen: 'Fullscreen', exitFullscreen: 'Exit fullscreen',
  loadingVideo: 'Loading video...', unsupportedVideo: 'Video cannot be opened or the format is not supported',
  searchPlaceholder: 'Search document text...', searchPdf: 'Search PDF', searchResults: 'Search results', outline: 'Outline',
  openingPdf: 'Opening PDF...', noOutline: 'This document has no available outline.', page: (number) => `Page ${number} · `,
  noResults: 'No results found.', pdfError: (message) => `Unable to open this PDF: ${message}`, unnamedChapter: 'Untitled chapter',
} : {
  appName: '凝然媒体播放器', openFolder: '打开文件夹', noFolder: '尚未选择文件夹',
  emptyTitle: '打开一个媒体文件夹', supportedTypes: '支持视频、图片、音频和 PDF 文档',
  chooseFolder: '选择文件夹', playlist: '播放列表', files: (count) => `${count} 个文件`,
  filterLabel: '媒体类型筛选', all: '全部媒体', video: '视频', image: '图片', audio: '音频', pdf: 'PDF 文档',
  playlistHint: '选择文件夹后，文件会显示在这里。', noCategoryFiles: '这个分类中没有可查看的文件。',
  noSupportedFiles: '此文件夹没有支持的媒体文件。', imageHelp: '滚轮：上一张/下一张　Ctrl + 滚轮：缩放　放大后按住左键拖动',
  playPause: '播放或暂停', progress: '视频进度', mute: '静音', volume: '音量', fullscreen: '全屏', exitFullscreen: '退出全屏',
  loadingVideo: '正在加载视频…', unsupportedVideo: '视频无法打开或格式不受支持',
  searchPlaceholder: '搜索文档内容…', searchPdf: '搜索 PDF', searchResults: '搜索结果', outline: '目录',
  openingPdf: '正在打开 PDF…', noOutline: '此文档没有可用目录。', page: (number) => `第 ${number} 页 · `,
  noResults: '没有找到结果。', pdfError: (message) => `无法打开此 PDF：${message}`, unnamedChapter: '未命名章节',
};

document.documentElement.lang = language;
document.title = copy.appName;

async function loadPdfSupport() {
  if (!pdfjsLib) {
    pdfjsLib = await import('./node_modules/pdfjs-dist/build/pdf.mjs');
    pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('./node_modules/pdfjs-dist/build/pdf.worker.mjs', import.meta.url).href;
  }
  return pdfjsLib;
}

const $ = (selector) => document.querySelector(selector);
const stage = $('#media-stage');
const playlist = $('#playlist');
const filter = $('#filter');
const emptyState = $('#empty-state');
const nowPlaying = $('#now-playing');
const fileCount = $('#file-count');
const folderName = $('#folder-name');
const typeNames = { video: copy.video, image: copy.image, audio: copy.audio, pdf: copy.pdf };
const icons = { video: '🎬', image: '🖼', audio: '🎧', pdf: 'PDF' };
let state = { folder: '', files: [], filter: 'all', currentPath: null, currentIndex: -1 };

function applyStaticText() {
  $('#brand-name').textContent = copy.appName;
  $('#open-folder').textContent = copy.openFolder;
  $('#folder-name').textContent = copy.noFolder;
  $('#empty-title').textContent = copy.emptyTitle;
  $('#supported-types').textContent = copy.supportedTypes;
  $('#empty-open').textContent = copy.chooseFolder;
  $('#playlist-title').textContent = copy.playlist;
  $('#filter').setAttribute('aria-label', copy.filterLabel);
  [...filter.options].forEach((option) => { option.textContent = copy[option.value] || copy.pdf; });
  playlist.replaceChildren(element('p', { class: 'playlist-hint' }, copy.playlistHint));
}

function filteredFiles() {
  return state.filter === 'all' ? state.files : state.files.filter((file) => file.type === state.filter);
}

function element(tag, attributes = {}, text = '') {
  const node = document.createElement(tag);
  Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, value));
  if (text) node.textContent = text;
  return node;
}

function renderPlaylist({ preserveScroll = false, revealActive = false } = {}) {
  const previousScrollTop = preserveScroll ? playlist.scrollTop : 0;
  const files = filteredFiles();
  fileCount.textContent = copy.files(files.length);
  playlist.replaceChildren();
  if (!files.length) {
    playlist.append(element('p', { class: 'playlist-hint' }, copy.noCategoryFiles));
    return;
  }
  files.forEach((file) => {
    const item = element('button', { class: `playlist-item${file.path === state.currentPath ? ' active' : ''}`, type: 'button', title: file.name });
    item.append(element('span', { class: `file-icon ${file.type}` }, icons[file.type]));
    const info = element('span', { class: 'file-info' });
    info.append(element('span', { class: 'file-title' }, file.name));
    info.append(element('span', { class: 'file-kind' }, typeNames[file.type]));
    item.append(info);
    item.addEventListener('click', () => openFile(file));
    playlist.append(item);
  });
  if (preserveScroll) {
    playlist.scrollTop = previousScrollTop;
    if (revealActive) requestAnimationFrame(() => playlist.querySelector('.playlist-item.active')?.scrollIntoView({ block: 'nearest' }));
  }
}

async function chooseFolder() {
  const response = await window.mediaApp.chooseFolder();
  if (!response) return;
  state = { folder: response.folder, files: response.files, filter: 'all', currentPath: null, currentIndex: -1 };
  filter.value = 'all';
  folderName.textContent = response.folder;
  emptyState.classList.add('hidden');
  stage.classList.remove('hidden');
  nowPlaying.classList.remove('hidden');
  renderPlaylist();
  if (response.files.length) openFile(response.files[0]);
  else showNoFiles();
}

function showNoFiles() {
  stage.replaceChildren(element('div', { class: 'empty-state' }, copy.noSupportedFiles));
  nowPlaying.textContent = '';
}

function setNowPlaying(file, extra = '') {
  nowPlaying.replaceChildren(
    element('span', { class: 'type-dot' }, icons[file.type]),
    element('span', { class: 'file-label', title: file.name }, file.name),
    element('span', { class: 'hint' }, extra)
  );
}

function openFile(file) {
  if (!file) return;
  state.currentPath = file.path;
  state.currentIndex = filteredFiles().findIndex((entry) => entry.path === file.path);
  renderPlaylist({ preserveScroll: true, revealActive: true });
  stage.replaceChildren();
  setNowPlaying(file, file.type === 'image' ? copy.imageHelp : '');
  ({ video: renderVideo, image: renderImage, audio: renderAudio, pdf: renderPdf })[file.type](file);
}

function openRelative(direction, preferredType) {
  const list = filteredFiles();
  if (!list.length) return;
  let index = list.findIndex((file) => file.path === state.currentPath);
  if (index === -1) index = 0;
  for (let count = 0; count < list.length; count += 1) {
    index = (index + direction + list.length) % list.length;
    if (!preferredType || list[index].type === preferredType) return openFile(list[index]);
  }
}

function formatTime(seconds = 0) {
  if (!Number.isFinite(seconds)) return '0:00';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;
}

function renderVideo(file) {
  const wrap = element('div', { class: 'video-wrap' });
  const video = element('video', { id: 'video', src: file.url, preload: 'metadata' });
  const controls = element('div', { class: 'video-controls' });
  const toggle = element('button', { class: 'video-button', type: 'button', title: copy.playPause }, '▶');
  const current = element('span', { class: 'time-label' }, '0:00');
  const timeline = element('input', { class: 'timeline', type: 'range', min: '0', max: '1000', value: '0', 'aria-label': copy.progress });
  const total = element('span', { class: 'time-label' }, '0:00');
  const mute = element('button', { class: 'video-button', type: 'button', title: copy.mute }, '🔊');
  const volume = element('input', { class: 'volume-slider', type: 'range', min: '0', max: '100', value: '100', 'aria-label': copy.volume });
  const fullscreen = element('button', { class: 'video-button', type: 'button', title: copy.fullscreen }, '⛶');
  const preview = element('div', { class: 'preview-popover hidden' });
  const previewCanvas = element('canvas', { width: '320', height: '180' });
  const previewTime = element('span', {}, '0:00');
  const loading = element('div', { class: 'video-loading' });
  loading.append(element('span', { class: 'loading-spinner' }), element('span', {}, copy.loadingVideo));
  preview.append(previewCanvas, previewTime);
  controls.append(toggle, current, timeline, total, mute, volume, fullscreen);
  wrap.append(video, loading, controls, preview);
  stage.append(wrap);

  const previewVideo = document.createElement('video');
  previewVideo.muted = true; previewVideo.preload = 'metadata';
  const context = previewCanvas.getContext('2d');
  let pendingPreview = null;
  let wantedPreviewTime = null;
  let previewSourceLoaded = false;
  let controlsTimeout = null;
  let taggedRotation = 0;
  let presentationRotation = 0;
  function applyVideoOrientation() {
    if (!video.videoWidth || !video.videoHeight) return;
    presentationRotation = taggedRotation && video.videoWidth > video.videoHeight ? taggedRotation : 0;
    const box = wrap.getBoundingClientRect();
    const rotated = presentationRotation === 90 || presentationRotation === 270;
    const displayedWidth = rotated ? video.videoHeight : video.videoWidth;
    const displayedHeight = rotated ? video.videoWidth : video.videoHeight;
    const scale = Math.min(box.width / displayedWidth, box.height / displayedHeight);
    const finalWidth = Math.max(1, Math.floor(displayedWidth * scale));
    const finalHeight = Math.max(1, Math.floor(displayedHeight * scale));
    video.style.inset = 'auto';
    video.style.left = '50%'; video.style.top = '50%';
    video.style.width = `${rotated ? finalHeight : finalWidth}px`;
    video.style.height = `${rotated ? finalWidth : finalHeight}px`;
    video.style.objectFit = 'fill';
    video.style.transform = `translate(-50%, -50%) rotate(${presentationRotation}deg)`;
    if (previewVideo.readyState >= 1) sizePreviewCanvas();
  }
  new ResizeObserver(applyVideoOrientation).observe(wrap);
  window.mediaApp.videoRotation(file.path).then((rotation) => { taggedRotation = rotation; applyVideoOrientation(); }).catch(() => {});
  video.addEventListener('loadedmetadata', () => { total.textContent = formatTime(video.duration); applyVideoOrientation(); });
  video.addEventListener('loadeddata', () => loading.classList.add('hidden'), { once: true });
  video.addEventListener('error', () => {
    loading.replaceChildren(element('span', {}, copy.unsupportedVideo));
  }, { once: true });
  video.addEventListener('canplay', () => video.play().catch(() => {}), { once: true });
  video.addEventListener('timeupdate', () => {
    if (!timeline.matches(':active') && Number.isFinite(video.duration)) timeline.value = String(Math.round(video.currentTime / video.duration * 1000));
    current.textContent = formatTime(video.currentTime);
  });
  video.addEventListener('play', () => { toggle.textContent = 'Ⅱ'; });
  video.addEventListener('pause', () => { toggle.textContent = '▶'; });
  video.addEventListener('ended', () => openRelative(1));
  toggle.addEventListener('click', () => video.paused ? video.play() : video.pause());
  video.addEventListener('click', () => video.paused ? video.play() : video.pause());
  timeline.addEventListener('input', () => {
    if (Number.isFinite(video.duration)) video.currentTime = Number(timeline.value) / 1000 * video.duration;
  });
  timeline.addEventListener('mousemove', (event) => showVideoPreview(event));
  timeline.addEventListener('mouseenter', (event) => showVideoPreview(event));
  timeline.addEventListener('mouseleave', () => preview.classList.add('hidden'));
  function sizePreviewCanvas() {
    if (!previewVideo.videoWidth || !previewVideo.videoHeight) return;
    const maxWidth = 180;
    const maxHeight = 120;
    const rotated = presentationRotation === 90 || presentationRotation === 270;
    const displayedWidth = rotated ? previewVideo.videoHeight : previewVideo.videoWidth;
    const displayedHeight = rotated ? previewVideo.videoWidth : previewVideo.videoHeight;
    const scale = Math.min(maxWidth / displayedWidth, maxHeight / displayedHeight);
    const width = Math.max(1, Math.round(displayedWidth * scale));
    const height = Math.max(1, Math.round(displayedHeight * scale));
    previewCanvas.width = width * 2;
    previewCanvas.height = height * 2;
    previewCanvas.style.width = `${width}px`;
    previewCanvas.style.height = `${height}px`;
  }
  function loadPreviewSource() {
    if (previewSourceLoaded) return;
    previewSourceLoaded = true;
    previewVideo.src = file.url;
    previewVideo.load();
  }
  function showVideoPreview(event) {
    if (!Number.isFinite(video.duration)) return;
    const rect = timeline.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
    const time = ratio * video.duration;
    preview.style.left = `${event.clientX - wrap.getBoundingClientRect().left}px`;
    preview.classList.remove('hidden'); previewTime.textContent = formatTime(time);
    wantedPreviewTime = time;
    loadPreviewSource();
    clearTimeout(pendingPreview);
    pendingPreview = setTimeout(() => {
      if (previewVideo.readyState >= 1 && Math.abs(previewVideo.currentTime - time) > .25) previewVideo.currentTime = time;
    }, 45);
  }
  previewVideo.addEventListener('loadedmetadata', () => {
    sizePreviewCanvas();
    if (wantedPreviewTime !== null) previewVideo.currentTime = wantedPreviewTime;
  });
  previewVideo.addEventListener('seeked', () => {
    if (!previewVideo.videoWidth) return;
    context.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    context.save();
    if (presentationRotation === 90) {
      context.translate(previewCanvas.width, 0); context.rotate(Math.PI / 2);
      context.drawImage(previewVideo, 0, 0, previewCanvas.height, previewCanvas.width);
    } else if (presentationRotation === 270) {
      context.translate(0, previewCanvas.height); context.rotate(-Math.PI / 2);
      context.drawImage(previewVideo, 0, 0, previewCanvas.height, previewCanvas.width);
    } else if (presentationRotation === 180) {
      context.translate(previewCanvas.width, previewCanvas.height); context.rotate(Math.PI);
      context.drawImage(previewVideo, 0, 0, previewCanvas.width, previewCanvas.height);
    } else context.drawImage(previewVideo, 0, 0, previewCanvas.width, previewCanvas.height);
    context.restore();
  });
  mute.addEventListener('click', () => {
    video.muted = !video.muted;
    mute.textContent = video.muted || video.volume === 0 ? '🔇' : '🔊';
    if (!video.muted) volume.value = String(Math.round(video.volume * 100));
  });
  volume.addEventListener('input', () => {
    video.volume = Number(volume.value) / 100;
    video.muted = video.volume === 0;
    mute.textContent = video.muted ? '🔇' : '🔊';
  });
  function wakeControls() {
    controls.classList.remove('controls-hidden');
    clearTimeout(controlsTimeout);
    if (document.fullscreenElement === wrap) controlsTimeout = setTimeout(() => controls.classList.add('controls-hidden'), 2000);
  }
  wrap.addEventListener('mousemove', wakeControls);
  wrap.addEventListener('mouseenter', wakeControls);
  controls.addEventListener('mouseenter', wakeControls);
  fullscreen.addEventListener('click', () => {
    if (document.fullscreenElement === wrap) document.exitFullscreen?.();
    else wrap.requestFullscreen?.();
  });
  document.addEventListener('fullscreenchange', () => {
    const active = document.fullscreenElement === wrap;
    fullscreen.textContent = active ? '↙' : '⛶';
    fullscreen.title = active ? copy.exitFullscreen : copy.fullscreen;
    if (active) wakeControls(); else { clearTimeout(controlsTimeout); controls.classList.remove('controls-hidden'); }
  });
  wrap.addEventListener('keydown', (event) => { if (event.key === 'Escape' && document.fullscreenElement === wrap) document.exitFullscreen?.(); });
}

function renderImage(file) {
  const wrap = element('div', { class: 'image-wrap' });
  const image = element('img', { src: file.url, alt: file.name, draggable: 'false' });
  let scale = 1;
  let panX = 0;
  let panY = 0;
  let dragStartX = 0;
  let dragStartY = 0;
  let dragStartPanX = 0;
  let dragStartPanY = 0;
  let isDragging = false;
  const getPanBounds = () => {
    const baseWidth = image.offsetWidth;
    const baseHeight = image.offsetHeight;
    const extraSpace = Math.max(24, Math.round(Math.min(wrap.clientWidth, wrap.clientHeight) * .1));
    return {
      x: Math.max(0, (baseWidth * scale - wrap.clientWidth) / 2) + extraSpace,
      y: Math.max(0, (baseHeight * scale - wrap.clientHeight) / 2) + extraSpace,
    };
  };
  const limitPan = () => {
    const bounds = getPanBounds();
    panX = Math.max(-bounds.x, Math.min(bounds.x, panX));
    panY = Math.max(-bounds.y, Math.min(bounds.y, panY));
  };
  const applyScale = () => {
    if (scale <= 1) { panX = 0; panY = 0; }
    else limitPan();
    image.style.transform = `translate(calc(-50% + ${panX}px), calc(-50% + ${panY}px)) scale(${scale})`;
    wrap.classList.toggle('is-zoomed', scale > 1);
  };
  wrap.append(image);
  stage.append(wrap, element('span', { class: 'image-help' }, copy.imageHelp));
  image.addEventListener('load', applyScale, { once: true });
  applyScale();
  new ResizeObserver(applyScale).observe(wrap);
  wrap.addEventListener('wheel', (event) => {
    event.preventDefault();
    if (event.ctrlKey) {
      scale = Math.max(.1, Math.min(8, scale * (event.deltaY < 0 ? 1.15 : .87)));
      applyScale();
    } else openRelative(event.deltaY > 0 ? 1 : -1, 'image');
  }, { passive: false });
  image.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || scale <= 1) return;
    isDragging = true;
    dragStartX = event.clientX;
    dragStartY = event.clientY;
    dragStartPanX = panX;
    dragStartPanY = panY;
    image.setPointerCapture(event.pointerId);
    wrap.classList.add('is-dragging');
    event.preventDefault();
  });
  image.addEventListener('pointermove', (event) => {
    if (!isDragging) return;
    const bounds = getPanBounds();
    panX = Math.max(-bounds.x, Math.min(bounds.x, dragStartPanX + event.clientX - dragStartX));
    panY = Math.max(-bounds.y, Math.min(bounds.y, dragStartPanY + event.clientY - dragStartY));
    applyScale();
    event.preventDefault();
  });
  const stopDragging = (event) => {
    if (!isDragging) return;
    isDragging = false;
    if (event?.pointerId !== undefined && image.hasPointerCapture(event.pointerId)) image.releasePointerCapture(event.pointerId);
    wrap.classList.remove('is-dragging');
  };
  image.addEventListener('pointerup', stopDragging);
  image.addEventListener('pointercancel', stopDragging);
  image.addEventListener('lostpointercapture', stopDragging);
  image.addEventListener('dblclick', () => { scale = scale === 1 ? 2 : 1; applyScale(); });
}

function renderAudio(file) {
  const wrap = element('div', { class: 'audio-wrap' });
  wrap.append(element('div', { class: 'audio-cover' }, '♫'), element('h1', { title: file.name }, file.name));
  const audio = element('audio', { src: file.url, controls: '' });
  audio.addEventListener('ended', () => openRelative(1));
  audio.addEventListener('canplay', () => audio.play().catch(() => {}), { once: true });
  wrap.append(audio); stage.append(wrap);
}

async function renderPdf(file) {
  const wrap = element('div', { class: 'pdf-wrap' });
  const side = element('aside', { class: 'pdf-side' });
  const search = element('input', { type: 'search', placeholder: copy.searchPlaceholder, 'aria-label': copy.searchPdf });
  const resultTitle = element('h3', {}, copy.searchResults); const results = element('div', { class: 'pdf-results' });
  const outlineTitle = element('h3', {}, copy.outline); const outline = element('div', { class: 'pdf-outline' });
  side.append(search, resultTitle, results, outlineTitle, outline);
  const pages = element('section', { class: 'pdf-pages' });
  pages.append(element('p', { class: 'pdf-status' }, copy.openingPdf));
  wrap.append(side, pages); stage.append(wrap);
  try {
    const pdfjs = await loadPdfSupport();
    const bytes = await window.mediaApp.readBinary(file.path);
    const documentProxy = await pdfjs.getDocument({ data: new Uint8Array(bytes) }).promise;
    pages.replaceChildren();
    const pageText = [];
    const canvases = [];
    for (let index = 1; index <= documentProxy.numPages; index += 1) {
      const page = await documentProxy.getPage(index);
      const original = page.getViewport({ scale: 1 });
      const scale = Math.min(1.55, Math.max(.55, (pages.clientWidth - 70) / original.width));
      const viewport = page.getViewport({ scale });
      const canvas = element('canvas', { class: 'pdf-page', 'data-page': String(index), width: String(Math.ceil(viewport.width)), height: String(Math.ceil(viewport.height)) });
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      pages.append(canvas); canvases.push(canvas);
      pageText.push((await page.getTextContent()).items.map((item) => item.str).join(' '));
    }
    const tableOfContents = await documentProxy.getOutline();
    if (!tableOfContents?.length) outline.append(element('p', { class: 'pdf-status' }, copy.noOutline));
    else addOutline(documentProxy, tableOfContents, outline, canvases);
    search.addEventListener('input', () => {
      const query = search.value.trim().toLocaleLowerCase(); results.replaceChildren();
      if (!query) return;
      pageText.forEach((text, index) => {
        const foundAt = text.toLocaleLowerCase().indexOf(query);
        if (foundAt < 0) return;
        const result = element('button', { class: 'pdf-result', type: 'button' });
        result.append(document.createTextNode(`${copy.page(index + 1)}${text.slice(Math.max(0, foundAt - 25), foundAt)} `), element('b', {}, text.slice(foundAt, foundAt + query.length)), document.createTextNode(text.slice(foundAt + query.length, foundAt + query.length + 35)));
        result.addEventListener('click', () => canvases[index].scrollIntoView({ behavior: 'smooth', block: 'start' })); results.append(result);
      });
      if (!results.children.length) results.append(element('p', { class: 'pdf-status' }, copy.noResults));
    });
  } catch (error) { pages.replaceChildren(element('p', { class: 'pdf-status' }, copy.pdfError(error.message))); }
}

function addOutline(documentProxy, entries, container, canvases, level = 0) {
  entries.forEach((entry) => {
    const button = element('button', { class: 'outline-button', type: 'button', style: `padding-left:${7 + level * 13}px` }, entry.title || copy.unnamedChapter);
    button.addEventListener('click', async () => {
      try { const destination = typeof entry.dest === 'string' ? await documentProxy.getDestination(entry.dest) : entry.dest; const index = await documentProxy.getPageIndex(destination[0]); canvases[index].scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch { /* 忽略没有页码的目录项 */ }
    });
    container.append(button); if (entry.items?.length) addOutline(documentProxy, entry.items, container, canvases, level + 1);
  });
}

$('#open-folder').addEventListener('click', chooseFolder);
$('#empty-open').addEventListener('click', chooseFolder);
filter.addEventListener('change', () => {
  state.filter = filter.value;
  const list = filteredFiles();
  renderPlaylist();
  if (list.length && !list.some((file) => file.path === state.currentPath)) openFile(list[0]);
  else if (!list.length) showNoFiles();
  else { state.currentIndex = list.findIndex((file) => file.path === state.currentPath); }
});
window.addEventListener('keydown', (event) => {
  if (!state.currentPath) return;
  const current = state.files.find((file) => file.path === state.currentPath);
  const isInteractiveTarget = event.target.closest?.('button, input, select, textarea, [contenteditable="true"]');
  if ((event.key === ' ' || event.code === 'Space') && current?.type === 'video' && !isInteractiveTarget) {
    const video = $('#video');
    if (video) {
      event.preventDefault();
      if (video.paused) video.play().catch(() => {});
      else video.pause();
    }
    return;
  }
  if (event.target.tagName === 'INPUT') return;
  if (current?.type === 'video' && (event.key === 'ArrowRight' || event.key === 'ArrowLeft')) {
    const video = $('#video');
    if (video) {
      event.preventDefault();
      const change = event.key === 'ArrowRight' ? 10 : -10;
      video.currentTime = Math.max(0, Math.min(video.duration || 0, video.currentTime + change));
    }
  } else if (current?.type === 'image' && event.key === 'ArrowRight') openRelative(1, 'image');
  else if (current?.type === 'image' && event.key === 'ArrowLeft') openRelative(-1, 'image');
});

applyStaticText();
const launched = await window.mediaApp.getLaunchFile();
if (launched) {
  state = { folder: launched.folder, files: launched.files, filter: 'all', currentPath: null, currentIndex: -1 };
  folderName.textContent = launched.folder;
  emptyState.classList.add('hidden'); stage.classList.remove('hidden'); nowPlaying.classList.remove('hidden');
  renderPlaylist();
  openFile(launched.files.find((file) => file.path === launched.selectedPath) || launched.files[0]);
}
