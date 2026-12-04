// djoteo.com behaviour: phone menu, forms (Web3Forms, same endpoint as the old site), gear request list, active category tab.
(() => {
  // scroll reveal: each block eases in once; cards in the same row arrive one after another
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'IntersectionObserver' in window) {
    const sel =
      '.head, .card, .rc, .hl, .gear, .pkcard, .setcard, .q, .svc article, .release, .list .li, .steps li, .faq details, .photos .ph, .nums div, .terms div, .facts div, .cta h2, .cta p, .cta .ctas, .split > h2, .stack > p, .video, .vcap, .deck';
    const els = [...document.querySelectorAll(sel)].filter((el) => !el.closest('.hero, .page-head, .label-hero'));
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((en) => {
          if (en.isIntersecting) {
            en.target.classList.add('in');
            io.unobserve(en.target);
          }
        }),
      { rootMargin: '0px 0px -8% 0px' },
    );
    els.forEach((el) => {
      const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => c.matches(sel)) : [];
      el.style.setProperty('--d', Math.min(sibs.indexOf(el), 5) * 0.08 + 's');
      el.classList.add('rv');
      io.observe(el);
    });
    // stat numbers count up once (years stay as they are)
    document.querySelectorAll('.nums dt').forEach((dt) => {
      const n = parseInt(dt.textContent, 10);
      if (!n || n > 1900) return;
      const o = new IntersectionObserver(([e]) => {
        if (!e.isIntersecting) return;
        o.disconnect();
        const t0 = performance.now();
        const step = (t) => {
          const p = Math.min(1, (t - t0) / 1100);
          dt.textContent = Math.round(n * (1 - Math.pow(1 - p, 3)));
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
      o.observe(dt);
    });
  }
  // moving pictures: stop them for people who asked for less motion, and on data-saver connections
  const still = reduce || (navigator.connection && navigator.connection.saveData);
  // dropping the sources and reloading stops a download already under way; the poster frame stays on screen
  if (still)
    document.querySelectorAll('video[autoplay]').forEach((v) => {
      v.removeAttribute('autoplay');
      v.pause();
      v.querySelectorAll('source').forEach((x) => x.remove());
      v.removeAttribute('src');
      v.load();
    });

  // photo strip: a tap pauses or restarts the drift, so phone visitors can stop it like a mouse hover does
  document.querySelectorAll('.strip').forEach((st) => st.addEventListener('click', () => st.classList.toggle('held')));

  // residency cards: the room's clip loads on first use, plays on hover (computer) or while the card is in view (phone)
  const loops = [...document.querySelectorAll('video.loop')];
  if (!still && loops.length) {
    const load = (v) => {
      if (v.dataset.loaded) return;
      v.dataset.loaded = 1;
      [
        ['webm', 'video/webm'],
        ['mp4', 'video/mp4'],
      ].forEach(([k, t]) => {
        const s = document.createElement('source');
        s.src = v.dataset['src' + k[0].toUpperCase() + k.slice(1)];
        s.type = t;
        v.appendChild(s);
      });
      v.load();
    };
    const play = (v) => {
      load(v);
      const p = v.play();
      if (p) p.then(() => v.classList.add('on')).catch(() => {});
    };
    const stop = (v) => {
      v.classList.remove('on');
      v.pause();
    };
    if (matchMedia('(hover: hover)').matches) {
      loops.forEach((v) => {
        const card = v.closest('a');
        card.addEventListener('mouseenter', () => play(v));
        card.addEventListener('mouseleave', () => stop(v));
        card.addEventListener('focus', () => play(v));
        card.addEventListener('blur', () => stop(v));
      });
    } else if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver(
        (es) => es.forEach((en) => (en.intersectionRatio >= 0.6 ? play(en.target) : stop(en.target))),
        { threshold: [0, 0.6] },
      );
      loops.forEach((v) => io.observe(v));
    }
  }

  // what people say: one quote at a time; changes every 7 seconds, holds while hovered or focused, never moves on its own for reduced motion
  document.querySelectorAll('.rot').forEach((rot) => {
    const slides = [...rot.querySelectorAll('.rot-slide')],
      dotsBox = rot.querySelector('.rot-dots');
    if (slides.length < 2) return;
    const dots = [...dotsBox.children];
    let i = 0,
      timer = null,
      held = false;
    const show = (n) => {
      i = (n + slides.length) % slides.length;
      slides.forEach((s, k) => {
        s.classList.toggle('cur', k === i);
        s.setAttribute('aria-hidden', String(k !== i));
      });
      dots.forEach((d, k) => d.setAttribute('aria-current', String(k === i)));
    };
    const tick = () => {
      clearTimeout(timer);
      if (!reduce && !held)
        timer = setTimeout(() => {
          show(i + 1);
          tick();
        }, 7000);
    };
    dots.forEach((d, k) =>
      d.addEventListener('click', () => {
        show(k);
        tick();
      }),
    );
    rot.addEventListener('mouseenter', () => {
      held = true;
      clearTimeout(timer);
    });
    rot.addEventListener('mouseleave', () => {
      held = false;
      tick();
    });
    rot.addEventListener('focusin', () => {
      held = true;
      clearTimeout(timer);
    });
    rot.addEventListener('focusout', () => {
      held = false;
      tick();
    });
    rot.classList.add('on');
    dotsBox.hidden = false;
    show(0);
    tick();
  });
  // Portrait placement, measured against each photo's real frame: the whole head stays in, the top of the hair sits 7% below the
  // top edge, the face is centred left to right, and neck and shoulders show below. Runs again whenever the frame changes size.
  const place = (img) => {
    const [x0, y0, x1, y1] = img.dataset.face.split(',').map(Number),
      [nw, nh] = img.dataset.wh.split(',').map(Number);
    const W = img.clientWidth,
      H = img.clientHeight;
    if (!W || !H) return;
    const sc = Math.max(W / nw, H / nh),
      rw = nw * sc,
      rh = nh * sc,
      vx = W / rw,
      vy = H / rh;
    let px = 0.5,
      py = 0.5;
    if (vx < 1) {
      const left = Math.min(Math.max((x0 + x1) / 2 - vx / 2, 0), 1 - vx);
      px = left / (1 - vx);
    }
    if (vy < 1) {
      let top = Math.max(0, y0 - 0.07 * vy);
      if (top + vy < y1 + 0.02) top = Math.max(0, y1 + 0.02 - vy);
      top = Math.min(top, 1 - vy);
      py = top / (1 - vy);
    }
    if (img.dataset.keep) {
      // a whole area must show (e.g. hands and decks): centre it; if it cannot all fit, its top and left edges win
      const [k0, k1, k2, k3] = img.dataset.keep.split(',').map(Number);
      if (vx < 1) {
        const left = Math.min(Math.max(k2 - k0 <= vx ? (k0 + k2) / 2 - vx / 2 : k0, 0), 1 - vx);
        px = left / (1 - vx);
      }
      if (vy < 1) {
        const top = Math.min(Math.max(k3 - k1 <= vy ? (k1 + k3) / 2 - vy / 2 : k1, 0), 1 - vy);
        py = top / (1 - vy);
      }
    }
    img.style.objectPosition = `${(px * 100).toFixed(1)}% ${(py * 100).toFixed(1)}%`;
  };
  const faces = [...document.querySelectorAll('img[data-face][data-wh]')];
  faces.forEach(place);
  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver((es) => es.forEach((e) => place(e.target)));
    faces.forEach((i) => ro.observe(i));
  }
  const btn = document.querySelector('.menu-btn'),
    sheet = document.getElementById('sheet');
  if (btn && sheet) {
    const set = (open) => {
      sheet.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
      btn.textContent = open ? 'Close' : 'Menu';
      document.body.style.overflow = open ? 'hidden' : '';
      document.body.classList.toggle('menu-open', open);
    };
    btn.addEventListener('click', () => set(sheet.hidden));
    sheet.addEventListener('click', (e) => {
      if (e.target.closest('a')) set(false);
    });
    addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !sheet.hidden) {
        set(false);
        btn.focus();
      }
    });
    matchMedia('(min-width: 1081px)').addEventListener('change', (m) => {
      if (m.matches && !sheet.hidden) set(false);
    }); // the menu button is gone above 1080px: never leave the sheet open with scrolling locked
  }

  // clip cover frames load as the clip nears the screen (build.py puts each address in data-poster)
  const frames = [...document.querySelectorAll('video[data-poster]')];
  const showFrame = (v) => {
    v.poster = v.dataset.poster;
  };
  if ('IntersectionObserver' in window) {
    const near = new IntersectionObserver(
      (es) =>
        es.forEach((en) => {
          if (!en.isIntersecting) return;
          showFrame(en.target);
          near.unobserve(en.target);
        }),
      { rootMargin: '800px 0px' },
    );
    frames.forEach((v) => near.observe(v));
  } else frames.forEach(showFrame);

  // page videos: one clean play button everywhere (2026-11-28); the browser's own controls appear once it plays
  document.querySelectorAll('.vplay').forEach((btn) =>
    btn.addEventListener('click', () => {
      const v = btn.previousElementSibling;
      if (!v) return;
      v.controls = true;
      btn.closest('figure, .vid')?.classList.add('on');
      btn.remove();
      v.play().catch(() => {});
    }),
  );
  document.querySelectorAll('.vid video').forEach((v) =>
    v.addEventListener('click', () => {
      const b = v.nextElementSibling;
      if (b && b.classList.contains('vplay')) b.click();
    }),
  );

  // video players: the thumbnail turns into the YouTube player on click, so pages stay fast until someone presses play
  // the SoundCloud set works the same way: its cover turns into the SoundCloud player on click
  document.querySelectorAll('.video[data-sc]').forEach((v) =>
    v.querySelector('.play').addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = v.dataset.sc;
      f.title = v
        .querySelector('.play')
        .getAttribute('aria-label')
        .replace(/^Play /, '');
      f.allow = 'autoplay; encrypted-media';
      v.innerHTML = '';
      v.appendChild(f);
    }),
  );
  document.querySelectorAll('.video[data-yt]').forEach((v) =>
    v.querySelector('.play').addEventListener('click', () => {
      const f = document.createElement('iframe');
      f.src = `https://www.youtube-nocookie.com/embed/${v.dataset.yt}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
      f.title = v
        .querySelector('.play')
        .getAttribute('aria-label')
        .replace(/^Play /, '');
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      f.allowFullscreen = true;
      v.innerHTML = '';
      v.appendChild(f);
    }),
  );

  // gear request list
  const cartEl = document.querySelector('[data-cart]'),
    totalEl = document.querySelector('[data-total]');
  const cart = new Map(); // image -> {name, rate, qty, max}
  const gearIndex = {};
  document.querySelectorAll('[data-add]').forEach((b) => {
    gearIndex[b.dataset.add] = { name: b.dataset.name, rate: +b.dataset.rate, max: +b.dataset.max };
  });
  const money = (n) => '$' + n.toLocaleString('en-US');
  const esc = (x) =>
    String(x).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const reqEl = document.querySelector('[data-req]');
  const render = () => {
    if (!cartEl) return;
    if (!cart.size) {
      cartEl.innerHTML = '<p class="muted">Nothing added yet. Use Add on a package or a piece of gear.</p>';
      totalEl.textContent = '';
      if (reqEl) reqEl.hidden = true;
      return;
    }
    cartEl.innerHTML = '';
    let total = 0;
    cart.forEach((v, k) => {
      total += v.rate * v.qty;
      const row = document.createElement('div');
      row.className = 'line';
      row.innerHTML = `<span>${esc(v.name)}${v.capped ? ` <small class="muted">(all ${v.max} in stock)</small>` : ''}</span><span class="n"><button type="button" aria-label="One fewer ${esc(v.name)}">−</button>${v.qty}<button type="button" aria-label="One more ${esc(v.name)}">+</button></span><span>${money(v.rate * v.qty)}</span>`;
      const [minus, plus] = row.querySelectorAll('button');
      minus.onclick = () => {
        v.qty--;
        v.capped = false;
        if (v.qty < 1) cart.delete(k);
        render();
      };
      plus.onclick = () => {
        if (v.qty < v.max) {
          v.qty++;
          render();
        }
      };
      cartEl.appendChild(row);
    });
    totalEl.innerHTML = `${money(total)} <span>per night, before delivery beyond ${totalEl.dataset.radius} miles</span>`;
    // the running request stays in view in the category bar, and links down to the list
    if (reqEl) {
      let count = 0;
      cart.forEach((v) => (count += v.qty));
      reqEl.textContent = `Request (${count}) · ${money(total)}`;
      reqEl.hidden = false;
    }
  };
  const add = (img, qty) => {
    const g = gearIndex[img];
    if (!g) return;
    const cur = cart.get(img) || { ...g, qty: 0 };
    if (cur.qty + qty > g.max) cur.capped = true; // say so when stock limits the request, never shrink it silently
    cur.qty = Math.min(cur.qty + qty, g.max);
    cart.set(img, cur);
  };
  const flash = (b) => {
    const t = b.textContent;
    b.textContent = 'Added';
    setTimeout(() => (b.textContent = t), 1200);
  };
  document.querySelectorAll('[data-add]').forEach((b) =>
    b.addEventListener('click', () => {
      add(b.dataset.add, 1);
      render();
      flash(b);
    }),
  );
  document.querySelectorAll('[data-add-pkg]').forEach((b) =>
    b.addEventListener('click', () => {
      JSON.parse(b.dataset.addPkg).forEach((x) => add(x.image, x.qty));
      render();
      flash(b);
    }),
  );

  // category tabs follow the scroll
  const tabs = [...document.querySelectorAll('.tabs a:not(.req)')];
  if (tabs.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((en) => {
          if (en.isIntersecting)
            tabs.forEach((t) => {
              const on = t.getAttribute('href') === '#' + en.target.id;
              t.classList.toggle('on', on);
              // on a phone the bar scrolls sideways: bring the current category to its start, clear of the request link
              const bar = t.parentElement;
              if (on && bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: t.offsetLeft - tabs[0].offsetLeft });
            });
        }),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    tabs.forEach((t) => {
      const s = document.querySelector(t.getAttribute('href'));
      if (s) io.observe(s);
    });
  }

  // forms
  // booking form: no past dates; a service page's Book button pre-selects its event type (?type=...)
  document.querySelectorAll('#b-date, #r-date').forEach((d) => {
    const t = new Date();
    d.min = new Date(t.getTime() - t.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  });
  // what is wrong with one field, in words; '' when it is fine
  const problem = (f) => {
    if (f.required && !f.value.trim()) return 'Required.';
    if (f.checkValidity()) return '';
    if (f.type === 'email') return 'Enter a valid email address.';
    if (f.type === 'url') return 'Enter the full link, starting with https://';
    if (f.type === 'date') return 'Choose today or a later date.';
    if (f.type === 'number') return 'Enter a number of 1 or more.';
    return 'Check this field.';
  };
  // marks a field right or wrong and writes the reason under it, tied to the field for screen readers
  const mark = (f) => {
    const msg = problem(f),
      box = f.closest('.f');
    f.setAttribute('aria-invalid', String(!!msg));
    if (!box || !f.id) return msg;
    let note = box.querySelector('.err');
    if (msg && !note) {
      note = document.createElement('span');
      note.className = 'err';
      note.id = f.id + '-err';
      box.appendChild(note);
      f.setAttribute('aria-describedby', note.id);
    }
    if (note) note.textContent = msg;
    box.classList.toggle('bad', !!msg);
    return msg;
  };
  const bt = document.getElementById('b-type'),
    want = new URLSearchParams(location.search).get('type');
  if (bt && want)
    [...bt.options].forEach((o) => {
      if (o.text === want) bt.value = o.value || o.text;
    });
  document.querySelectorAll('form[data-web3]').forEach((form) => {
    const status = form.querySelector('.status'),
      submit = form.querySelector('[type=submit]'),
      fields = [...form.querySelectorAll('.f input, .f select, .f textarea')];
    // a field that was marked wrong clears as soon as it is put right
    form.addEventListener('input', (ev) => {
      if (ev.target.getAttribute('aria-invalid') !== 'true') return;
      mark(ev.target);
      if (!form.querySelector('[aria-invalid=true]') && status.classList.contains('err')) status.textContent = '';
    });
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      let bad = null;
      fields.forEach((f) => {
        if (mark(f) && !bad) bad = f;
      });
      if (bad) {
        status.className = 'status err';
        status.textContent = 'Fill in the highlighted fields.';
        bad.focus();
        return;
      }
      if (form.hasAttribute('data-rentals')) {
        if (!cart.size) {
          status.className = 'status err';
          status.textContent = 'Add at least one package or piece of gear first.';
          return;
        }
        form.querySelector('[name=gear]').value = [...cart.values()]
          .map((v) => `${v.name} x${v.qty} (${money(v.rate * v.qty)})`)
          .join('; ');
      }
      submit.disabled = true;
      status.className = 'status';
      status.textContent = 'Sending…';
      try {
        const r = await fetch('https://api.web3forms.com/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(Object.fromEntries(new FormData(form))),
        });
        const j = await r.json().catch(() => ({}));
        if (!r.ok || j.success === false) throw new Error(j.message || 'failed');
        form.reset();
        cart.clear();
        render();
        status.className = 'status ok';
        status.textContent = form.dataset.ok;
      } catch {
        status.className = 'status err';
        status.innerHTML = 'It didn’t send. Email <a href="mailto:oteo@djoteo.com">oteo@djoteo.com</a> instead.';
      } finally {
        submit.disabled = false;
      }
    });
  });
})();
