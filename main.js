import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

// ============================================================
// LENIS — smooth scroll, wired to GSAP ticker
// ============================================================
const lenis = new Lenis({
  duration: 1.2,
  easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
  orientation: 'vertical',
  smoothWheel: true,
});

lenis.on('scroll', ScrollTrigger.update);

gsap.ticker.add(time => {
  lenis.raf(time * 1000);
});
gsap.ticker.lagSmoothing(0);

// ============================================================
// NAV — hamburger + scroll state
// ============================================================
const hamburger = document.getElementById('hamburger');
const mobileMenu = document.getElementById('mobileMenu');
const nav = document.getElementById('nav');

hamburger.addEventListener('click', () => {
  hamburger.classList.toggle('open');
  mobileMenu.classList.toggle('open');
});

// Close mobile menu when a link inside it is clicked
mobileMenu.querySelectorAll('a').forEach(a => {
  a.addEventListener('click', () => {
    hamburger.classList.remove('open');
    mobileMenu.classList.remove('open');
  });
});

// ============================================================
// HERO — canvas frame sequence, scroll-scrubbed
// ============================================================
function initHero() {
  const canvas = document.getElementById('heroCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const totalFrames = 410;
  const frames = [];
  let loadedCount = 0;

  function resize() {
    canvas.width = window.innerWidth * window.devicePixelRatio;
    canvas.height = window.innerHeight * window.devicePixelRatio;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
    ctx.scale(window.devicePixelRatio, window.devicePixelRatio);
  }
  resize();
  window.addEventListener('resize', () => { resize(); drawFrame(currentFrame); });

  let currentFrame = 0;

  function drawFrame(idx) {
    const img = frames[idx];
    if (!img || !img.complete || img.naturalWidth === 0) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const scale = Math.max(vw / img.naturalWidth, vh / img.naturalHeight);
    const w = img.naturalWidth * scale;
    const h = img.naturalHeight * scale;
    const x = (vw - w) / 2;
    const y = (vh - h) / 2;
    ctx.clearRect(0, 0, vw, vh);
    ctx.drawImage(img, x, y, w, h);
  }

  // preload all frames
  for (let i = 0; i < totalFrames; i++) {
    const img = new Image();
    img.src = `/frames/frame_${String(i).padStart(4, '0')}.webp`;
    img.onload = () => {
      loadedCount++;
      if (i === 0) drawFrame(0);
    };
    frames.push(img);
  }

  ScrollTrigger.create({
    trigger: '#hero',
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => {
      const idx = Math.min(
        Math.floor(self.progress * (totalFrames - 1)),
        totalFrames - 1
      );
      if (idx !== currentFrame) {
        currentFrame = idx;
        drawFrame(idx);
      }
    }
  });

  const label = document.querySelector('.hero__scroll-label');
  const heroSection = document.getElementById('hero');
  let scrollProgress = 0;
  let hoveringHero = false;

  function renderLabel() {
    if (!label) return;
    label.style.opacity = hoveringHero ? 1 - scrollProgress : 0;
    label.style.filter = `blur(${scrollProgress * 6}px)`;
  }

  document.addEventListener('mousemove', (e) => {
    const heroRect = heroSection.getBoundingClientRect();
    hoveringHero = e.clientY >= heroRect.top && e.clientY <= heroRect.bottom;
    if (hoveringHero && label) {
      label.style.left = e.clientX + 'px';
      label.style.top = e.clientY + 'px';
    }
    renderLabel();
  });

  heroSection.addEventListener('mouseleave', () => {
    hoveringHero = false;
    renderLabel();
  });

  ScrollTrigger.create({
    trigger: '#hero',
    start: 'top top',
    end: '15% top',
    scrub: true,
    onUpdate: (self) => {
      scrollProgress = self.progress;
      renderLabel();
    }
  });
}

// ============================================================
// GENERIC REVEAL — fade-up on scroll enter
// ============================================================
function initReveal() {
  document.querySelectorAll('.reveal').forEach(el => {
    gsap.to(el, {
      opacity: 1,
      y: 0,
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: el,
        start: 'top 85%',
        toggleActions: 'play none none none',
      },
    });
  });
}

