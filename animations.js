/* BLOT SOCIAL — motion layer
   Standalone, additive script. Does not modify any existing script, data,
   or markup produced by articles.js / main.js / category.js / article.js /
   ui-helpers.js / breaking.js — it only observes/decorates the DOM they
   build, after they've built it. Never touches .masthead-logo or
   .masthead-tagline, and never sets any font-family. */
(function () {
  var reduceMotion = window.matchMedia &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---- Scroll progress bar ------------------------------------------------ */
  function initProgressBar() {
    var bar = document.getElementById('bs-scroll-progress');
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'bs-scroll-progress';
      document.body.appendChild(bar);
    }
    function update() {
      var doc = document.documentElement;
      var scrollTop = window.pageYOffset || doc.scrollTop;
      var height = doc.scrollHeight - doc.clientHeight;
      var pct = height > 0 ? (scrollTop / height) * 100 : 0;
      bar.style.width = pct + '%';
    }
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
  }

  /* ---- Preloader: hide once this script runs ------------------------------ */
  function hidePreloader() {
    var el = document.getElementById('bs-preloader');
    if (!el) return;
    setTimeout(function () {
      el.classList.add('bs-preloader-hide');
      setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 450);
    }, 150);
  }

  /* ---- Repeating typewriter: dek/subheadings (tail only) + article body
     paragraphs (full). Types in the first time each element scrolls into
     view while the user is scrolling DOWN. If it instead first enters view
     while scrolling UP (or with reduced motion), the text is just shown
     immediately, no animation. Once shown, text is never cleared again —
     this fixed the flicker/glitch from the old clear-on-scroll-up
     behavior. ------------------------------------------------------------- */
  var twObserver = null;
  var lastScrollY = window.pageYOffset || document.documentElement.scrollTop || 0;
  var scrollDir = 'down';

  function trackScrollDirection() {
    window.addEventListener('scroll', function () {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      if (Math.abs(y - lastScrollY) > 2) {
        scrollDir = y > lastScrollY ? 'down' : 'up';
        lastScrollY = y;
      }
    }, { passive: true });
  }

  /* ---- Bottom nav: shows on page load and on any scroll activity, then
     auto-hides again after 5 seconds of no further scrolling. Same
     show/hide each time — load just starts the first 5-second window. --- */
  function initNavAutoHide() {
    var nav = document.querySelector('.main-nav');
    if (!nav) return;
    var hideTimer = null;

    function showNavThenHideIn5s() {
      nav.classList.remove('bs-nav-hidden');
      clearTimeout(hideTimer);
      hideTimer = setTimeout(function () {
        nav.classList.add('bs-nav-hidden');
      }, 5000);
    }

    showNavThenHideIn5s(); // on load
    window.addEventListener('scroll', showNavThenHideIn5s, { passive: true });
  }


  function typeIn(el) {
    var full = el.dataset.twOriginal;
    if (!full || !full.trim()) return;

    var isDek = el.classList.contains('dek');
    var headText = '';
    var animText = full;
    if (isDek) {
      var tailLen = Math.min(30, Math.max(8, Math.floor(full.length * 0.3)));
      headText = full.slice(0, full.length - tailLen);
      animText = full.slice(full.length - tailLen);
    }

    el.textContent = '';
    if (headText) el.appendChild(document.createTextNode(headText));
    var node = document.createTextNode('');
    var cursor = document.createElement('span');
    cursor.className = 'type-cursor';
    cursor.textContent = '\u258C';
    el.appendChild(node);
    el.appendChild(cursor);

    var i = 0;
    var speed = Math.max(4, Math.min(20, 1400 / Math.max(animText.length, 1)));
    (function step() {
      if (i <= animText.length) {
        node.nodeValue = animText.slice(0, i);
        i++;
        setTimeout(step, speed);
      } else {
        setTimeout(function () {
          if (cursor.parentNode) cursor.parentNode.removeChild(cursor);
        }, 900);
      }
    })();
  }

  function ensureTypewriterObserver() {
    if (!('IntersectionObserver' in window)) return null;
    if (!twObserver) {
      twObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          var el = entry.target;
          if (!entry.isIntersecting || el.dataset.twDone === '1') return;
          el.dataset.twDone = '1';
          twObserver.unobserve(el);
          if (!reduceMotion && scrollDir === 'down') {
            typeIn(el);
          } else {
            el.textContent = el.dataset.twOriginal; // shown plainly, no animation
          }
        });
      }, { threshold: 0.2, rootMargin: '0px 0px -10% 0px' });
    }
    return twObserver;
  }

  function scanTypewriterTargets() {
    var targets = document.querySelectorAll('.dek, #article-root p:not([class])');
    var obs = ensureTypewriterObserver();
    targets.forEach(function (el) {
      if (el.dataset.twObserved === '1') return;
      el.dataset.twObserved = '1';
      el.dataset.twOriginal = el.textContent;
      if (obs) {
        el.textContent = ''; // stays blank until it's typed (or shown) in
        obs.observe(el);
      }
      // reduceMotion-without-IO fallback: leave text exactly as rendered
    });
  }

  /* ---- Scroll-reveal fade for card/hero/section containers --------------- */
  var revealObserver = null;

  function ensureRevealObserver() {
    if (reduceMotion || !('IntersectionObserver' in window)) return null;
    if (!revealObserver) {
      revealObserver = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObserver.unobserve(entry.target);
          }
        });
      }, { threshold: 0.15, rootMargin: '0px 0px -40px 0px' });
    }
    return revealObserver;
  }

  function scanRevealTargets() {
    var nodes = document.querySelectorAll('.section-block, .hero, .card, .brief-list li');
    var obs = ensureRevealObserver();
    nodes.forEach(function (el) {
      el.classList.add('reveal-up');
      if (el.dataset.revealObserved === '1') return;
      el.dataset.revealObserved = '1';
      if (obs) {
        obs.observe(el);
      } else {
        el.classList.add('is-visible');
      }
    });
  }

  /* ---- Drop cap on the first letter of the first article body paragraph -- */
  function applyDropCap() {
    var root = document.getElementById('article-root');
    if (!root || root.dataset.dropcapInit === '1') return;
    var paras = root.querySelectorAll('p:not([class])');
    if (paras.length === 0) return;
    root.dataset.dropcapInit = '1';
    paras[0].classList.add('bs-dropcap');
  }

  /* ---- Ad slot permanently inserted after the 9th card in "Across the
     Desk" — same spot on every page (page 1, "Older Posts", etc.), on both
     mobile and desktop, like every other ad on the site. Position-based
     rather than tied to a specific article, since main.js clears and
     re-renders #across-desk on every pagination click, and whatever
     article the pool puts in that page's 9th slot will differ page to
     page. On desktop, CSS explicitly places it in the space freed up by
     resizing the card above it (see .bs-ad-slot-mid in animations.css);
     on mobile it just flows normally in the single-column list. Uses the
     site's own renderAdSlot()/ADS — same ad-card markup as every other ad
     placement on the site, nothing new to it. --------------------------- */
  function injectAcrossDeskAd() {
    var container = document.getElementById('across-desk');
    if (!container || container.querySelector('.bs-ad-slot-mid')) return;
    if (typeof ADS === 'undefined' || typeof renderAdSlot !== 'function') return;

    var cards = container.querySelectorAll('.card');
    if (cards.length < 9) return; // this page doesn't have a 9th card to anchor to
    var targetCard = cards[8];

    var wrap = document.createElement('div');
    wrap.className = 'bs-ad-slot-mid';
    wrap.id = 'bs-ad-across-desk-mid';
    targetCard.insertAdjacentElement('afterend', wrap);

    renderAdSlot('bs-ad-across-desk-mid', ADS.acrossDeskMid);
  }

  /* ---- Bottom nav: inject an icon above each existing nav label ---------- */
  function applyNavIcons() {
    var iconClasses = {
      home: 'bs-nav-icon-home',
      news: 'bs-nav-icon-news',
      music: 'bs-nav-icon-music',
      sports: 'bs-nav-icon-sports',
      business: 'bs-nav-icon-business',
      technology: 'bs-nav-icon-technology'
    };

    var links = document.querySelectorAll('.main-nav a');
    links.forEach(function (a) {
      if (a.dataset.navIconInit === '1') return;
      a.dataset.navIconInit = '1';

      var label = a.textContent.trim();
      var key = label.toLowerCase();
      var cls = iconClasses[key] || '';

      var iconWrap = document.createElement('span');
      iconWrap.className = 'bs-nav-icon' + (cls ? ' ' + cls : '');

      var textSpan = document.createElement('span');
      textSpan.className = 'bs-nav-label';
      textSpan.textContent = label;

      a.textContent = '';
      a.appendChild(iconWrap);
      a.appendChild(textSpan);
    });
  }

  /* ---- Search button on the Breaking marquee: opens a panel that overlays
     the marquee (to its left) and searches post titles live. ------------- */
  /* ---- Persistent search bar, replacing the breaking marquee. Inserted
     immediately before .breaking-bar in the DOM (which is now hidden via
     CSS) so it takes that same visual slot on the page. Always visible —
     no expand/collapse — searches post titles live as you type. -------- */
  function initPersistentSearchBar() {
    var bars = document.querySelectorAll('.breaking-bar');
    bars.forEach(function (bar) {
      if (bar.dataset.searchBarInit === '1') return;
      bar.dataset.searchBarInit = '1';

      var wrap = document.createElement('div');
      wrap.className = 'bs-search-bar';

      var input = document.createElement('input');
      input.type = 'text';
      input.className = 'bs-search-bar-input';
      input.placeholder = 'Search...';

      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bs-search-bar-btn';
      btn.setAttribute('aria-label', 'Search');

      wrap.appendChild(input);
      wrap.appendChild(btn);
      bar.insertAdjacentElement('beforebegin', wrap);

      // The masthead's double-line rule used to sit above this (as the
      // masthead's own border-bottom); animations.css removes it from
      // there, and it's re-added here instead, right after the search
      // bar — swapping their order.
      var ruleLine = document.createElement('div');
      ruleLine.className = 'bs-masthead-rule';
      wrap.insertAdjacentElement('afterend', ruleLine);

      // Results are appended to <body>, position:fixed, positioned from
      // the search bar's live bounding box — avoids any ancestor's
      // overflow:hidden clipping it.
      var results = document.createElement('div');
      results.className = 'bs-search-results';
      document.body.appendChild(results);

      function positionResults() {
        var rect = wrap.getBoundingClientRect();
        results.style.top = rect.bottom + 6 + 'px';
        results.style.left = rect.left + 'px';
        results.style.width = rect.width + 'px';
      }

      function runSearch() {
        var q = input.value.trim().toLowerCase();
        results.innerHTML = '';
        if (!q || typeof ARTICLES === 'undefined') {
          results.classList.remove('open');
          return;
        }
        var matches = ARTICLES.filter(function (a) {
          return a.headline && a.headline.toLowerCase().indexOf(q) !== -1;
        }).slice(0, 6);
        matches.forEach(function (a) {
          var item = document.createElement('a');
          item.className = 'bs-search-result';
          item.href = 'article.html?slug=' + encodeURIComponent(a.slug);
          item.textContent = a.headline;
          results.appendChild(item);
        });
        if (matches.length === 0) {
          var none = document.createElement('div');
          none.className = 'bs-search-empty';
          none.textContent = 'No stories found';
          results.appendChild(none);
        }
        positionResults();
        results.classList.add('open');
      }

      input.addEventListener('input', runSearch);
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        runSearch();
        input.focus();
      });
      results.addEventListener('click', function (e) { e.stopPropagation(); });
      window.addEventListener('resize', function () {
        if (results.classList.contains('open')) positionResults();
      });
      document.addEventListener('click', function () {
        results.classList.remove('open');
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') results.classList.remove('open');
      });
    });
  }

  /* ---- Theme switch timing: when the toggle is tapped, the page's own
     light/dark colors fade into each other over THEME_SWITCH_MS instead
     of snapping instantly. Only the timing is touched — the colors are
     exactly the site's normal light and dark ones. Change the number
     below to make the fade faster or slower. Skipped (instant) for people
     whose device is set to reduce motion. --------------------------------- */
  var THEME_SWITCH_MS = 500;
  var themeSwitchTimer = null;

  function smoothThemeSwitch(applyTheme) {
    var root = document.documentElement;
    var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!reduce) {
      // The class must be on in the same moment the theme flips, so the
      // browser fades the change instead of applying it instantly.
      root.style.setProperty('--bs-theme-ms', THEME_SWITCH_MS + 'ms');
      root.classList.add('bs-theme-switching');
    }
    applyTheme();
    clearTimeout(themeSwitchTimer);
    themeSwitchTimer = setTimeout(function () {
      root.classList.remove('bs-theme-switching');
    }, THEME_SWITCH_MS + 100);
  }

  /* ---- Dark mode toggle: floating, fixed in place regardless of scroll,
     both mobile and desktop. Auto-follows the phone/OS color-scheme
     setting until the person manually toggles it, at which point that
     choice is remembered (localStorage) and takes over from system
     preference. The <html data-theme> attribute is actually set as early
     as possible by a small inline script at the top of <head> (to avoid a
     flash of the wrong theme on load) — this just keeps the toggle in
     sync and wires up the click + live system-preference-change
     behavior. Icon (moon/sun) is swapped entirely via CSS based on the
     data-theme attribute — see .bs-theme-toggle in animations.css. ----- */
  function initThemeToggle() {
    var STORAGE_KEY = 'bs-theme';
    var POS_KEY = 'bs-theme-toggle-pos';
    var root = document.documentElement;
    var mql = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)');

    function getStored() {
      try { return localStorage.getItem(STORAGE_KEY); } catch (e) { return null; }
    }
    function setStored(value) {
      try { localStorage.setItem(STORAGE_KEY, value); } catch (e) {}
    }
    function systemPrefersDark() {
      return !!(mql && mql.matches);
    }
    function isDarkNow() {
      var stored = getStored();
      if (stored === 'dark') return true;
      if (stored === 'light') return false;
      return systemPrefersDark();
    }

    function paint(isDark) {
      root.setAttribute('data-theme', isDark ? 'dark' : 'light');
      var btn = document.querySelector('.bs-theme-toggle');
      if (btn) btn.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
    }

    // Keep in sync with the phone/OS setting in real time, but only while
    // there's no manual override saved.
    if (mql && mql.addEventListener) {
      mql.addEventListener('change', function () {
        if (getStored() === null) paint(systemPrefersDark());
      });
    }

    /* ---- Draggable: starts at its normal fixed position (right/bottom,
       set in animations.css); once dragged, switches to left/top so it
       can be placed anywhere on screen, and that position is remembered
       (localStorage) for next time. A plain tap/click still toggles the
       theme — only a real drag (past a small threshold) is treated as a
       move, so the two don't conflict. --------------------------------- */
    function makeDraggable(btn) {
      var dragging = false;
      var moved = false;
      var startX = 0, startY = 0, startLeft = 0, startTop = 0;
      var THRESHOLD = 6;

      function clamp(val, min, max) {
        return Math.max(min, Math.min(max, val));
      }
      function applyStoredPosition() {
        var raw;
        try { raw = localStorage.getItem(POS_KEY); } catch (e) { raw = null; }
        if (!raw) return;
        try {
          var pos = JSON.parse(raw);
          if (typeof pos.left === 'number' && typeof pos.top === 'number') {
            var rect = btn.getBoundingClientRect();
            var left = clamp(pos.left, 4, window.innerWidth - rect.width - 4);
            var top = clamp(pos.top, 4, window.innerHeight - rect.height - 4);
            btn.style.left = left + 'px';
            btn.style.top = top + 'px';
            btn.style.right = 'auto';
            btn.style.bottom = 'auto';
          }
        } catch (e) {}
      }
      function savePosition(left, top) {
        try { localStorage.setItem(POS_KEY, JSON.stringify({ left: left, top: top })); } catch (e) {}
      }

      btn.addEventListener('pointerdown', function (e) {
        dragging = true;
        moved = false;
        var rect = btn.getBoundingClientRect();
        startLeft = rect.left;
        startTop = rect.top;
        startX = e.clientX;
        startY = e.clientY;
        if (btn.setPointerCapture) {
          try { btn.setPointerCapture(e.pointerId); } catch (err) {}
        }
      });
      btn.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var dx = e.clientX - startX;
        var dy = e.clientY - startY;
        if (!moved && (Math.abs(dx) > THRESHOLD || Math.abs(dy) > THRESHOLD)) {
          moved = true;
          btn.classList.add('bs-dragging');
          btn.style.right = 'auto';
          btn.style.bottom = 'auto';
        }
        if (!moved) return;
        var rect = btn.getBoundingClientRect();
        var left = clamp(startLeft + dx, 4, window.innerWidth - rect.width - 4);
        var top = clamp(startTop + dy, 4, window.innerHeight - rect.height - 4);
        btn.style.left = left + 'px';
        btn.style.top = top + 'px';
      });
      function endDrag(e) {
        if (!dragging) return;
        dragging = false;
        btn.classList.remove('bs-dragging');
        if (moved) {
          var rect = btn.getBoundingClientRect();
          savePosition(rect.left, rect.top);
        }
        if (btn.releasePointerCapture && e.pointerId != null) {
          try { btn.releasePointerCapture(e.pointerId); } catch (err) {}
        }
      }
      btn.addEventListener('pointerup', endDrag);
      btn.addEventListener('pointercancel', endDrag);
      window.addEventListener('resize', function () {
        var raw;
        try { raw = localStorage.getItem(POS_KEY); } catch (e) { raw = null; }
        if (raw) applyStoredPosition();
      });

      applyStoredPosition();

      return { wasDragged: function () { return moved; } };
    }

    if (!document.querySelector('.bs-theme-toggle')) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'bs-theme-toggle';
      document.body.appendChild(btn);

      var drag = makeDraggable(btn);
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (drag.wasDragged()) return; // just repositioned, not a theme toggle
        var next = !isDarkNow();
        smoothThemeSwitch(function () {
          setStored(next ? 'dark' : 'light');
          paint(next);
        });
      });
    }

    paint(isDarkNow());
  }

  /* ---- Comment section: inserted right after the share row. Fully
     working — posting, liking, and replying all persist via
     localStorage, scoped per article (by slug), so comments are still
     there on a repeat visit. No backend involved, since this is a static
     site; everything lives in the visitor's own browser storage. ------- */
  function injectCommentSection() {
    var root = document.getElementById('article-root');
    var shareRow = root ? root.querySelector('.bs-share-row') : null;
    if (!root || !shareRow || root.dataset.commentsInit === '1') return;
    root.dataset.commentsInit = '1';

    var params = new URLSearchParams(window.location.search);
    var slug = params.get('slug') || 'unknown';
    var STORAGE_KEY = 'bs-comments-' + slug;
    var LIKES_KEY = 'bs-liked-comments';

    function loadComments() {
      try {
        return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
      } catch (e) { return []; }
    }
    function saveComments(list) {
      try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
    }
    function loadLiked() {
      try {
        return JSON.parse(localStorage.getItem(LIKES_KEY)) || [];
      } catch (e) { return []; }
    }
    function saveLiked(list) {
      try { localStorage.setItem(LIKES_KEY, JSON.stringify(list)); } catch (e) {}
    }
    function formatDate(iso) {
      var d = new Date(iso);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    }
    function makeId() {
      return 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    }
    function initials(name) {
      return (name.trim().charAt(0) || '?').toUpperCase();
    }

    var CLOCK_SVG = '<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>';
    var THUMB_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 10v11M2 12v7a2 2 0 0 0 2 2h12.6a2 2 0 0 0 2-1.7l1.4-8A2 2 0 0 0 18 9h-5.5l1-5.5a1.5 1.5 0 0 0-2.6-1.3L7 10"/></svg>';
    var REPLY_SVG = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 17l-5-5 5-5"/><path d="M4 12h11a5 5 0 0 1 5 5v2"/></svg>';

    // ---- Build the static shell (heading + form + list container) ------
    var section = document.createElement('div');
    section.className = 'bs-comments';

    var heading = document.createElement('h2');
    heading.className = 'bs-comments-heading';
    heading.textContent = 'Drop Your Comment';
    section.appendChild(heading);

    var form = document.createElement('form');
    form.className = 'bs-comment-form';
    form.innerHTML =
      '<label class="bs-comment-label">Name</label>' +
      '<input type="text" class="bs-comment-input" name="name" maxlength="60" required>' +
      '<label class="bs-comment-label">Comment</label>' +
      '<textarea class="bs-comment-textarea" name="text" rows="3" maxlength="2000" required></textarea>' +
      '<div class="bs-comment-word-count">0 / 30 words</div>' +
      '<button type="submit" class="bs-comment-submit">Post Comment</button>';
    section.appendChild(form);

    var MAX_WORDS = 30;
    function wordsOf(str) {
      var m = str.trim().match(/\S+/g);
      return m ? m : [];
    }
    function enforceWordCap(textarea, counterEl) {
      var words = wordsOf(textarea.value);
      if (words.length > MAX_WORDS) {
        textarea.value = words.slice(0, MAX_WORDS).join(' ');
        words = wordsOf(textarea.value);
      }
      if (counterEl) counterEl.textContent = words.length + ' / ' + MAX_WORDS + ' words';
    }
    var mainCounter = form.querySelector('.bs-comment-word-count');
    var mainTextarea = form.querySelector('.bs-comment-textarea');
    mainTextarea.addEventListener('input', function () {
      enforceWordCap(mainTextarea, mainCounter);
    });

    var list = document.createElement('div');
    list.className = 'bs-comment-list';
    section.appendChild(list);

    shareRow.insertAdjacentElement('afterend', section);

    // ---- Rendering --------------------------------------------------------
    function renderComment(c, likedSet) {
      var el = document.createElement('div');
      el.className = 'bs-comment';
      el.dataset.id = c.id;

      var liked = likedSet.indexOf(c.id) !== -1;
      el.innerHTML =
        '<div class="bs-comment-top">' +
          '<div class="bs-comment-avatar">' + initials(c.name) + '</div>' +
          '<span class="bs-comment-name">' + '</span>' +
          '<span class="bs-comment-date">' + CLOCK_SVG + ' </span>' +
          '<span class="bs-comment-likes-count">' + c.likes + ' ' + THUMB_SVG + '</span>' +
        '</div>' +
        '<p class="bs-comment-text"></p>' +
        '<div class="bs-comment-actions">' +
          '<button type="button" class="bs-comment-like' + (liked ? ' is-liked' : '') + '">' + THUMB_SVG + ' Like</button>' +
          '<button type="button" class="bs-comment-reply-btn">' + REPLY_SVG + ' Reply</button>' +
        '</div>' +
        '<div class="bs-comment-reply-form" hidden></div>' +
        '<div class="bs-comment-replies"></div>';

      el.querySelector('.bs-comment-name').textContent = c.name;
      el.querySelector('.bs-comment-date').appendChild(document.createTextNode(' ' + formatDate(c.date)));
      el.querySelector('.bs-comment-text').textContent = c.text;

      return el;
    }

    function render() {
      var comments = loadComments();
      var likedSet = loadLiked();
      list.innerHTML = '';

      var top = comments.filter(function (c) { return !c.parentId; });
      if (top.length === 0) {
        var empty = document.createElement('p');
        empty.className = 'bs-comment-empty';
        empty.textContent = 'Be the first to comment.';
        list.appendChild(empty);
        return;
      }

      top.forEach(function (c) {
        var el = renderComment(c, likedSet);
        var repliesWrap = el.querySelector('.bs-comment-replies');
        comments
          .filter(function (r) { return r.parentId === c.id; })
          .forEach(function (r) {
            repliesWrap.appendChild(renderComment(r, likedSet));
          });
        list.appendChild(el);
      });
    }

    // ---- Posting a top-level comment --------------------------------------
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var name = form.elements.name.value.trim();
      var text = wordsOf(form.elements.text.value).slice(0, MAX_WORDS).join(' ');
      if (!name || !text) return;

      var comments = loadComments();
      comments.push({
        id: makeId(),
        name: name,
        text: text,
        date: new Date().toISOString(),
        likes: 0,
        parentId: null
      });
      saveComments(comments);
      form.reset();
      if (mainCounter) mainCounter.textContent = '0 / ' + MAX_WORDS + ' words';
      render();
    });

    // ---- Like + reply, via event delegation on the list -------------------
    list.addEventListener('click', function (e) {
      var likeBtn = e.target.closest('.bs-comment-like');
      var replyBtn = e.target.closest('.bs-comment-reply-btn');
      var replySubmit = e.target.closest('.bs-comment-reply-submit');

      if (likeBtn) {
        var commentEl = likeBtn.closest('.bs-comment');
        var id = commentEl.dataset.id;
        var comments = loadComments();
        var liked = loadLiked();
        var idx = liked.indexOf(id);
        var target = comments.filter(function (c) { return c.id === id; })[0];
        if (!target) return;
        if (idx === -1) {
          liked.push(id);
          target.likes += 1;
        } else {
          liked.splice(idx, 1);
          target.likes = Math.max(0, target.likes - 1);
        }
        saveLiked(liked);
        saveComments(comments);
        render();
        return;
      }

      if (replyBtn) {
        var parentEl = replyBtn.closest('.bs-comment');
        var replyForm = parentEl.querySelector(':scope > .bs-comment-reply-form');
        if (!replyForm) return;
        var isHidden = replyForm.hasAttribute('hidden');
        // collapse any other open reply forms first
        list.querySelectorAll('.bs-comment-reply-form').forEach(function (f) {
          f.setAttribute('hidden', '');
          f.innerHTML = '';
        });
        if (isHidden) {
          replyForm.removeAttribute('hidden');
          replyForm.innerHTML =
            '<input type="text" class="bs-comment-input bs-reply-name" placeholder="Name" maxlength="60">' +
            '<textarea class="bs-comment-textarea bs-reply-text" rows="2" placeholder="Write a reply..." maxlength="2000"></textarea>' +
            '<div class="bs-comment-word-count">0 / ' + MAX_WORDS + ' words</div>' +
            '<button type="button" class="bs-comment-submit bs-comment-reply-submit">Post Reply</button>';
          var replyTextarea = replyForm.querySelector('.bs-reply-text');
          var replyCounter = replyForm.querySelector('.bs-comment-word-count');
          replyTextarea.addEventListener('input', function () {
            enforceWordCap(replyTextarea, replyCounter);
          });
        }
        return;
      }

      if (replySubmit) {
        var parentComment = replySubmit.closest('.bs-comment');
        var parentId = parentComment.dataset.id;
        var wrap = replySubmit.closest('.bs-comment-reply-form');
        var rName = wrap.querySelector('.bs-reply-name').value.trim();
        var rText = wordsOf(wrap.querySelector('.bs-reply-text').value).slice(0, MAX_WORDS).join(' ');
        if (!rName || !rText) return;

        var allComments = loadComments();
        allComments.push({
          id: makeId(),
          name: rName,
          text: rText,
          date: new Date().toISOString(),
          likes: 0,
          parentId: parentId
        });
        saveComments(allComments);
        render();
      }
    });

    render();
  }

  /* ---- More Stories: shown on the article page, after the share row,
     picked from articles sharing at least one tag with the current one
     (padded with other recent articles if fewer than 5 tag matches). ----- */
  function injectMoreStories() {
    var root = document.getElementById('article-root');
    if (!root || root.dataset.moreInit === '1') return;
    var h1 = root.querySelector('h1');
    if (!h1) return;
    if (typeof ARTICLES === 'undefined' || typeof getArticleBySlug !== 'function') return;

    var params = new URLSearchParams(window.location.search);
    var slug = params.get('slug');
    var current = slug ? getArticleBySlug(slug) : null;
    if (!current) return;
    root.dataset.moreInit = '1';

    var currentTags = current.tags || [];
    var tagMatches = ARTICLES.filter(function (a) {
      return a.slug !== current.slug && a.tags &&
        a.tags.some(function (t) { return currentTags.indexOf(t) !== -1; });
    });

    var picks = tagMatches.slice(0, 5);
    if (picks.length < 5) {
      var used = picks.map(function (a) { return a.slug; });
      var fillers = ARTICLES.filter(function (a) {
        return a.slug !== current.slug && used.indexOf(a.slug) === -1;
      });
      picks = picks.concat(fillers.slice(0, 5 - picks.length));
    }
    if (picks.length === 0) return;

    var section = document.createElement('div');
    section.className = 'bs-more-stories';
    var heading = document.createElement('h2');
    heading.textContent = 'More Stories';
    section.appendChild(heading);

    var list = document.createElement('ul');
    list.className = 'bs-more-list';

    picks.forEach(function (a) {
      var item = document.createElement('a');
      item.className = 'bs-more-item';
      item.href = 'article.html?slug=' + encodeURIComponent(a.slug);

      var img = document.createElement('img');
      img.className = 'bs-more-thumb';
      img.src = a.image || '';
      img.alt = a.headline || '';
      item.appendChild(img);

      var info = document.createElement('div');
      info.className = 'bs-more-info';
      var headlineEl = document.createElement('span');
      headlineEl.className = 'bs-more-headline';
      headlineEl.textContent = a.headline;
      var bylineEl = document.createElement('span');
      bylineEl.className = 'bs-more-byline';
      bylineEl.textContent = a.date || '';
      info.appendChild(headlineEl);
      info.appendChild(bylineEl);
      item.appendChild(info);

      list.appendChild(item);
    });

    section.appendChild(list);
    root.appendChild(section);
  }

  /* ---- Shine overlay: injects the .shine div into every post, hover plays
     it via CSS; a click also replays it (retriggerable, not one-shot). --- */
  function injectShineOverlays() {
    var targets = document.querySelectorAll('.card, .hero');
    targets.forEach(function (el) {
      if (el.dataset.shineInit === '1') return;
      el.dataset.shineInit = '1';
      el.classList.add('shine-overlay');
      var shine = document.createElement('div');
      shine.className = 'shine';
      el.appendChild(shine);
    });
  }

  function triggerShine(container) {
    if (!container || reduceMotion) return;
    container.classList.remove('shine-active');
    void container.offsetWidth; // force reflow so the animation can restart
    container.classList.add('shine-active');
    setTimeout(function () {
      container.classList.remove('shine-active');
    }, 800);
  }

  /* ---- Share row: injected on the article page, right after the tags
     block that article.js renders (or at the end of the article body if a
     given article has no tags). Never edits article.js/articles.js. ----- */
  function injectShareButtons() {
    var root = document.getElementById('article-root');
    if (!root || root.dataset.shareInit === '1') return;
    var h1 = root.querySelector('h1');
    if (!h1) return; // not-found / error state — nothing to share
    root.dataset.shareInit = '1';

    var url = encodeURIComponent(window.location.href);
    var title = encodeURIComponent(document.title);

    var icons = {
      Facebook: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M22 12a10 10 0 1 0-11.6 9.9v-7H7.9V12h2.5V9.8c0-2.5 1.5-3.9 3.8-3.9 1.1 0 2.2.2 2.2.2v2.5h-1.3c-1.2 0-1.6.8-1.6 1.6V12h2.8l-.4 2.9h-2.4v7A10 10 0 0 0 22 12z"/></svg>',
      WhatsApp: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.8 14.2c-.2.7-1.4 1.3-2 1.4-.5.1-1.1.1-1.8-.1-.4-.1-1-.3-1.7-.6-3-1.3-4.9-4.3-5.1-4.5-.1-.2-1.2-1.6-1.2-3.1s.8-2.2 1-2.5c.3-.3.6-.4.8-.4h.6c.2 0 .5 0 .7.6.3.7.9 2.2 1 2.4.1.2.2.4 0 .6-.1.2-.2.4-.4.6-.2.2-.4.5-.6.6-.2.2-.4.4-.2.7.2.3.9 1.5 2 2.4 1.4 1.2 2.5 1.6 2.8 1.8.3.2.5.1.7-.1.2-.2.8-.9 1-1.2.2-.3.4-.3.7-.2.3.1 1.8.9 2.1 1 .3.2.5.2.6.3.1.2.1.9-.1 1.6z"/></svg>',
      Telegram: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M21.9 4.3 18.6 20c-.2 1-.9 1.2-1.7.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.3-4.9 8.9-8c.4-.3-.1-.5-.6-.2l-11 6.9-4.7-1.5c-1-.3-1-1 .2-1.5L20.6 3c.8-.3 1.6.2 1.3 1.3z"/></svg>',
      Twitter: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M18.9 2H22l-7.2 8.2L23.3 22H16l-5.2-6.8L4.8 22H1.6l7.7-8.8L1 2h7.4l4.7 6.3L18.9 2Zm-1.2 18h1.7L7.4 3.9H5.6L17.7 20Z"/></svg>',
      Instagram: '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M12 2c2.7 0 3.1 0 4.1.1 1.1 0 1.8.2 2.5.5.7.3 1.3.6 1.9 1.2.6.6 1 1.2 1.2 1.9.3.7.5 1.4.5 2.5.1 1 .1 1.4.1 4.1s0 3.1-.1 4.1c0 1.1-.2 1.8-.5 2.5-.3.7-.6 1.3-1.2 1.9-.6.6-1.2 1-1.9 1.2-.7.3-1.4.5-2.5.5-1 .1-1.4.1-4.1.1s-3.1 0-4.1-.1c-1.1 0-1.8-.2-2.5-.5-.7-.3-1.3-.6-1.9-1.2-.6-.6-1-1.2-1.2-1.9-.3-.7-.5-1.4-.5-2.5C2 15.1 2 14.7 2 12s0-3.1.1-4.1c0-1.1.2-1.8.5-2.5.3-.7.6-1.3 1.2-1.9.6-.6 1.2-1 1.9-1.2.7-.3 1.4-.5 2.5-.5C8.9 2 9.3 2 12 2zm0 1.8c-2.6 0-3 0-4 .1-.9 0-1.4.2-1.7.3-.4.2-.7.3-1 .6-.3.3-.5.6-.6 1-.1.3-.3.8-.3 1.7-.1 1-.1 1.4-.1 4s0 3 .1 4c0 .9.2 1.4.3 1.7.2.4.3.7.6 1 .3.3.6.5 1 .6.3.1.8.3 1.7.3 1 .1 1.4.1 4 .1s3 0 4-.1c.9 0 1.4-.2 1.7-.3.4-.2.7-.3 1-.6.3-.3.5-.6.6-1 .1-.3.3-.8.3-1.7.1-1 .1-1.4.1-4s0-3-.1-4c0-.9-.2-1.4-.3-1.7-.2-.4-.3-.7-.6-1-.3-.3-.6-.5-1-.6-.3-.1-.8-.3-1.7-.3-1-.1-1.4-.1-4-.1zm0 3a5.2 5.2 0 1 1 0 10.4A5.2 5.2 0 0 1 12 6.8zm0 1.8a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8zm5.4-2a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4z"/></svg>'
    };

    var platforms = [
      { name: 'Facebook', color: '#1877F2', href: 'https://www.facebook.com/sharer/sharer.php?u=' + url },
      { name: 'WhatsApp', color: '#25D366', href: 'https://wa.me/?text=' + title + '%20' + url },
      { name: 'Telegram', color: '#26A5E4', href: 'https://t.me/share/url?url=' + url + '&text=' + title },
      { name: 'Instagram', color: '#E1306C', href: '#' },
      { name: 'Twitter', color: '#000000', href: 'https://twitter.com/intent/tweet?url=' + url + '&text=' + title }
    ];

    var wrap = document.createElement('div');
    wrap.className = 'bs-share-row';
    var label = document.createElement('span');
    label.className = 'bs-share-label';
    label.textContent = 'Share this story';
    wrap.appendChild(label);

    platforms.forEach(function (p) {
      var a = document.createElement('a');
      a.className = 'bs-share-btn';
      a.style.setProperty('--share-color', p.color);
      a.title = 'Share on ' + p.name;
      a.innerHTML = icons[p.name];

      if (p.name === 'Instagram') {
        // Instagram has no public web share-intent URL for an arbitrary
        // link, so the practical equivalent is: copy the link for pasting
        // into an Instagram post/story/DM.
        a.href = '#';
        a.addEventListener('click', function (ev) {
          ev.preventDefault();
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(window.location.href).then(function () {
              a.classList.add('bs-share-copied');
              setTimeout(function () { a.classList.remove('bs-share-copied'); }, 1500);
            }).catch(function () {});
          }
        });
      } else {
        a.href = p.href;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
      }
      wrap.appendChild(a);
    });

    root.appendChild(wrap);
  }

  /* ---- Shine-text on every headline (home, category, and article page) --- */
  function applyHeadlineShine() {
    var els = document.querySelectorAll('.card h3 a, .hero h2 a, #article-root h1');
    els.forEach(function (el) { el.classList.add('shine-text'); });
  }

  /* ---- On-click: replay shine, slide the clicked post right, then
     navigate. Never intercepts modifier/middle clicks. ---------------------- */
  function initPostClickSlide() {
    document.addEventListener('click', function (e) {
      var link = e.target.closest ? e.target.closest('a[href*="article.html?slug="]') : null;
      if (!link) return;
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (link.target === '_blank') return;

      var container = link.closest('.card, .hero, li');
      if (container) triggerShine(container);

      if (reduceMotion || !container) return;

      e.preventDefault();
      var href = link.href;
      container.classList.add('slide-right-out');
      setTimeout(function () {
        window.location.href = href;
      }, 320);
    });
  }

  /* ---- Re-scan after pagination (Older/Newer Posts) reloads new cards ---- */
  function initPaginationHook() {
    document.addEventListener('click', function (e) {
      if (e.target && e.target.classList && e.target.classList.contains('load-more-btn')) {
        setTimeout(function () {
          injectAcrossDeskAd();
          scanRevealTargets();
          scanTypewriterTargets();
          injectShineOverlays();
          applyHeadlineShine();
        }, 200);
      }
    });
  }

  /* ---- Article page: golden close (X) button, fixed top-right. Plays a
     short close animation (button spins away, article fades/settles)
     before returning to the previous page — browser history if there is
     any to go back to in this tab, otherwise the same destination the
     page's own "Back to ..." link already points to. ------------------ */
  function injectArticleCloseButton() {
    var root = document.getElementById('article-root');
    if (!root || root.dataset.closeInit === '1') return;
    var h1 = root.querySelector('h1');
    if (!h1) return; // not-found / error state — nothing to close into
    var backLink = root.querySelector('.back-link');
    if (!backLink) return;
    root.dataset.closeInit = '1';

    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bs-article-close';
    btn.setAttribute('aria-label', 'Close article');
    btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';

    // Wrap the existing back-link and the new button together in a flex
    // row, so the button sits truly on the same line as "Back to
    // [Category]" — not just overlaid at a guessed position.
    var row = document.createElement('div');
    row.className = 'bs-close-row';
    backLink.parentNode.insertBefore(row, backLink);
    row.appendChild(backLink);
    row.appendChild(btn);

    btn.addEventListener('click', function () {
      if (btn.classList.contains('is-closing')) return;
      btn.classList.add('is-closing');
      root.classList.add('bs-article-closing');

      var fallbackHref = backLink.getAttribute('href') || 'index.html';

      setTimeout(function () {
        if (window.history.length > 1) {
          window.history.back();
        } else {
          window.location.href = fallbackHref;
        }
      }, 320);
    });
  }

  function init() {
    initProgressBar();
    trackScrollDirection();
    initNavAutoHide();
    hidePreloader();
    scanRevealTargets();
    scanTypewriterTargets();
    applyDropCap();
    injectAcrossDeskAd();
    injectShineOverlays();
    applyHeadlineShine();
    injectShareButtons();
    injectArticleCloseButton();
    injectCommentSection();
    injectMoreStories();
    initPersistentSearchBar();
    initThemeToggle();
    applyNavIcons();
    initPostClickSlide();
    initPaginationHook();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      setTimeout(init, 250);
    });
  } else {
    setTimeout(init, 250);
  }
})();


