/* West 65 Mall - behaviours ported from the original Nuxt/Vue components.
 * Smooth scroll (SmoothScroll.vue), parallax (Parallax.vue), mouse parallax (Mouseparallax.vue),
 * stagger-fade waypoints (Waypoint.vue + Animations.js), sliders (Swiper.vue), navigation,
 * intro (IntroPage.vue + IntroBox.vue), fullscreen gallery, GDPR popup, contact forms, Google map.
 */
(function () {
  'use strict'

  var cfg = window.W65 || {}
  var doc = document.documentElement
  var isMobile = doc.classList.contains('isMobile')
  var isTouch = isMobile || ('ontouchstart' in window && window.innerWidth < 1024)
  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel) }
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)) }
  var readJSON = function (el, name) {
    try { return JSON.parse(el.getAttribute(name)) } catch (e) { return {} }
  }

  var state = {
    scrollTop: 0,
    width: window.innerWidth,
    height: window.innerHeight,
    introVisible: false,
    menuOpen: false
  }

  var app = $('#app')
  var pageRoot = $('[data-page-root]')
  var scrollEl = $('[data-scroll]')
  var scrollbar = null
  var listeners = []
  var onScroll = function (fn) { listeners.push(fn) }
  var emitScroll = function () { for (var i = 0; i < listeners.length; i++) listeners[i](state.scrollTop) }

  // ------------------------------------------------------------------ smooth scroll
  function initScroll () {
    if (isMobile || !window.Scrollbar) {
      window.addEventListener('scroll', function () {
        state.scrollTop = window.scrollY || 0
        emitScroll()
      }, { passive: true })
      return
    }
    if (window.OverscrollPlugin) window.Scrollbar.use(window.OverscrollPlugin)
    scrollbar = window.Scrollbar.init(scrollEl, {
      damping: 0.1,
      renderByPixels: true,
      continuousScrolling: false,
      plugins: { overscroll: { effect: 'bounce', maxOverscroll: 150, damping: 0.2 } }
    })
    scrollbar.addListener(function (status) {
      state.scrollTop = status.offset.y
      emitScroll()
    })
  }

  // ------------------------------------------------------------------ parallax (Parallax.vue)
  var parallaxItems = []

  function initParallax () {
    parallaxItems = $$('[data-parallax]').map(function (el) {
      var o = readJSON(el, 'data-parallax')
      return { el: el, inner: el.firstElementChild, speed: +o.speed || 0, wrapped: !!o.wrapped, offset: +o.offset || 0, global: !!o.global, refBound: 0, refElSize: 0 }
    })
    measureParallax()
    onScroll(renderParallax)
  }

  function measureParallax () {
    parallaxItems.forEach(function (p) {
      var bounds = p.el.getBoundingClientRect()
      p.refBound = bounds.top + state.scrollTop
      p.refElSize = p.el.offsetHeight
      var move = p.global ? state.height * p.speed : p.refElSize * p.speed
      var flat = p.offset || p.refBound === 0
      p.move = move
      // size / offset of the moving layer
      if (p.wrapped) p.inner.style.height = (flat ? p.refElSize : Math.ceil(p.refElSize + Math.abs(move))) + 'px'
      p.inner.style.top = (flat ? 0 : p.wrapped && -move > 0 ? 0 : p.wrapped ? -move : Math.round(-move / 2)) + 'px'
      p.inner.style.left = '0px'
    })
    renderParallax()
  }

  function scrollProgress (start, end, offset) {
    var factor = (end - start) / 100
    var scrollStart = (offset - start) / factor
    return offset >= start && offset <= end ? scrollStart / 100 : offset > start ? 1 : 0
  }

  function renderParallax () {
    var refSize = state.height
    for (var i = 0; i < parallaxItems.length; i++) {
      var p = parallaxItems[i]
      var bound = p.refBound
      var start = p.offset || bound === 0 ? 0 : bound - refSize
      var end = start + refSize + p.refElSize + (p.wrapped ? 0 : p.move / 2)
      var y = Math.ceil(p.move * scrollProgress(start, end, state.scrollTop))
      p.inner.style.transform = 'translate3d(0px,' + y + 'px, 0px)'
    }
  }

  // ------------------------------------------------------------------ mouse parallax (Mouseparallax.vue)
  var mouseLayers = []
  var mouse = { x: 0, y: 0 }

  function initMouseParallax () {
    mouseLayers = $$('[data-mouse-parallax]').map(function (el) {
      var o = readJSON(el, 'data-mouse-parallax')
      return { el: el, inner: el.firstElementChild, rx: +o.rx || 0, ry: +o.ry || 0 }
    })
    if (!mouseLayers.length) return
    renderMouse()
    $$('[data-mouse-area]').forEach(function (area) {
      area.addEventListener('mousemove', function (e) {
        window.gsap.to(mouse, { x: e.pageX, y: e.pageY, duration: 1.4, ease: 'power4.out', overwrite: true, onUpdate: renderMouse })
      })
    })
  }

  function renderMouse () {
    for (var i = 0; i < mouseLayers.length; i++) {
      var l = mouseLayers[i]
      var w = l.el.clientWidth || 1
      var h = l.el.clientHeight || 1
      var totalX = l.rx * w / 10
      var totalY = l.ry * w / 10
      var moveX = (mouse.x / w) * totalX - totalX / 2
      var moveY = (mouse.y / h) * totalY - totalY / 2
      l.inner.style.transform = 'translate3d(' + moveX + 'px,' + moveY + 'px, 0px) rotateX( ' + moveY * -0.05 + 'deg ) rotateY( ' + moveX * -0.05 + 'deg )'
    }
  }

  // ------------------------------------------------------------------ waypoints + stagger fade (Waypoint.vue / Animations.js)
  var waypoints = []

  function initWaypoints () {
    waypoints = $$('[data-waypoint]').map(function (el) {
      return { el: el, refBound: 0, visible: null, tl: null }
    })
    measureWaypoints()
    onScroll(checkWaypoints)
  }

  function measureWaypoints () {
    waypoints.forEach(function (w) {
      w.refBound = w.el.getBoundingClientRect().top + state.scrollTop
    })
    checkWaypoints()
  }

  function checkWaypoints () {
    for (var i = 0; i < waypoints.length; i++) {
      var w = waypoints[i]
      var visible = isMobile ? true : !(w.refBound - state.scrollTop > state.height)
      if (visible !== w.visible) {
        w.visible = visible
        toggleStaggerFade(w, visible)
      }
    }
  }

  function toggleStaggerFade (w, visible) {
    var els = $$('.animate-stagger-fade', w.el)
    if (!els.length) return
    if (w.tl) w.tl.pause()
    var gsap = window.gsap
    if (!visible) {
      w.tl = null
      gsap.set(els, { opacity: 0, y: 88 })
      return
    }
    w.tl = gsap.timeline()
    w.tl.to(els, { opacity: 1, duration: 1.2, delay: 0.1, stagger: 0.1 }, 0)
    w.tl.to(els, { y: 0, duration: 1.2, delay: 0.1, stagger: 0.1, ease: 'power4.out', clearProps: 'all' }, 0)
  }

  // ------------------------------------------------------------------ sliders (Swiper.vue)
  var heroSwipers = []

  function initSwipers () {
    if (!window.Swiper) return
    $$('[data-swiper]').forEach(function (el) {
      var o = readJSON(el, 'data-swiper')
      var component = el.closest('.hero-slider, .image-slider, .news-slider') || el.parentNode
      var options = {
        loop: !!o.loop,
        effect: o.effect === 'fade' && !isTouch ? 'fade' : 'slide',
        fadeEffect: { crossFade: true },
        slideToClickedSlide: o.effect === 'fade',
        centeredSlides: false,
        direction: 'horizontal',
        spaceBetween: 0,
        slidesPerView: 'auto',
        speed: 300
      }
      if (o.navigation) {
        options.navigation = {
          nextEl: $(o.navigation.nextEl, component),
          prevEl: $(o.navigation.prevEl, component)
        }
      }
      var swiper = new window.Swiper(el, options)
      if (o.autoplay) {
        swiper.params.autoplay = { delay: 5000, disableOnInteraction: false }
        heroSwipers.push(swiper)
      }
    })
    if (!state.introVisible) startAutoplay()
  }

  function startAutoplay () {
    heroSwipers.forEach(function (s) { s.autoplay && s.autoplay.start() })
  }

  // ------------------------------------------------------------------ navigation (Navigation.vue + Hamburger.vue)
  function initNavigation () {
    var nav = $('[data-nav]')
    if (!nav) return
    var forcedWhite = nav.getAttribute('data-white') === '1'
    var menu = $('[data-menu]', nav)
    var hamburger = $('[data-hamburger]', nav)
    var wrapper = $('[data-hamburger-wrapper]', nav)
    var button = $('.hamburger', nav)
    var menuLabel = $('[data-menu-label]', nav)
    var closeLabel = $('[data-close-label]', nav)
    var logo = $('.logo', nav)
    var goBack = $('[data-go-back]', nav)
    var panel = $('[data-contact-panel]', nav)
    var gsap = window.gsap

    onScroll(function (top) {
      nav.classList.toggle('white-nav', forcedWhite || top > 60)
    })

    function setMenu (open) {
      state.menuOpen = open
      button.classList.toggle('is-active', open)
      wrapper.classList.toggle('is-menu-open', open)
      logo.classList.toggle('white-logo', open)
      if (goBack) goBack.classList.toggle('fade-out', open)
      menuLabel.classList.toggle('d-md-block', !open)
      closeLabel.classList.toggle('d-md-block', open)
      if (open) {
        menu.classList.add('open')
        var tl = gsap.timeline()
        tl.from(menu, { opacity: 0, duration: 0.2, delay: 0.25 })
        tl.from($$('.nav-link', menu), { opacity: 0, y: 20, duration: 0.4, stagger: 0.08, ease: 'power2.out' })
        tl.from($$('.stagger-fade-in', menu), { opacity: 0, duration: 0.4, stagger: 0.15, ease: 'power2.in' }, '-=.6')
      } else {
        gsap.to(menu, {
          opacity: 0,
          duration: 0.25,
          onComplete: function () {
            menu.classList.remove('open')
            gsap.set(menu, { clearProps: 'opacity' })
          }
        })
      }
    }

    hamburger.addEventListener('click', function () { setMenu(!state.menuOpen) })
    $$('.nav-link', menu).forEach(function (link) {
      link.addEventListener('click', function () { instantTransition = true })
    })
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.menuOpen) setMenu(false)
    })

    $$('[data-open-contact]', nav).forEach(function (el) {
      el.addEventListener('click', function () { panel.classList.toggle('open') })
    })

    if (goBack) {
      goBack.addEventListener('click', function () {
        if (goBack.getAttribute('data-go-back') === 'intro') {
          showIntro(true)
          return
        }
        var sameSite = document.referrer && document.referrer.indexOf(location.origin) === 0
        if (sameSite && history.length > 1) history.back()
        else navigate(goBack.getAttribute('data-home'))
      })
    }
  }

  // ------------------------------------------------------------------ page transitions (CustomTransition.vue)
  var instantTransition = false
  var TRANSITION = 0.88

  function navigate (url) {
    var gsap = window.gsap
    var dur = instantTransition ? 0 : TRANSITION
    if (!dur) {
      location.href = url
      return
    }
    gsap.to(pageRoot, { opacity: 0, duration: dur, delay: 0.1, onComplete: function () { location.href = url } })
  }

  function initLinks () {
    document.addEventListener('click', function (e) {
      var a = e.target.closest('a[href]')
      if (!a || e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
      if (a.target === '_blank' || a.hasAttribute('download')) return
      var href = a.getAttribute('href')
      if (!href || href.charAt(0) === '#' || /^(mailto|tel):/.test(href)) return
      var url = new URL(a.href, location.href)
      if (url.origin !== location.origin) return
      e.preventDefault()
      if (url.pathname === location.pathname && !a.hasAttribute('data-lang-switch')) {
        if (state.menuOpen) $('[data-hamburger]').click()
        return
      }
      navigate(url.href)
    })
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) window.gsap.set(pageRoot, { opacity: 1 })
    })
  }

  // ------------------------------------------------------------------ loader + first paint
  function reveal () {
    var loader = $('[data-loader]')
    var gsap = window.gsap
    var firstVisit = !sessionStorage.getItem('w65-visited')
    try { sessionStorage.setItem('w65-visited', '1') } catch (e) {}
    if (firstVisit && loader && !state.introVisible) {
      gsap.to(loader, { opacity: 0, duration: TRANSITION, delay: 0.1, onComplete: function () { loader.remove() } })
    } else if (loader) {
      loader.remove()
    }
    gsap.fromTo(pageRoot, { opacity: 0 }, { opacity: 1, duration: TRANSITION, delay: 0.1 })
  }

  // ------------------------------------------------------------------ intro (IntroPage.vue + IntroBox.vue)
  var intro = null

  function initIntro () {
    intro = $('[data-intro]')
    if (!intro) return
    var seen = sessionStorage.getItem('w65-intro')
    if (!seen) showIntro(false)
  }

  function showIntro (replay) {
    if (!intro) return
    var gsap = window.gsap
    var clip = $('[data-intro-clip]', intro)
    var bgs = $('[data-intro-bgs]', intro)
    var box = $('[data-intro-box]', intro)
    var inner = $('[data-intro-inner]', intro)
    var logo = $('[data-intro-logo]', intro)
    var text = $('[data-intro-text]', intro)
    var mobileText = $('[data-intro-mobile-text]', intro)
    var skip = $('[data-skip-intro]', intro)
    var bgImage = $('[data-intro-bg]', intro)
    var copyright = $('[data-intro-copyright]', intro)
    var boxWrap = $('.intro-box', intro)
    var layers = $$('.layer-img', box)
    var tweens = []
    var opened = false
    var autoTimer = null

    try { sessionStorage.setItem('w65-intro', '1') } catch (e) {}
    state.introVisible = true
    heroSwipers.forEach(function (s) { s.autoplay && s.autoplay.stop() })

    // reset (also used when the intro is replayed)
    intro.hidden = false
    intro.classList.remove('no-bg')
    gsap.set([intro, bgImage, boxWrap, logo, inner, bgs, clip, text, mobileText, copyright, skip], { clearProps: 'all' })
    box.classList.remove('no-events')
    skip.style.display = ''

    gsap.from(intro, { opacity: 0, duration: 1 })
    gsap.from(boxWrap, { opacity: 0, duration: 1 })

    function rectClip () {
      var b = box.getBoundingClientRect()
      return 'polygon(' + b.left + 'px ' + b.top + 'px,' + (b.left + b.width) + 'px ' + b.top + 'px, ' +
        (b.left + b.width) + 'px ' + (b.top + b.height) + 'px, ' + b.left + 'px ' + (b.top + b.height) + 'px)'
    }

    function setInitialClip () {
      if (state.width < 768) return
      gsap.set(bgs, { scale: 0.85 })
      var c = rectClip()
      gsap.set(clip, { clipPath: c, webkitClipPath: c })
    }
    setInitialClip()
    window.addEventListener('resize', onResize)
    function onResize () { if (!opened) setTimeout(setInitialClip, 80) }

    function finish () {
      if (!state.introVisible) return
      state.introVisible = false
      tweens.forEach(function (t) { t.kill() })
      clearTimeout(autoTimer)
      window.removeEventListener('resize', onResize)
      document.removeEventListener('keydown', onKey)
      intro.hidden = true
      startAutoplay()
    }

    function onKey (e) {
      if (e.key === 'Escape') finish()
    }
    document.addEventListener('keydown', onKey)

    skip.onclick = function (e) {
      e.preventDefault()
      gsap.to(intro, { opacity: 0, duration: 0.3, onComplete: finish })
    }

    function animateMobile () {
      gsap.set(mobileText, { display: 'block' })
      tweens.push(gsap.to(mobileText, {
        opacity: 1,
        duration: 0.6,
        onComplete: function () {
          intro.classList.add('no-bg')
          tweens.push(gsap.to(boxWrap, { opacity: 0, duration: 0.65, delay: 2, onComplete: finish }))
        }
      }))
    }

    function open () {
      if (opened) return
      opened = true
      clearTimeout(autoTimer)
      box.classList.add('no-events')
      copyright.style.display = 'none'
      // hideBg
      tweens.push(gsap.to(bgImage, { opacity: 0, duration: 0.5, delay: 0.15 }))

      if (state.width < 768) {
        animateMobile()
        return
      }

      // animateClip
      var full = 'polygon(0px 0px, ' + state.width + 'px 0px, ' + state.width + 'px ' + state.height + 'px, 0px ' + state.height + 'px)'
      gsap.set(boxWrap, { zIndex: 100 })
      tweens.push(gsap.to(clip, { clipPath: full, webkitClipPath: full, duration: 1.5, ease: 'power4.inOut', delay: 0.1 }))
      tweens.push(gsap.to(bgs, { scale: 1, duration: 1.5, ease: 'power4.inOut' }))

      // moveToCenter
      var b = box.getBoundingClientRect()
      tweens.push(gsap.to(inner, { x: (state.width - b.width) / 2 - b.left, duration: 1.4, delay: 0.1, ease: 'power4.inOut' }))

      // moveLayers (the Mall moves its strips vertically)
      var values = [-20, 10, 30]
      layers.forEach(function (layer, i) {
        tweens.push(gsap.to(layer, { yPercent: values[i] || 0, duration: 3.2, repeat: 1, yoyo: true, ease: 'power1.inOut' }))
      })

      // changeToText
      var tl = gsap.timeline({ onComplete: finish })
      tl.to(logo, { opacity: 0, duration: 1, delay: 1.6 })
      tl.to(text, { opacity: 1, duration: 1 })
      tl.to(text, { opacity: 0, duration: 1, delay: 1 })
      tl.call(function () {
        skip.style.display = 'none'
        intro.classList.add('no-bg')
      })
      tl.to(clip, { height: 0, duration: 1.2, ease: 'power4.inOut' })
      tweens.push(tl)
    }

    box.onclick = function (e) {
      e.preventDefault()
      open()
    }
    // with a single box the intro plays on its own after a short pause
    autoTimer = setTimeout(open, replay ? 1600 : 2400)
  }

  // ------------------------------------------------------------------ fullscreen gallery (FullscreenGallery.vue)
  function initGallery () {
    var gallery = $('[data-gallery]')
    if (!gallery) return
    var gsap = window.gsap
    var wrapper = $('.swiper-wrapper', gallery)
    var prev = $('.swiper-prev-gallery', gallery)
    var next = $('.swiper-next-gallery', gallery)
    var swiper = null

    function close () {
      gsap.to(gallery, {
        opacity: 0,
        duration: TRANSITION,
        onComplete: function () {
          gallery.hidden = true
          if (swiper) { swiper.destroy(true, true); swiper = null }
        }
      })
    }

    $$('[data-fullscreen]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var images = readJSON(btn, 'data-fullscreen').filter(Boolean)
        if (!images.length) return
        wrapper.innerHTML = images.map(function (src) {
          return '<div class="swiper-slide image h-100 w-100 bg-center contain no-repeat" style="background-image: url(\'' + src + '\')"></div>'
        }).join('')
        var many = images.length > 1
        prev.style.display = next.style.display = many ? '' : 'none'
        gallery.hidden = false
        gsap.fromTo(gallery, { opacity: 0 }, { opacity: 1, duration: TRANSITION })
        swiper = new window.Swiper($('[data-gallery-swiper]', gallery), {
          loop: many,
          effect: 'fade',
          fadeEffect: { crossFade: true },
          navigation: { nextEl: next, prevEl: prev },
          pagination: many ? { el: $('.swiper-pagination', gallery), type: 'bullets' } : {}
        })
      })
    })
    $('[data-gallery-close]', gallery).addEventListener('click', close)
  }

  // ------------------------------------------------------------------ GDPR popup (gdprPopup.vue)
  function initGdpr () {
    var popup = $('[data-gdpr]')
    if (!popup) return
    var gsap = window.gsap
    document.addEventListener('click', function (e) {
      if (e.target.closest('[data-open-gdpr]')) {
        e.preventDefault()
        popup.hidden = false
        gsap.fromTo(popup, { opacity: 0 }, { opacity: 1, duration: TRANSITION })
      } else if (e.target.closest('[data-gdpr-close]')) {
        gsap.to(popup, { opacity: 0, duration: TRANSITION, onComplete: function () { popup.hidden = true } })
      }
    })
  }

  // ------------------------------------------------------------------ contact forms (FormComponent.vue + FormGenerator.vue)
  function initForms () {
    var msg = cfg.messages || {}
    var loadedAt = Date.now()
    $$('[data-contact-form]').forEach(function (form) {
      var holder = form.closest('.form-component')
      var thankYou = $('.thank-you', holder)
      var idle = $('[data-label-idle]', form)
      var sendingLabel = $('[data-label-sending]', form)
      var sending = false

      function fieldError (input) {
        var rules = input.getAttribute('data-validate') || ''
        var label = (input.getAttribute('data-label') || input.name).replace(/\*$/, '').toLowerCase()
        if (input.type === 'checkbox') return /required/.test(rules) && !input.checked ? msg.gdpr : ''
        var value = input.value.trim()
        if (/required/.test(rules) && !value) return (msg.required || '').replace('{field}', label)
        if (/email/.test(rules) && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return (msg.email || '').replace('{field}', label)
        return ''
      }

      function showError (input, text) {
        var help = input.closest('.input-holder, .check')
        help = help && $('.help', help)
        if (!help) return
        help.textContent = text
        help.hidden = !text
      }

      $$('input, textarea', form).forEach(function (input) {
        input.addEventListener('input', function () { showError(input, '') })
        input.addEventListener('change', function () { showError(input, '') })
      })

      // honeypot: invisible field that only bots fill in
      var trap = document.createElement('input')
      trap.type = 'text'
      trap.name = 'website'
      trap.tabIndex = -1
      trap.autocomplete = 'off'
      trap.setAttribute('aria-hidden', 'true')
      trap.style.cssText = 'position:absolute;left:-9999px;width:1px;height:1px;opacity:0'
      form.appendChild(trap)
      var sendError = document.createElement('p')
      sendError.className = 'small text-danger text-center mt-1'
      sendError.hidden = true
      form.appendChild(sendError)

      function setSending (s) {
        sending = s
        idle.hidden = s
        sendingLabel.hidden = !s
      }

      function done () {
        setTimeout(function () { setSending(false) }, 300)
        form.reset()
        form.parentNode.classList.add('fade-out')
        thankYou.classList.remove('fade-out', 'disabled')
      }

      $('[data-thank-you-back]', holder).addEventListener('click', function () {
        form.parentNode.classList.remove('fade-out')
        thankYou.classList.add('fade-out', 'disabled')
      })

      form.addEventListener('submit', function (e) {
        e.preventDefault()
        if (sending) return
        var ok = true
        $$('[data-validate]', form).forEach(function (input) {
          var err = fieldError(input)
          showError(input, err)
          if (err) ok = false
        })
        if (!ok) return

        var data = {}
        $$('input, textarea', form).forEach(function (input) {
          if (input.type === 'checkbox') data[input.name] = input.checked
          else data[input.name] = input.value.trim()
        })
        data.language = form.getAttribute('data-lang')
        data.page = location.href
        data.elapsed = Date.now() - loadedAt

        if (!cfg.formEndpoint) {
          var body = 'Ime: ' + (data.name || '') + '\nEmail: ' + (data.email || '') + '\nTelefon: ' + (data.phoneNumber || '') + '\n\n' + (data.bodyMessage || '')
          location.href = 'mailto:' + (cfg.formMailto || '') + '?subject=' + encodeURIComponent('West 65 Mall - kontakt') + '&body=' + encodeURIComponent(body)
          done()
          return
        }

        setSending(true)
        fetch(cfg.formEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data)
        }).then(function (res) {
          if (!res.ok) throw new Error(res.status)
          sendError.hidden = true
          done()
        }).catch(function () {
          sendError.textContent = msg.sendFailed || ''
          sendError.hidden = false
          setTimeout(function () { setSending(false) }, 300)
        })
      })
    })
  }

  // ------------------------------------------------------------------ share links (SocialSharing.vue)
  function initShare () {
    $$('[data-share]').forEach(function (holder) {
      var share = readJSON(holder, 'data-share')
      var u = encodeURIComponent(share.url)
      var t = encodeURIComponent(share.title)
      var links = {
        twitter: 'https://twitter.com/intent/tweet?text=' + t + '&url=' + u,
        facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + u,
        linkedin: 'https://www.linkedin.com/shareArticle?mini=true&url=' + u + '&title=' + t
      }
      $$('[data-network]', holder).forEach(function (el) {
        el.addEventListener('click', function () {
          window.open(links[el.getAttribute('data-network')], 'share', 'width=626,height=436,menubar=no,toolbar=no')
        })
      })
    })
  }

  // ------------------------------------------------------------------ map (GoogleMap.vue look, keyless)
  // MapLibre + OpenFreeMap vector tiles (no API key, no billing). The positron style is
  // recoloured to the old Google mapStyles (light grey land, white roads, grey water).
  var MAP_STYLE = 'https://tiles.openfreemap.org/styles/positron'
  function loadMapLibre (cb) {
    if (window.maplibregl) return cb()
    var css = document.createElement('link')
    css.rel = 'stylesheet'
    css.href = '/css/maplibre-gl.css'
    document.head.appendChild(css)
    var s = document.createElement('script')
    s.src = '/js/vendor/maplibre-gl.js'
    s.async = true
    s.onload = cb
    document.head.appendChild(s)
  }
  function greyStyle (map) {
    var paint = function (id, prop, value) { try { map.setPaintProperty(id, prop, value) } catch (e) {} }
    map.getStyle().layers.forEach(function (l) {
      var id = l.id
      if (l.type === 'background') paint(id, 'background-color', '#f5f5f5')
      else if (/water/.test(id) && l.type === 'fill') paint(id, 'fill-color', '#e9e9e9')
      else if (/park|landcover|landuse|wood|grass/.test(id) && l.type === 'fill') paint(id, 'fill-color', '#ededed')
      else if (/building/.test(id) && l.type === 'fill') paint(id, 'fill-color', '#eeeeee')
      else if (/highway|road|street|bridge|tunnel/.test(id) && l.type === 'line') paint(id, 'line-color', /casing/.test(id) ? '#efefef' : '#ffffff')
      else if (/rail/.test(id) && l.type === 'line') paint(id, 'line-color', '#e4e4e4')
      else if (l.type === 'symbol') {
        if (l.layout && l.layout['text-field']) {
          try { map.setLayoutProperty(id, 'text-field', ['coalesce', ['get', 'name:latin'], ['get', 'name']]) } catch (e) {}
        }
        paint(id, 'text-color', '#8a8a8a')
        paint(id, 'text-halo-color', '#ffffff')
      }
    })
  }
  function markerEl (url, w, h, title) {
    var el = document.createElement('img')
    el.src = url
    el.alt = title || ''
    el.style.width = w + 'px'
    el.style.height = h + 'px'
    return el
  }
  function initMaps () {
    var maps = $$('[data-map]')
    if (!maps.length) return
    loadMapLibre(function () {
      var ml = window.maplibregl
      maps.forEach(function (el) {
        var d = readJSON(el, 'data-map')
        var center = [d.center.lng, d.center.lat]
        var map = new ml.Map({
          container: el,
          style: MAP_STYLE,
          center: center,
          zoom: 14.5,
          minZoom: 4,
          maxZoom: 19,
          cooperativeGestures: true,
          attributionControl: { compact: true },
          locale: cfg.lang === 'sr' ? {
            'CooperativeGesturesHandler.WindowsHelpText': 'Koristite Ctrl + skrol za zumiranje mape',
            'CooperativeGesturesHandler.MacHelpText': 'Koristite ⌘ + skrol za zumiranje mape',
            'CooperativeGesturesHandler.MobileHelpText': 'Koristite dva prsta za pomeranje mape'
          } : undefined
        })
        map.addControl(new ml.NavigationControl({ showCompass: false }), 'top-right')
        map.addControl(new ml.ScaleControl(), 'bottom-left')
        map.on('style.load', function () { greyStyle(map) })
        ;(d.markers || []).forEach(function (m) {
          new ml.Marker({ element: markerEl(m.icon, 39, 39, m.title), anchor: 'bottom' })
            .setLngLat([m.position.lng, m.position.lat]).addTo(map)
        })
        var k = isMobile ? 2 : 1.3
        var main = markerEl(d.markerIcon, 57 / k, 75 / k, 'West 65 Mall')
        main.style.zIndex = 2
        new ml.Marker({ element: main, anchor: 'bottom' }).setLngLat(center).addTo(map)
      })
    })
  }

  // ------------------------------------------------------------------ resize
  function resize () {
    state.width = window.innerWidth
    state.height = window.innerHeight
    if (scrollbar) scrollbar.update()
    measureParallax()
    measureWaypoints()
    renderMouse()
  }

  // ------------------------------------------------------------------ boot
  function boot () {
    if (!window.gsap) return
    initScroll()
    initIntro()
    initNavigation()
    initLinks()
    initParallax()
    initMouseParallax()
    initWaypoints()
    initSwipers()
    initGallery()
    initGdpr()
    initForms()
    initShare()
    initMaps()
    reveal()

    var t
    window.addEventListener('resize', function () {
      clearTimeout(t)
      t = setTimeout(resize, 80)
    })
    window.addEventListener('orientationchange', resize)
    // images change the layout once they arrive
    window.addEventListener('load', resize)
    setTimeout(resize, 400)
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot)
  else boot()
})()