// ============================================================
// HEADLINE REVEALS (section headings)
// ============================================================
function initHeadlineReveals() {
  const selectors = [
    '.built__headline',
    '.how__eyebrow',
    '.how__headline',
    '.how__link',
    '.contact__headline',
    '.footer-cta__headline',
    '.footer-cta__badge',
  ];

  selectors.forEach(sel => {
    document.querySelectorAll(sel).forEach(el => {
      gsap.fromTo(el,
        { opacity: 0, y: 40 },
        {
          opacity: 1,
          y: 0,
          duration: 0.9,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: el,
            start: 'top 85%',
            toggleActions: 'play none none none',
          },
        }
      );
    });
  });
}


// ============================================================
// IMAGINE — scroll-pinned text track + video swap (FIXED & OPTIMIZED)
// ============================================================
function initImagine() {
  const section = document.getElementById('imagine');
  if (!section) return;

  const track = document.getElementById('imagineTrack');
  const items = Array.from(track.querySelectorAll('.imagine__item'));
  const counter = document.getElementById('imagineCounter');
  const videos = ['iv0','iv1','iv2','iv3','iv4','iv5'].map(id => document.getElementById(id));

  // Load and play all videos initially
  videos.forEach(v => { if (v) { v.load(); v.play().catch(() => {}); } });

  const PANELS = 6;
  const GAP = window.innerHeight * 0.5; // Matches the CSS 50vh gap

  function getItemHeight() {
    return items[0] ? items[0].offsetHeight : 80;
  }

  function getCenterY() {
    const left = section.querySelector('.imagine__left');
    const leftH = left ? left.offsetHeight : window.innerHeight;
    return leftH / 2;
  }

  let flashTimeout = null;

  // Handles text coloring state. This is only called when the index changes.
  function updateColors(idx) {
    items.forEach((item, i) => {
      item.style.transition = 'color 0.4s ease';

      if (i < idx) {
        // All items above the active counter are colored dark green [1]
        item.style.color = '#052424'; 
      } else if (i === idx) {
        // Active item flashes neon green, then smoothly settles to dark green [1]
        item.style.color = '#abff02';
        clearTimeout(flashTimeout);
        flashTimeout = setTimeout(() => {
          item.style.color = '#052424';
        }, 400);
      } else {
        // Upcoming items below the counter remain grey [1]
        item.style.color = '#cccccc'; 
      }
    });
  }

  let lastIdx = -1;

  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
    onUpdate: (self) => {
      const p = self.progress;
      
      // Maps progress 0-1 perfectly from index 0 to 5 (PANELS - 1) [2, 3]
      const rawIdx = p * (PANELS - 1); 
      const idx = Math.min(Math.floor(rawIdx), PANELS - 1);
      const intra = rawIdx - idx;

      const itemH = getItemHeight();
      const centerY = getCenterY();
      const step = itemH + GAP;

      // Translate the vertical track smoothly
      const translateY = centerY - (idx * step) - (intra * step) - (itemH / 2);
      track.style.transform = `translateY(${translateY}px)`;

      // Only trigger color and video transitions when the active panel index actually changes
      if (idx !== lastIdx) {
        lastIdx = idx;
        counter.textContent = String(idx + 1).padStart(2, '0');

        // Swap active video layers
        videos.forEach((v, i) => {
          const active = i === idx;
          if (v) {
            v.classList.toggle('imagine__video--active', active);
            if (active) v.play().catch(() => {});
          }
        });

        // Trigger color update once on index change (no continuous overrides)
        updateColors(idx);
      }
    },
  });

  function applyVideoFrameShape() {
    const frame = document.querySelector('.imagine__video-frame');
    if (!frame) return;
    const w = frame.offsetWidth;
    const h = frame.offsetHeight;
    const r = 24;
    const notch = 60;
    const points = [
      `0px ${r}px`,
      `${r}px 0px`,
      `${w - r}px 0px`,
      `${w}px ${r}px`,
      `${w}px ${h - r}px`,
      `${w - r}px ${h}px`,
      `${notch}px ${h}px`,
      `${notch}px ${h - notch}px`,
      `0px ${h - notch}px`,
    ].join(', ');
    frame.style.clipPath = `polygon(${points})`;
  }

  applyVideoFrameShape();
  window.addEventListener('resize', applyVideoFrameShape);

  // Set initial scroll states on load
  counter.textContent = '01';
  updateColors(0);
  const itemH = getItemHeight();
  const centerY = getCenterY();
  track.style.transform = `translateY(${centerY - itemH / 2}px)`;
}