/* ==========================================================================
   PERFORMANCE LAYER — appended only; nothing above was edited or removed.
   Works with the performance block at the end of animations.css.
   ========================================================================== */
(function () {
  'use strict';
  var root = document.documentElement;

  /* 1. "Scrolling" flag. While the page is moving, the CSS drops the card
     blur and pauses the endless shimmers (see animations.css). Cleared
     160ms after the last scroll event. */
  var isScrolling = false;
  var idleTimer = null;
  window.addEventListener('scroll', function () {
    if (!isScrolling) {
      isScrolling = true;
      root.classList.add('bs-is-scrolling');
    }
    clearTimeout(idleTimer);
    idleTimer = setTimeout(function () {
      isScrolling = false;
      root.classList.remove('bs-is-scrolling');
    }, 160);
  }, { passive: true });

  /* 2. Reserve the final height of every typewriter text block.
     The typewriter blanks each card subheading and article paragraph on
     load and types it back in as it scrolls into view, so the page keeps
     growing while you scroll and the card grid reflows each time one
     types in (constant layout work = jank). Here the real height of the
     full text is measured once (using a hidden copy of the element, so the
     text itself is untouched) and held as a minimum height, so the text
     types in place without moving anything below it. */
  function measureFullHeights(els) {
    var clones = [];
    var i;
    for (i = 0; i < els.length; i++) {
      var el = els[i];
      var full = el.getAttribute('data-tw-original');
      var parent = el.parentNode;
      if (!full || !parent) { clones.push(null); continue; }
      var w = window.getComputedStyle(el).width;
      if (!w || w === 'auto' || parseFloat(w) <= 0) { clones.push(null); continue; }
      var clone = el.cloneNode(false);
      clone.textContent = full;
      clone.style.cssText = 'position:absolute;left:0;top:0;visibility:hidden;pointer-events:none;min-height:0;width:' + w + ';';
      parent.appendChild(clone);
      clones.push(clone);
    }
    var heights = [];
    for (i = 0; i < clones.length; i++) {
      heights.push(clones[i] ? clones[i].getBoundingClientRect().height : 0);
    }
    for (i = 0; i < clones.length; i++) {
      if (clones[i] && clones[i].parentNode) clones[i].parentNode.removeChild(clones[i]);
    }
    for (i = 0; i < els.length; i++) {
      if (heights[i] > 1) els[i].style.minHeight = Math.ceil(heights[i]) + 'px';
    }
  }

  function reserveAll() {
    measureFullHeights(document.querySelectorAll('[data-tw-original]'));
  }

  if ('MutationObserver' in window) {
    var pending = [];
    var queued = false;
    new MutationObserver(function (records) {
      records.forEach(function (r) {
        if (pending.indexOf(r.target) === -1) pending.push(r.target);
      });
      if (queued) return;
      queued = true;
      // Microtask: runs right after the scan that tagged the elements and
      // before the browser paints or the typewriter starts typing.
      Promise.resolve().then(function () {
        queued = false;
        var batch = pending;
        pending = [];
        measureFullHeights(batch);
      });
    }).observe(document.documentElement, {
      subtree: true,
      attributes: true,
      attributeFilter: ['data-tw-original']
    });
  }

  // Catch anything tagged before this ran, re-measure once fonts finish
  // loading, and again if the window is resized/rotated.
  window.addEventListener('load', reserveAll);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(reserveAll);
  var resizeTimer = null;
  window.addEventListener('resize', function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(reserveAll, 250);
  }, { passive: true });
})();


