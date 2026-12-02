/* ai-video showreel: one video at a time.
   - Without JS every video keeps its native controls (preload none).
   - With JS the paused control bar gives way to a play button; play starts with sound, the other players step back.
   - On a mouse or trackpad, resting on a vertical piece for 250 ms previews it muted, and leaving drops the preview
     and its download; phones and data saver load nothing until a tap. */
(function () {
  'use strict';
  document.documentElement.classList.add('js');
  var pieces = Array.prototype.slice.call(document.querySelectorAll('.piece'));
  var body = document.body;
  var saveData = !!(navigator.connection && navigator.connection.saveData);
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var canPreview = finePointer && !saveData && !reduced;
  var coarse = window.matchMedia('(pointer: coarse)').matches;

  /* on a phone a wide scene goes full screen (landscape where the browser allows) so its subtitles can be read */
  function bigScreen(v) {
    try {
      if (v.requestFullscreen) {
        var r = v.requestFullscreen();
        if (r && r.then) r.then(function () { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(function () {}); }).catch(function () {});
      } else if (v.webkitEnterFullscreen) { v.webkitEnterFullscreen(); }
    } catch (e) {}
  }

  /* a preview that ends without a click is dropped completely: pausing alone keeps the download running,
     which would take bandwidth from the video the visitor actually picks */
  function attach(p, v) { if (!v.getAttribute('src')) v.src = p.dataset.src; }
  function unload(p, v) {
    clearTimeout(p._hover);
    p.classList.remove('previewing');
    delete p.dataset.previewed;
    if (!v.paused) v.pause();
    if (!p.classList.contains('started') && v.getAttribute('src')) { v.removeAttribute('src'); v.load(); }
  }

  function stopOthers(keep) {
    pieces.forEach(function (p) {
      if (p === keep) return;
      var v = p.querySelector('video');
      if (p.classList.contains('started')) { if (!v.paused) v.pause(); }
      else unload(p, v);
    });
  }

  function refresh() {
    var any = pieces.some(function (p) { return p.classList.contains('on'); });
    body.classList.toggle('watching', any);
  }

  pieces.forEach(function (p) {
    var v = p.querySelector('video');
    var btn = p.querySelector('.play');
    var tall = !!p.querySelector('.player.tall');
    v.controls = false;
    p.dataset.src = v.getAttribute('src');

    btn.addEventListener('click', function () {
      clearTimeout(p._hover);
      stopOthers(p);
      p.classList.remove('previewing');
      attach(p, v);
      v.muted = false;
      v.controls = true;
      if (p.dataset.previewed) { v.currentTime = 0; delete p.dataset.previewed; }
      var r = v.play();
      if (r && r.catch) r.catch(function () {});
      /* a preview that is already running fires no new "play" event when it is unmuted, so mark it here */
      p.classList.add('on', 'started');
      refresh();
      if (coarse && !tall) bigScreen(v);
    });

    v.addEventListener('play', function () {
      if (v.muted) return;            /* a hover preview is not "watching" */
      stopOthers(p);
      p.classList.add('on', 'started');
      refresh();
    });
    v.addEventListener('pause', function () { p.classList.remove('on'); refresh(); });
    v.addEventListener('ended', function () { p.classList.remove('on'); refresh(); });

    /* the introduction has its own labelled button over the frame, and a click on the frame starts it too */
    var watch = p.querySelector('.watch');
    if (watch) {
      watch.addEventListener('click', function () { btn.click(); });
      p.querySelector('.player').addEventListener('click', function (e) {
        if (p.classList.contains('started')) return;
        e.preventDefault();
        btn.click();
      });
    }

    if (canPreview && tall) {
      var player = p.querySelector('.player');
      /* while the muted preview runs, a cue says the piece has sound, and a click anywhere on it plays with sound */
      var cue = document.createElement('span');
      cue.className = 'cue';
      cue.setAttribute('aria-hidden', 'true');
      cue.innerHTML = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
        '<path d="M3 7.5h3l4.5-3.5v12L6 12.5H3z" fill="currentColor" stroke="none"/><path d="M13.5 7.2a4 4 0 0 1 0 5.6"/><path d="M15.9 4.9a7.2 7.2 0 0 1 0 10.2"/></svg>' +
        '<span>Click for sound</span>';
      player.appendChild(cue);
      player.addEventListener('click', function (e) {
        if (!p.classList.contains('previewing') || e.target === btn) return;
        e.preventDefault();
        btn.click();
      });
      /* the preview starts only once the pointer rests on a tile, so sweeping across the row loads nothing */
      player.addEventListener('mouseenter', function () {
        if (body.classList.contains('watching') || p.classList.contains('started')) return;
        clearTimeout(p._hover);
        p._hover = setTimeout(function () {
          if (body.classList.contains('watching')) return;
          attach(p, v);
          v.muted = true;
          p.classList.add('previewing');
          p.dataset.previewed = '1';
          var r = v.play();
          if (r && r.catch) r.catch(function () {});
        }, 250);
      });
      player.addEventListener('mouseleave', function () {
        if (p.classList.contains('started')) return;
        unload(p, v);
      });
    }
  });

  var hint = document.getElementById('hint');
  if (hint && canPreview) hint.hidden = false;

  /* footer: a live GMT+7 clock, and the wordmark's one-time rise */
  var clock = document.getElementById('clock');
  if (clock) {
    var fmt;
    try { fmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Jakarta', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }); } catch (e) { fmt = null; }
    var tick = function () {
      var now = new Date();
      var s = fmt ? fmt.format(now) : new Date(now.getTime() + 7 * 3600e3).toISOString().slice(11, 19);
      clock.textContent = s;
      clock.setAttribute('datetime', s);
    };
    tick();
    setInterval(tick, 1000);
  }
  var foot = document.querySelector('.foot');
  var still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (foot && 'IntersectionObserver' in window && !still) {
    foot.classList.add('pre');
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { foot.classList.add('in'); io.disconnect(); } });
    }, { threshold: 0.35 });
    io.observe(foot);
  }
})();