// ============================================================
// YOS — scroll-driven word collapse + background flip
// ============================================================
function initYOS() {
  const section = document.getElementById('yos');
  if (!section) return;

  const sticky = document.getElementById('yosSticky');
  const suffix1 = document.getElementById('yosSuffix1');
  const suffix2 = document.getElementById('yosSuffix2');
  const suffix3 = document.getElementById('yosSuffix3');
  const gap1 = document.getElementById('yosGap1');
  const gap2 = document.getElementById('yosGap2');
  const tm = document.getElementById('yosTM');

  // measure original suffix widths before any animation
  const w1 = suffix1.getBoundingClientRect().width;
  const w2 = suffix2.getBoundingClientRect().width;
  const w3 = suffix3.getBoundingClientRect().width;

  ScrollTrigger.create({
    trigger: section,
    start: 'top top',
    end: 'bottom bottom',
    scrub: 1,
    onUpdate: (self) => {
      const p = self.progress;

      if (p <= 0.5) {
        // Phase 1: fade + shrink suffix words
        const phase = p / 0.5;
        const opacity = 1 - phase;
        const widthFactor = 1 - phase;

        suffix1.style.opacity = opacity;
        suffix2.style.opacity = opacity;
        suffix3.style.opacity = opacity;
        suffix1.style.maxWidth = (widthFactor * w1) + 'px';
        suffix2.style.maxWidth = (widthFactor * w2) + 'px';
        suffix3.style.maxWidth = (widthFactor * w3) + 'px';

        gap1.style.width = '0.25em';
        gap2.style.width = '0.25em';

        sticky.classList.remove('is-white');
        tm.style.opacity = '0';
      }
      else if (p <= 0.85) {
        // Phase 2: collapse gaps so Y O S come together in center
        const phase = (p - 0.5) / 0.35;

        suffix1.style.opacity = '0';
        suffix2.style.opacity = '0';
        suffix3.style.opacity = '0';
        suffix1.style.maxWidth = '0px';
        suffix2.style.maxWidth = '0px';
        suffix3.style.maxWidth = '0px';

        const gapSize = (1 - phase) * 0.25;
        gap1.style.width = gapSize + 'em';
        gap2.style.width = gapSize + 'em';

        sticky.classList.remove('is-white');
        tm.style.opacity = '0';
      }
      else {
        // Phase 3: white background, TM appears
        suffix1.style.opacity = '0';
        suffix2.style.opacity = '0';
        suffix3.style.opacity = '0';
        suffix1.style.maxWidth = '0px';
        suffix2.style.maxWidth = '0px';
        suffix3.style.maxWidth = '0px';

        gap1.style.width = '0em';
        gap2.style.width = '0em';

        sticky.classList.add('is-white');
        tm.style.opacity = '1';
      }
    },
  });
}

// ============================================================
// BENEFITS — ScrollTrigger pinning + video swap + progress bar
// ============================================================
function initBenefits() {
  const sticky = document.getElementById('benefitsSticky');
  if (!sticky) return;

  const videos = sticky.querySelectorAll('.benefits__video');
  const panels = sticky.querySelectorAll('.benefits__panel');
  const progressFill = document.getElementById('benefitsProgressFill');
  const counter = document.getElementById('benefitsCounter');

  let activePanelIdx = 0;

  // Start first video
  videos[0].play().catch(() => {});

  function setActivePanel(newIdx) {
    if (newIdx === activePanelIdx) return;

    const oldIdx = activePanelIdx;
    activePanelIdx = newIdx;

    // Update counter
    if (counter) counter.textContent = String(newIdx + 1).padStart(2, '0');

    // Video crossfade
    gsap.to(videos[oldIdx], { opacity: 0, duration: 0.4, ease: 'power1.inOut' });
    videos[newIdx].play().catch(() => {});
    gsap.fromTo(videos[newIdx], { opacity: 0 }, { opacity: 1, duration: 0.4, ease: 'power1.inOut' });

    // Text crossfade: old out, new in
    const oldPanel = panels[oldIdx];
    const newPanel = panels[newIdx];

    gsap.to(oldPanel, {
      opacity: 0,
      y: -14,
      duration: 0.3,
      ease: 'power2.in',
      onComplete: () => {
        oldPanel.classList.remove('benefits__panel--active');
        gsap.set(oldPanel, { y: 0 });
      },
    });

    newPanel.classList.add('benefits__panel--active');
    gsap.fromTo(newPanel,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.4, ease: 'power3.out', delay: 0.1 }
    );
  }

  // Mobile: no pin, just show first panel
  const isMobile = window.matchMedia('(max-width: 1024px)').matches;
  if (isMobile) return;

  ScrollTrigger.create({
    trigger: sticky,
    start: 'top top',
    end: () => '+=' + (window.innerHeight * 2),
    pin: true,
    scrub: 1,
    onUpdate: (self) => {
      const totalProgress = self.progress * 3; // maps 0-1 → 0-3
      const panelIdx = Math.min(2, Math.floor(totalProgress));

      // Single continuous fill across all 3 panels (0 → 1 total)
      if (progressFill) {
        progressFill.style.transform = `scaleY(${self.progress})`;
      }

      setActivePanel(panelIdx);
    },
  });
}