/* ==========================================================================
   SKELETON SHIMMER (image part) — appended only; see the matching block at
   the end of animations.css. Marks an image's frame with `bs-skeleton`
   while the image is still loading and clears it the moment it loads (or
   fails), so the grey shimmer never sits behind a finished image.
   ========================================================================== */
(function () {
  'use strict';
  var IMG_SELECTOR = '.card-media img, .hero-media img, .article-image-wrap img';
  var FRAME_SELECTOR = '.card-media, .hero-media, .article-image-wrap';
  var CONTAINER_IDS = ['hero-article', 'also-morning', 'across-desk', 'in-brief', 'category-list', 'article-root'];

  function skeletonize(img) {
    if (img.__bsSk) return;
    var frame = img.parentElement;
    if (!frame || !frame.matches || !frame.matches(FRAME_SELECTOR)) return;
    img.__bsSk = true;
    if (img.complete) return; // already loaded (or already failed): nothing to wait for
    frame.classList.add('bs-skeleton');
    function done() {
      frame.classList.remove('bs-skeleton');
      img.removeEventListener('load', done);
      img.removeEventListener('error', done);
    }
    img.addEventListener('load', done);
    img.addEventListener('error', done);
  }

  function scan(scope) {
    var imgs = (scope || document).querySelectorAll(IMG_SELECTOR);
    for (var i = 0; i < imgs.length; i++) skeletonize(imgs[i]);
  }

  // Cards/hero/article are rendered by your scripts after load and again on
  // "Older Posts" / "Load More", so watch just those containers (direct
  // children only, so the typewriter's text updates never trigger this).
  function watchContainers() {
    if (!('MutationObserver' in window)) return;
    for (var i = 0; i < CONTAINER_IDS.length; i++) {
      var el = document.getElementById(CONTAINER_IDS[i]);
      if (!el) continue;
      (function (container) {
        new MutationObserver(function () { scan(container); }).observe(container, { childList: true });
      })(el);
    }
  }

  scan(document);
  watchContainers();
  document.addEventListener('DOMContentLoaded', function () { scan(document); watchContainers(); });
  window.addEventListener('load', function () { scan(document); });
  setTimeout(function () { scan(document); }, 400);
})();
