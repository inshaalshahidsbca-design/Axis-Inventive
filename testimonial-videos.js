// Client videos are managed on admin.html and stored in testimonials.json.
// { name: 'Client name', company: 'Company', youtubeId: '11-character ID' }
// Or { name: 'Client name', company: 'Company', src: 'assets/uploads/client-video.mp4', captions: 'assets/uploads/client-video.vtt' }
// Optional for an .mp4: start: 12  (seconds; the card opens at that moment of the video)
// Videos play silently on a loop as previews; clicking one plays it with sound and controls.
const testimonialTrack = document.getElementById('testimonial-track');
if (testimonialTrack) {
  fetch('testimonials.json', { cache: 'no-cache' }).then(response => response.ok ? response.json() : []).then(render).catch(() => {});
}
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let activePreviewVideo = null;
function pauseOtherVideos(current) {
  testimonialTrack.querySelectorAll('video').forEach(other => {
    if (other === current) return;
    other.pause();
    other.classList.remove('is-playing');
    if (!other.classList.contains('is-preview')) {
      other.classList.add('is-preview');
      other.muted = true; other.loop = true; other.controls = false;
      other.tabIndex = 0; other.setAttribute('role', 'button');
    }
  });
}
// Silent looping preview: no controls, clickable. Only one video plays at a time.
function makePreview(video) {
  video.classList.add('is-preview');
  video.muted = true; video.loop = true; video.controls = false;
  video.tabIndex = 0; video.setAttribute('role', 'button');
  video.setAttribute('aria-label', video.getAttribute('aria-label') + ' (play with sound)');
  video.addEventListener('play', () => {
    video.classList.add('is-playing');
    pauseOtherVideos(video);
  });
  video.addEventListener('pause', () => { video.classList.remove('is-playing'); });
  video.addEventListener('ended', () => { video.classList.remove('is-playing'); });
  const activate = () => {
    if (!video.classList.contains('is-preview')) return;
    pauseOtherVideos(video);
    activePreviewVideo = null;
    video.classList.remove('is-preview');
    video.loop = true; video.muted = false; video.controls = true;
    video.removeAttribute('role'); video.removeAttribute('tabindex');
    video.play().catch(() => {});
  };
  video.addEventListener('click', activate);
  video.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); activate(); } });
}
function render(testimonialVideos) {
  if (!Array.isArray(testimonialVideos) || !testimonialVideos.length) return;
  const cards = [];
  for (const item of testimonialVideos) {
    const card = document.createElement('article'); card.className = 'testimonial-card';
    let player;
    if (/^[a-zA-Z0-9_-]{11}$/.test(item.youtubeId || '')) {
      player = document.createElement('iframe');
      player.src = `https://www.youtube-nocookie.com/embed/${item.youtubeId}` + (reducedMotion.matches ? '' : `?autoplay=1&mute=1&loop=1&playlist=${item.youtubeId}&playsinline=1`);
      player.title = `${item.name} — video testimonial`; player.loading = 'lazy'; player.allowFullscreen = true;
      player.allow = 'autoplay; encrypted-media; picture-in-picture'; player.referrerPolicy = 'strict-origin-when-cross-origin';
    } else if (/^assets\/(?:uploads\/|videos\/)?[a-zA-Z0-9_-]+\.mp4$/.test(item.src || '')) {
      player = document.createElement('video'); player.src = item.src + (Number(item.start) > 0 ? '#t=' + Number(item.start) : ''); player.playsInline = true; player.preload = 'metadata';
      player.setAttribute('aria-label', `${item.name} — video testimonial`);
      makePreview(player);
      if (/^assets\/(?:uploads\/|videos\/)?[a-zA-Z0-9_-]+\.vtt$/.test(item.captions || '')) {
        const track = document.createElement('track'); track.src = item.captions; track.kind = 'captions'; track.srclang = item.language || 'en'; track.label = 'Captions'; player.append(track);
      }
    } else continue;
    // Video only: no caption under the card (the name is still the player's accessible label).
    card.append(player); cards.push(card);
  }
  if (cards.length) {
    testimonialTrack.replaceChildren(...cards);
    document.getElementById('testimonial-controls').hidden = cards.length < 2;
    testimonialTrack.dispatchEvent(new Event('carousel:update'));
    // Only one silent preview plays at a time while on screen.
    if ('IntersectionObserver' in window) {
      const visible = new Set();
      const syncPreview = () => {
        if (reducedMotion.matches) return;
        const activeSound = testimonialTrack.querySelector('video:not(.is-preview)');
        if (activeSound) return;
        if (activePreviewVideo && visible.has(activePreviewVideo) && activePreviewVideo.classList.contains('is-preview')) return;
        const next = [...testimonialTrack.querySelectorAll('video.is-preview')].find(video => visible.has(video));
        if (next) {
          activePreviewVideo = next;
          pauseOtherVideos(next);
          next.play().catch(() => {});
        } else if (activePreviewVideo) {
          activePreviewVideo.pause();
          activePreviewVideo = null;
        }
      };
      const previewObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (entry.isIntersecting) visible.add(entry.target);
          else {
            visible.delete(entry.target);
            if (entry.target.classList.contains('is-preview')) entry.target.pause();
            if (entry.target === activePreviewVideo) activePreviewVideo = null;
          }
        });
        syncPreview();
      }, { threshold: 0.25 });
      testimonialTrack.querySelectorAll('video').forEach(video => previewObserver.observe(video));
    }
  }
}