// ============================================================
// MARQUEE — pause on hover (CSS handles animation)
// ============================================================
function initMarquee() {
  // CSS animation handles the loop; JS adds hover-pause
  const track = document.getElementById('marqueeTrack');
  if (!track) return;

  track.addEventListener('mouseenter', () => {
    track.style.animationPlayState = 'paused';
  });
  track.addEventListener('mouseleave', () => {
    track.style.animationPlayState = 'running';
  });
}

// ============================================================
// CONTACT FORM — simple client-side validation highlight
// ============================================================
function initForm() {
  const form = document.getElementById('contactForm');
  if (!form) return;

  form.addEventListener('submit', e => {
    e.preventDefault();
    const requiredFields = form.querySelectorAll('[required]');
    let valid = true;

    requiredFields.forEach(field => {
      if (!field.value.trim()) {
        valid = false;
        field.style.borderColor = 'rgba(255, 80, 80, 0.5)';
        gsap.fromTo(field, { x: -6 }, { x: 0, duration: 0.4, ease: 'elastic.out(1, 0.4)' });
      } else {
        field.style.borderColor = '';
      }
    });

    if (valid) {
      const btn = form.querySelector('.form__submit');
      btn.textContent = 'Sent! We\'ll be in touch.';
      btn.style.background = 'var(--green)';
      btn.style.color = '#000';
      btn.disabled = true;
    }
  });
}

// ============================================================
// SECTION ENTRY ANIMATIONS
// ============================================================
function initSectionAnimations() {
  // Built section
  gsap.fromTo('.built__logos',
    { opacity: 0, y: 30 },
    {
      opacity: 1, y: 0, duration: 0.8, ease: 'power3.out',
      scrollTrigger: { trigger: '.built__logos', start: 'top 85%' },
    }
  );

  gsap.fromTo('.built__quote',
    { opacity: 0, y: 50 },
    {
      opacity: 1, y: 0, duration: 1, ease: 'power3.out',
      scrollTrigger: { trigger: '.built__quote-wrap', start: 'top 70%' },
    }
  );

  // Footer CTA
  gsap.fromTo('.footer-cta__btn',
    { opacity: 0, y: 20 },
    {
      opacity: 1, y: 0, duration: 0.8, ease: 'power3.out',
      scrollTrigger: { trigger: '.footer-cta__btn', start: 'top 90%' },
    }
  );

  // Contact columns
  gsap.fromTo('.contact__left',
    { opacity: 0, x: -40 },
    {
      opacity: 1, x: 0, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: '.contact__inner', start: 'top 75%' },
    }
  );
  gsap.fromTo('.contact__form',
    { opacity: 0, x: 40 },
    {
      opacity: 1, x: 0, duration: 0.9, ease: 'power3.out',
      scrollTrigger: { trigger: '.contact__inner', start: 'top 75%' },
    }
  );

  // How section
  gsap.fromTo('.how__content',
    { opacity: 0, y: 50 },
    {
      opacity: 1, y: 0, duration: 1, ease: 'power3.out',
      scrollTrigger: { trigger: '.how__content', start: 'top 80%' },
    }
  );

  // Footer brand
  gsap.fromTo('.footer__brand, .footer__col',
    { opacity: 0, y: 30 },
    {
      opacity: 1, y: 0, duration: 0.7, stagger: 0.1, ease: 'power3.out',
      scrollTrigger: { trigger: '.footer__inner', start: 'top 90%' },
    }
  );
}

// ============================================================
// INIT
// ============================================================
document.addEventListener('DOMContentLoaded', () => {
  initHero();
  initReveal();
  initHeadlineReveals();
  initImagine();
  initYOS();
  initBenefits();
  initMarquee();
  initForm();
  initSectionAnimations();

  // Refresh ScrollTrigger after fonts load
  document.fonts.ready.then(() => {
    ScrollTrigger.refresh();
  });
});

document.addEventListener("DOMContentLoaded", () => {
  const poweringYards = document.getElementById("powering-yards");
  if (poweringYards) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          observer.unobserve(entry.target); // Runs the reveal animation once
        }
      });
    }, {
      threshold: 0.15 // Triggers the cascade when 15% of the section is visible
    });
    observer.observe(poweringYards);
  }
});


/* ============================================================
   YOS CANVAS GRID ANIMATION (With Smooth Green to Grey Transition)
   ============================================================ */
function initYOSCanvas() {
  const canvas = document.getElementById('yosCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const stickyElement = document.getElementById('yosSticky');

  // Highly optimized Retina/High-DPI scaling resize handler
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.offsetWidth;
    const h = canvas.offsetHeight;
    
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    
    ctx.resetTransform();
    ctx.scale(dpr, dpr);
  }
  resize();
  window.addEventListener('resize', resize);

  const COLS = 18;
  const ROWS = 10;
  let time = 0;

  // Real-time color & opacity interpolation variables
  let currentR = 189, currentG = 247, currentB = 101;
  let lineOpacityFactor = 0.05;
  let dotOpacityFactor = 0.35;

  function draw() {
    const dpr = window.devicePixelRatio || 1;
    const w = canvas.width / dpr;
    const h = canvas.height / dpr;
    
    ctx.clearRect(0, 0, w, h);

    // Detect if the parent container has transitioned to white
    const isWhite = stickyElement ? stickyElement.classList.contains('is-white') : false;

    // Target States (Neon green on dark background vs Neutral slate-grey on white background) [1, 2]
    const targetR = isWhite ? 107 : 189;
    const targetG = isWhite ? 123 : 247;
    const targetB = isWhite ? 124 : 101;

    // Slightly increase opacity on white background for better visibility & contrast
    const targetLineOpacity = isWhite ? 0.14 : 0.05;
    const targetDotOpacity = isWhite ? 0.45 : 0.35;

    // Smooth interpolation (spring easing) so colors transition seamlessly
    currentR += (targetR - currentR) * 0.1;
    currentG += (targetG - currentG) * 0.1;
    currentB += (targetB - currentB) * 0.1;

    lineOpacityFactor += (targetLineOpacity - lineOpacityFactor) * 0.1;
    dotOpacityFactor += (targetDotOpacity - dotOpacityFactor) * 0.1;

    const colorString = `${Math.round(currentR)}, ${Math.round(currentG)}, ${Math.round(currentB)}`;

    const cellW = w / COLS;
    const cellH = h / ROWS;

    for (let row = 0; row <= ROWS; row++) {
      for (let col = 0; col <= COLS; col++) {
        const x = col * cellW;
        const y = row * cellH;

        // Wave ripple calculation based on distance from center + time
        const distX = (col / COLS) - 0.5;
        const distY = (row / ROWS) - 0.5;
        const dist = Math.sqrt(distX * distX + distY * distY);
        const wave = Math.sin(dist * 8 - time * 1.5) * 0.5 + 0.5;

        // Lines using interpolated color and opacity
        ctx.strokeStyle = `rgba(${colorString}, ${wave * lineOpacityFactor})`;
        ctx.lineWidth = 0.5;

        if (col < COLS) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x + cellW, y);
          ctx.stroke();
        }

        if (row < ROWS) {
          ctx.beginPath();
          ctx.moveTo(x, y);
          ctx.lineTo(x, y + cellH);
          ctx.stroke();
        }

        // Dot using interpolated color and opacity
        const dotOpacity = wave * dotOpacityFactor;
        ctx.fillStyle = `rgba(${colorString}, ${dotOpacity})`;
        ctx.beginPath();
        ctx.arc(x, y, 1.0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    time += 0.016;
    requestAnimationFrame(draw);
  }

  draw();
}

// Re-initialize the background canvas loop
initYOSCanvas();




////////////////////////////////////////////////////////////////


