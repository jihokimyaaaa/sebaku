(() => {
  'use strict';

  const CART_KEY = 'kongne-demo-cart-v1';

  const DEFAULT_CONTENT = {
    aboutIntro: '콩네상점은 학생들이 상품을 기획하고, 손으로 만들고, 판매와 홍보, 수익금 관리까지 경험하며 자립과 노동의 가치를 배우는 교육 프로그램입니다.',
    links: { school: '', instagram: '' },
    events: [],
    banners: [],
    orderEmailEnabled: false,
  };

  // Add verified school destinations here when they are provided.
  const SITE_CONFIG = {
    homeSlogan: '학생의 손으로 만들고, 배움의 가치를 나눕니다',
    links: {
      school: '',
      instagram: '',
    },
    event: {
      title: '꿈을꾸시게',
      description: '학생들이 주축이 되어 직접 만든 물품을 소개하고 공연과 배움을 나누는 축제형 마켓입니다. 행사 일정과 운영 내용은 해마다 달라질 수 있습니다.',
    },
    events: [
      { title: '꿈을꾸시게', label: '축제형 마켓', description: '학생들이 직접 만든 물품을 판매하고 공연을 나누는 학생 주도의 장터입니다. 수익은 주제학습여행을 포함한 배움의 재원으로 이어집니다.' },
      { title: '꿈백화점', label: '일일 카페 판매', description: '일일 카페에서 작업장 상품을 소개하고 판매를 경험합니다.' },
      { title: '교육공유회', label: '교육과정 나눔', description: '학교의 교육과정과 한 해의 진행 사항을 나누는 자리에서 작업장 상품을 소개합니다.' },
    ],
  };

  const workshops = [
    { id: 'sebaku', name: '세바쿠', title: '달콤한 배움을 굽는 곳', summary: '쿠키와 마카롱을 만들며 위생, 품질 관리와 생산 과정을 배워요.', art: 'cookie', theme: '#ba754e' },
    { id: 'farmer', name: '낭만농부', title: '자연과 함께 가꾸는 곳', summary: '농작물과 친환경 생활용품을 다루며 자연의 지혜와 협동 노동을 익혀요.', art: 'farm', theme: '#617d56' },
    { id: 'silso', name: '실소', title: '손끝으로 엮어내는 곳', summary: '마크라메 등 수공예 기법으로 생활 소품과 액세서리를 만들어요.', art: 'craft', theme: '#a58c74' },
  ];

  const workshopPhotos = new Map([
    ['cookie', { file: 'cookies.jpg', width: 1200, height: 1600, alt: '노릇하게 구운 쿠키' }],
    ['farm', { file: 'produce.jpg', width: 1600, height: 1200, alt: '접시에 담은 고추와 방울토마토' }],
    ['craft', { file: 'silso.jpg', width: 1200, height: 1600, alt: '푸른 실로 뜬 꽃 장식' }],
  ]);

  const icon = {
    basket: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9h18l-1.7 11H4.7L3 9Z"/><path d="m8 9 4-6 4 6M8 13v4m4-4v4m4-4v4"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>',
    left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg>',
    right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    menu: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>',
    plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>',
    minus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M5 12h14"/></svg>',
    leaf: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 4c-8 0-14 3-14 10a6 6 0 0 0 6 6c7 0 8-8 8-16Z"/><path d="M4 21c3-5 7-8 12-11"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.8 8.7c0 5.1-8.8 11-8.8 11s-8.8-5.9-8.8-11a4.6 4.6 0 0 1 8.8-1.8 4.6 4.6 0 0 1 8.8 1.8Z"/></svg>',
    hand: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 12V5.5a1.5 1.5 0 0 1 3 0V11 4.5a1.5 1.5 0 0 1 3 0V11 6a1.5 1.5 0 0 1 3 0v7l.5-2a1.6 1.6 0 0 1 3.1.8l-1.2 5.1A5 5 0 0 1 14.5 21H12a6 6 0 0 1-4.2-1.7L3.5 15a1.7 1.7 0 0 1 2.4-2.4L8 14.6"/></svg>',
    spark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 1.7 6.3L20 11l-6.3 1.7L12 19l-1.7-6.3L4 11l6.3-1.7L12 3Z"/><path d="m19 17 .7 2.3L22 20l-2.3.7L19 23l-.7-2.3L16 20l2.3-.7L19 17Z"/></svg>',
    up: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 14 6-6 6 6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>',
  };

  function logo() {
    return '<svg class="brand-mark" viewBox="0 0 120 72" role="img" aria-label="콩네상점 콩 캐릭터 로고"><path d="M8 42C20 17 90 9 112 38c-7 21-71 35-104 4Z" fill="#4b9070"/><ellipse cx="34" cy="31" rx="23" ry="22" fill="#70c66b"/><ellipse cx="63" cy="27" rx="25" ry="24" fill="#79ce72"/><ellipse cx="91" cy="33" rx="21" ry="20" fill="#6fbe63"/><g fill="#285c43"><circle cx="29" cy="29" r="1.8"/><circle cx="37" cy="29" r="1.8"/><path d="M31 35q2 3 4 0" fill="none" stroke="#285c43" stroke-width="1.4"/><circle cx="58" cy="25" r="1.8"/><circle cx="67" cy="25" r="1.8"/><path d="M60 32q2 3 4 0" fill="none" stroke="#285c43" stroke-width="1.4"/><circle cx="87" cy="31" r="1.7"/><circle cx="94" cy="31" r="1.7"/><path d="M88 37q2 3 4 0" fill="none" stroke="#285c43" stroke-width="1.4"/></g></svg>';
  }

  function illustration(kind, label = '') {
    const title = label ? `<title>${escapeHTML(label)}</title>` : '<title>작업장 상품 일러스트</title>';
    const shared = `role="img" aria-label="${escapeHTML(label || '콩네상점 예시 상품 일러스트')}" viewBox="0 0 520 420" preserveAspectRatio="xMidYMid slice"`;
    if (kind === 'cookie') return `<svg ${shared}>${title}<rect width="520" height="420" fill="#e5ddc9"/><circle cx="88" cy="65" r="84" fill="#f3ead4" opacity=".7"/><path d="M0 302q118-51 244 0t276 0v118H0Z" fill="#c7a77d"/><ellipse cx="273" cy="286" rx="166" ry="78" fill="#fff9ed"/><ellipse cx="273" cy="279" rx="142" ry="60" fill="#ead7b3"/><g fill="#bd8058" stroke="#9a603e" stroke-width="4"><circle cx="220" cy="266" r="40"/><circle cx="299" cy="245" r="41"/><circle cx="342" cy="300" r="39"/><circle cx="247" cy="318" r="38"/></g><g fill="#71472f"><circle cx="208" cy="256" r="5"/><circle cx="232" cy="271" r="5"/><circle cx="222" cy="284" r="4"/><circle cx="292" cy="234" r="5"/><circle cx="312" cy="255" r="4"/><circle cx="284" cy="260" r="5"/><circle cx="332" cy="291" r="5"/><circle cx="354" cy="308" r="4"/><circle cx="239" cy="310" r="5"/><circle cx="258" cy="326" r="4"/></g><path d="M67 364q45-24 92-4" stroke="#fff7e8" stroke-width="5" stroke-linecap="round" opacity=".7"/></svg>`;
    if (kind === 'farm') return `<svg ${shared}>${title}<rect width="520" height="420" fill="#dfe9cf"/><circle cx="393" cy="86" r="39" fill="#f0c979"/><path d="M0 223q134-85 272-21t248-18v236H0Z" fill="#93ad76"/><path d="M0 298q143-73 269-12t251-14v148H0Z" fill="#5e8052"/><path d="M0 350q156-62 270-13t250-8v91H0Z" fill="#416946"/><g><path d="M128 301v-79m0 33q-46-6-44-41 42 4 44 41Zm2 13q43-11 39-44-42 8-39 44Z" fill="#4c7949"/><path d="M240 296v-94m0 33q-44-10-38-43 39 8 38 43Zm1 15q43-6 42-39-40 4-42 39Z" fill="#547f45"/><path d="M356 308v-88m0 30q-44-8-42-42 39 6 42 42Zm2 14q43-8 41-41-40 6-41 41Z" fill="#477342"/></g><g><ellipse cx="175" cy="341" rx="28" ry="38" fill="#7ba34f"/><path d="M175 311v58m-13-38 26 18m-24 1 24-18" stroke="#c8df8f" stroke-width="4"/><ellipse cx="298" cy="354" rx="29" ry="39" fill="#cf7755"/><path d="M298 318v68m-13-43 26 17m-25 3 24-18" stroke="#f0b391" stroke-width="4"/></g><path d="M84 190q39-51 83-8m86-31q37-42 75-4" stroke="#fffdf0" stroke-width="6" stroke-linecap="round" fill="none" opacity=".8"/></svg>`;
    if (kind === 'craft') return `<svg ${shared}>${title}<rect width="520" height="420" fill="#e6ded2"/><rect x="94" y="37" width="332" height="322" rx="18" fill="#f3eee5"/><path d="M171 93h178" stroke="#906a4b" stroke-width="13" stroke-linecap="round"/><path d="M195 99v32m-28 1 29 106m0-106 25 106m-54-106 53 0m-53 0 38 53m15-53-38 53m65-84v32m-28 1 29 106m0-106 25 106m-54-106 53 0m-53 0 38 53m15-53-38 53m65-84v32m-28 1 29 106m0-106 25 106m-54-106 53 0m-53 0 38 53m15-53-38 53" fill="none" stroke="#b88c66" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><path d="M162 238h196m-176 5 35 59 35-59 35 59 35-59 35 59" fill="none" stroke="#b88c66" stroke-width="7" stroke-linejoin="round"/><path d="M195 303 260 369l65-66" fill="none" stroke="#b88c66" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle cx="125" cy="81" r="8" fill="#8a9c6c"/><circle cx="401" cy="313" r="9" fill="#d5a85d"/><path d="M126 344h-37m342-269h-25" stroke="#758d67" stroke-width="5" stroke-linecap="round"/></svg>`;
    if (kind === 'eco') return `<svg ${shared}>${title}<rect width="520" height="420" fill="#e8eddc"/><path d="M0 308q110-42 257 0t263-3v115H0Z" fill="#c7d1ad"/><rect x="90" y="168" width="145" height="155" rx="28" fill="#eddfbe"/><rect x="112" y="139" width="100" height="48" rx="14" fill="#b4825d"/><path d="M127 196h72m-60 17h48m-49 18h50" stroke="#b1825c" stroke-width="7" stroke-linecap="round"/><rect x="265" y="145" width="136" height="180" rx="28" fill="#fffdf5"/><rect x="285" y="123" width="96" height="42" rx="13" fill="#71986a"/><path d="M333 241c-30-4-47-24-47-49 30 2 46 17 47 49Zm5 6c5-33 27-49 54-45-4 31-25 46-54 45Z" fill="#78a56c"/><path d="M339 263v-26" stroke="#53764e" stroke-width="4" stroke-linecap="round"/><circle cx="432" cy="133" r="32" fill="#d1e0b9"/><path d="M431 152c-16-15-5-31 9-39 4 13 4 28-9 39Z" fill="#72956a"/></svg>`;
    return `<svg ${shared}>${title}<rect width="520" height="420" fill="#e9efdf"/><path d="M0 310q155-67 280 0t240 0v110H0Z" fill="#9cb47d"/><circle cx="260" cy="204" r="115" fill="#f7f1df"/><path d="M168 220q91-93 184 0" fill="none" stroke="#59805b" stroke-width="10" stroke-linecap="round"/><circle cx="220" cy="205" r="29" fill="#7fbe6b"/><circle cx="274" cy="184" r="33" fill="#72bd68"/><circle cx="320" cy="215" r="28" fill="#84c775"/><path d="M193 253q69 38 137 0" stroke="#b38357" stroke-width="12" stroke-linecap="round"/></svg>`;
  }

  function escapeHTML(value) {
    return String(value ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
  }

  function shopImage(kind, description = '', eager = false) {
    const photo = workshopPhotos.get(kind);
    if (!photo) return illustration(kind, description);
    return `<img class="shop-photo shop-photo-${kind}" src="images/${photo.file}" width="${photo.width}" height="${photo.height}" alt="${description ? escapeHTML(photo.alt) : ''}"${eager ? '' : ' loading="lazy"'} decoding="async">`;
  }

  function loadJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_) { return fallback; }
  }
  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (_) { /* private browsing can disable storage */ }
  }
  let products = [];
  const storedCart = loadJSON(CART_KEY, []);
  let cart = Array.isArray(storedCart) ? storedCart.filter((row) => (
    typeof row?.id === 'string' && Number.isInteger(row.qty) && row.qty > 0
  )) : [];

  const state = { slide: 0, search: '', category: 'all', sort: 'featured', detailQty: 1, menuOpen: false, openMenu: '', editingId: null, toastTimer: null, user: null, csrfToken: '', accountingDemo: false, content: DEFAULT_CONTENT, adminProducts: [], orders: [], orderFrom: '', orderTo: '', authMode: 'login', loading: true };
  const app = document.getElementById('app');
  let orderSubmission = null;
  let checkoutPending = false;
  let checkoutDraft = null;
  let checkoutError = '';
  let carouselTimer = 0;
  let carouselResumeAt = 0;
  let carouselPaused = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const CAROUSEL_INTERVAL = 3500;
  const CAROUSEL_MANUAL_RESUME = 7000;

  async function api(path, options = {}) {
    const headers = { ...(options.body ? { 'content-type': 'application/json' } : {}), ...(options.headers || {}) };
    if ((options.method && options.method !== 'GET' || path.startsWith('/api/admin/')) && state.csrfToken) headers['x-csrf-token'] = state.csrfToken;
    const response = await fetch(path, { credentials: 'same-origin', ...options, headers });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const error = new Error(data.error || '요청을 처리하지 못했습니다.');
      error.code = data.code;
      error.status = response.status;
      throw error;
    }
    return data;
  }

  async function refreshServerState() {
    const session = await api('/api/session');
    state.user = session.user;
    state.csrfToken = session.csrfToken;
    state.accountingDemo = session.accountingDemo === true;
    const [, contentData] = await Promise.all([refreshCatalog(), api('/api/content')]);
    state.content = { ...DEFAULT_CONTENT, ...contentData, links: contentData.links || DEFAULT_CONTENT.links };
    SITE_CONFIG.links = state.content.links;
    if (isAdmin()) {
      const [productData, orderData] = await Promise.all([
        api('/api/admin/products'), api('/api/admin/orders'),
      ]);
      state.adminProducts = productData.products;
      state.orders = orderData.orders;
    } else {
      state.adminProducts = [];
      state.orders = [];
      state.editingId = null;
    }
  }

  async function refreshCatalog() {
    const catalog = await api('/api/products');
    products = catalog.products;
  }

  function isAdmin() { return state.user?.role === 'admin' && !state.user.mustChangePassword; }
  function money(value) { return `${value.toLocaleString('ko-KR')}원`; }
  function findProduct(id) { return products.find((product) => product.id === id); }
  function productPrice(product) { return product.price == null ? '가격 미정' : money(product.price); }
  function productStatus(product) {
    if (product.price == null) return '판매 준비 중';
    if (product.stock == null) return '재고 확인 중';
    return product.stock > 0 ? '판매 중' : '품절';
  }
  function purchaseLimit(product) {
    if (product?.price == null || product.stock == null) return 0;
    return Math.min(product.stock, 999);
  }
  function cartCanOrder() {
    return cart.length > 0 && cart.every(({ id, qty }) => qty <= purchaseLimit(findProduct(id)));
  }
  function activeBanners() { return state.content.banners?.filter((banner) => banner.active !== false) || []; }
  function cartCount() { return cart.reduce((sum, item) => sum + item.qty, 0); }
  function cartSubtotal() {
    return cart.reduce((sum, item) => {
      const p = findProduct(item.id);
      return p?.price == null ? sum : sum + p.price * item.qty;
    }, 0);
  }
  function route() {
    const hash = location.hash.replace(/^#\/?/, '') || 'home';
    const [path, query = ''] = hash.split('?');
    const [page, ...rest] = path.split('/');
    try {
      return { page: page || 'home', id: decodeURIComponent(rest.join('/')), params: new URLSearchParams(query) };
    } catch {
      return { page: 'home', id: '', params: new URLSearchParams() };
    }
  }
  function navLink(href, label, key, active) {
    return `<a class="nav-button" href="${href}"${active === key ? ' aria-current="page"' : ''}>${label}</a>`;
  }

  function navDisclosure(key, label, links, active) {
    const open = state.openMenu === key;
    const contact = key === 'contact';
    return `<div class="nav-group${contact ? ' contact-menu' : ''}" data-nav-group="${key}">
      <button class="nav-button${contact ? ' contact-button' : ''}" type="button" data-action="toggle-subnav" data-menu="${key}"
        aria-controls="header-menu-${key}" aria-expanded="${open}"${active === key ? ' aria-current="page"' : ''}>${label}</button>
      <ul class="nav-dropdown" id="header-menu-${key}"${open ? '' : ' hidden'}>
        ${links.map((link) => `<li>${link}</li>`).join('')}
      </ul>
    </div>`;
  }

  function externalMenuLink(key, label) {
    const url = SITE_CONFIG.links[key];
    if (!String(url || '').toLowerCase().startsWith('https://')) {
      return `<span class="nav-unavailable" role="link" aria-disabled="true">${label}<small>주소 준비 중</small></span>`;
    }
    return `<a href="${escapeHTML(url)}" target="_blank" rel="noopener noreferrer">${label}</a>`;
  }

  function slideCTA(slide) {
    const label = escapeHTML(slide.cta);
    const url = slide.external ? SITE_CONFIG.links[slide.external] : slide.href;
    if (!url || !(slide.external ? /^https:\/\//i : /^#[A-Za-z0-9_/?=&%-]+$/).test(url)) {
      return `<button class="button button-light" type="button" disabled>${label}<small class="button-help">주소 준비 중</small></button>`;
    }
    const external = slide.external ? ' target="_blank" rel="noopener noreferrer"' : '';
    return `<a class="button button-light" href="${escapeHTML(url)}"${external}>${label}${icon.arrow}</a>`;
  }

  function header(active) {
    const aboutLinks = [
      '<a href="#about">소개 전체 보기</a>',
      ...workshops.map(({ id, name }) => `<a href="#about?workshop=${id}">${escapeHTML(name)}</a>`),
    ];
    const productLinks = [
      '<a href="#products">상품 전체 보기</a>',
      ...workshops.map(({ id, name }) => `<a href="#products?category=${id}">${escapeHTML(name)}</a>`),
    ];
    const contactLinks = [
      '<a href="#contact">문의 페이지 보기</a>',
      externalMenuLink('school', '학교 홈페이지'),
      '<a href="#news">새소식</a>',
    ];
    return `<a class="skip-link" href="#main-content">본문으로 건너뛰기</a>
      <div class="site-header-shell"><header class="site-header"><div class="header-inner">
        <a class="brand" href="#home" aria-label="콩네상점 홈으로">${logo()}</a>
        <nav class="main-nav${state.menuOpen ? ' is-open' : ''}" id="header-primary-nav" aria-label="주요 메뉴">
          ${navLink('#home', '홈', 'home', active)}
          ${navDisclosure('about', '소개', aboutLinks, active)}
          ${navDisclosure('products', '상품', productLinks, active)}
          ${isAdmin() ? navLink('#manage?tab=sales', '회계', 'accounting', active) : ''}
          ${state.user ? '<button class="nav-button mobile-logout" type="button" data-action="logout">로그아웃</button>' : ''}
        </nav>
        <div class="header-actions">
          <a class="icon-button" href="#cart" aria-label="장바구니, ${cartCount()}개 상품">${icon.basket}<span class="cart-count"${cartCount() ? '' : ' hidden'} aria-hidden="true">${cartCount()}</span></a>
          ${state.user ? `<a class="login-link" href="#account"${active === 'account' ? ' aria-current="page"' : ''}>마이페이지</a><button class="login-link logout-button" type="button" data-action="logout">로그아웃</button>` : '<a class="login-link" href="#login">로그인</a>'}
          ${navDisclosure('contact', '문의하기', contactLinks, active)}
          <button class="menu-toggle" type="button" data-action="toggle-menu" aria-label="메뉴 열기" aria-controls="header-primary-nav" aria-expanded="${state.menuOpen}">${state.menuOpen ? icon.close : icon.menu}</button>
        </div>
      </div></header></div>`;
  }

  function footer() {
    return `<footer class="site-footer"><div class="footer-inner">
      <div class="footer-top"><a class="footer-brand" href="#home">${logo()}<span><strong>콩네상점</strong><p>학생의 손으로 배우는 일의 가치</p></span></a>
        <nav class="footer-links" aria-label="하단 메뉴"><a href="#about">콩네상점 소개</a><a href="#products">상품 둘러보기</a><a href="#news">행사·새소식</a><a href="#contact">자주 묻는 질문</a>${state.user?.role === 'admin' ? '<a href="#manage">관리자</a>' : ''}</nav>
      </div>
      <p class="footer-note">콩네상점은 학생들이 기획하고 만들고 판매하며 자립과 협력의 가치를 배우는 교육 현장입니다.</p>
      <div class="footer-bottom"><p>${state.content.orderEmailEnabled ? '온라인 결제는 준비 중입니다.' : '주문은 테스트 모드로만 기록됩니다.'}</p><p>회원·주문 데이터는 이 프로젝트의 서버에 저장됩니다.</p></div>
    </div></footer><button class="back-to-top" type="button" data-action="top" aria-label="맨 위로">${icon.up}</button>`;
  }

  function productCard(p) {
    const canAdd = purchaseLimit(p) > 0;
    return `<article class="product-card">
      <a class="product-card-link" href="#product/${encodeURIComponent(p.id)}" aria-label="${escapeHTML(p.name)} 상세 보기, ${productPrice(p)}">
        <div class="product-card-media" aria-hidden="true">${shopImage(p.art)}</div>
        <div class="product-card-body photo-card-copy">
          <div class="product-meta"><span>${escapeHTML(p.categoryLabel)}</span><span>${productStatus(p)}</span></div>
          <h3>${escapeHTML(p.name)}</h3>
          ${p.short ? `<p class="product-desc">${escapeHTML(p.short)}</p>` : ''}
          <p class="product-card-price price">${productPrice(p)}</p>
        </div>
      </a>
      <button class="quick-add" type="button" data-action="add-cart" data-id="${escapeHTML(p.id)}" aria-label="${escapeHTML(p.name)} 장바구니에 담기" ${canAdd ? '' : 'disabled'}>${icon.plus}</button>
    </article>`;
  }
  function workshopTile(w) {
    return `<a class="workshop-card" style="--tile-bg:${w.theme}" href="#products?category=${w.id}">
      <div class="tile-art" aria-hidden="true">${shopImage(w.art)}</div>
      <div class="photo-card-copy workshop-card-copy"><h3>${escapeHTML(w.name)}</h3><p>${escapeHTML(w.title)}</p></div>
      <span class="tile-arrow" aria-hidden="true">${icon.arrow}</span>
    </a>`;
  }
  function homeSections() {
    return `<section class="section"><div class="container"><div class="section-heading"><h2>가치를 담은 상품들</h2></div><div class="workshop-grid">${workshops.map(workshopTile).join('')}</div></div></section>
    <section class="section section-soft"><div class="container"><div class="section-heading"><div><span class="eyebrow">from our hands</span><h2>작업장에서 온 상품</h2></div><a class="text-link" href="#products">상품 모두 보기 ${icon.arrow}</a></div><div class="product-grid">${products.slice(0, 4).map(productCard).join('')}</div></div></section>
    <section class="section"><div class="container story-band"><div class="story-copy"><span class="eyebrow">learning by doing</span><h2>일하며 배우고,<br>함께 성장해요</h2><p>콩네상점은 교실의 배움을 삶의 일로 이어가는 교육 현장입니다. 학생들은 계획하고, 만들고, 손님을 만나며 끝까지 책임지는 경험을 쌓습니다.</p><a class="text-link" href="#about">교육 이야기를 읽어보세요 ${icon.arrow}</a></div><div class="story-steps"><article class="step-card"><span class="step-number">01</span><h3>계획하고</h3><p>무엇을 만들지 함께 생각해요.</p></article><article class="step-card"><span class="step-number">02</span><h3>손으로 만들고</h3><p>재료와 과정을 익혀 완성해요.</p></article><article class="step-card"><span class="step-number">03</span><h3>손님을 만나고</h3><p>상품을 알리고 판매를 경험해요.</p></article><article class="step-card"><span class="step-number">04</span><h3>돌아보고 나누고</h3><p>수익과 과정을 함께 살펴요.</p></article></div></div></section>
    <section class="section section-soft"><div class="container"><div class="event-card"><div class="event-copy"><span class="eyebrow">school market</span><h2>꿈을꾸시게</h2><p>학생들이 직접 만든 물품과 공연으로 함께 어울리는 콩네상점의 연간 장터입니다. 운영 일정과 참여 안내는 학교의 최신 공지를 확인해 주세요.</p><a class="button button-dark button-small" href="#about">행사 이야기 보기 ${icon.arrow}</a></div><div class="event-visual">${illustration('farm', '함께 가꾸는 학교 장터')}</div></div></div></section>`;
  }

  function slideCopy(slide, backwards = false) {
    const { label, title, copy } = slide;
    return `<div class="hero-copy${backwards ? ' hero-copy-back' : ''}">
      <span class="hero-label">${escapeHTML(label)}</span><h2>${escapeHTML(title).replace(/\n/g, '<br>')}</h2>
      <p>${escapeHTML(copy)}</p><div class="hero-buttons">${slideCTA(slide)}</div>
    </div>`;
  }

  function home() {
    const heading = `<header class="home-heading"><h1>${escapeHTML(SITE_CONFIG.homeSlogan)}</h1></header>`;
    const slides = activeBanners();
    if (!slides.length) return heading + homeSections();
    state.slide %= slides.length;
    const controls = slides.length > 1 ? `
      <div class="hero-controls">
        <button class="hero-rotation" type="button" data-action="slide-toggle">${carouselPaused ? '배너 재생' : '배너 정지'}</button>
        <button class="hero-arrow hero-arrow-prev" type="button" data-action="slide-prev" aria-label="이전 배너">${icon.left}</button>
        <div class="hero-dots" role="group" aria-label="배너 선택">${slides.map((_, i) => `<button class="hero-dot" type="button" data-action="slide-to" data-index="${i}" aria-label="${i + 1}번 배너" aria-current="${state.slide === i}"></button>`).join('')}</div>
        <button class="hero-arrow hero-arrow-next" type="button" data-action="slide-next" aria-label="다음 배너">${icon.right}</button>
      </div>` : '';
    return `${heading}<section class="hero-wrap" aria-roledescription="캐러셀" aria-label="콩네상점 안내 배너">
      <div class="hero">${slideCopy(slides[state.slide])}</div>${controls}
      <div class="visually-hidden hero-announcement" aria-live="polite"></div>
    </section>${homeSections()}`;
  }

  function pageHero(title, description, crumb = title) {
    return `<section class="page-hero"><div class="container page-hero-inner"><div class="page-hero-copy"><span class="eyebrow">kongne market</span><h1 class="page-title">${title}</h1><p>${description}</p></div><div class="breadcrumb"><a href="#home">홈</a>${icon.right}<span>${crumb}</span></div></div></section>`;
  }

  function about() {
    return `${pageHero('콩네상점 소개', '일을 통해 자립의 힘을 기르고, 함께 만든 가치를 이웃과 나눕니다.')}
      <section class="section"><div class="container about-intro"><div><span class="eyebrow">learning through work</span><h2>삶에 필요한 힘을<br>직접 해보며 배웁니다</h2><p>${escapeHTML(state.content.aboutIntro || DEFAULT_CONTENT.aboutIntro)}</p><p>함께 일하고 서로의 생각을 나누는 과정에서 책임감과 협력, 문제를 해결하는 힘도 자라납니다.</p><a class="button button-dark button-small" href="#products">학생들의 상품 만나기 ${icon.arrow}</a></div><div class="about-illustration">${illustration('basket', '학생들이 함께 만든 상품을 나누는 모습')}</div></div></section>
      <section class="section section-soft"><div class="container"><div class="section-heading"><div><span class="eyebrow">student workshops</span><h2>세 가지 작업장</h2></div><p>학생들은 각자의 적성과 관심에 맞는 작업장에서 실제적인 활동을 펼칩니다.</p></div><div class="workshop-detail-grid">${workshops.map((w) => `<article class="workshop-detail" id="workshop-${w.id}"><div class="tile-art">${shopImage(w.art, `${w.name} 작업장`)}</div><div class="workshop-detail-body"><span class="eyebrow">${escapeHTML(w.name)}</span><h3>${escapeHTML(w.title)}</h3><p>${escapeHTML(w.summary)}</p><p class="tagline">${w.id === 'sebaku' ? '위생 · 품질 · 고객 응대' : w.id === 'silso' ? '기획 · 수공예 · 디자인' : '생태 감수성 · 협동 · 책임'}</p></div></article>`).join('')}</div></div></section>
      <section class="section"><div class="container"><div class="section-heading"><div><span class="eyebrow">what we learn</span><h2>일을 통해 배우는 가치</h2></div></div><div class="value-grid">
        <article class="value-card">${icon.hand}<h3>노동의 가치</h3><p>땀 흘려 일하고 완성하는 과정의 소중함을 경험해요.</p></article>
        <article class="value-card">${icon.leaf}<h3>자립과 책임</h3><p>시작부터 마무리까지 맡은 일을 스스로 책임져요.</p></article>
        <article class="value-card">${icon.spark}<h3>도전과 문제 해결</h3><p>실패와 시행착오도 다음 배움의 재료로 삼아요.</p></article>
        <article class="value-card">${icon.heart}<h3>공동체와 협력</h3><p>서로 소통하고 협력하며 건강한 관계를 맺어요.</p></article>
      </div></div></section>
      <section class="section section-soft"><div class="container"><div class="event-card"><div class="event-copy"><span class="eyebrow">annual event</span><h2>꿈을꾸시게</h2><p>학생들이 주축이 되어 직접 만든 물품을 소개하고 공연을 나누는 축제형 마켓입니다. 수익은 학생들의 배움과 주제학습여행을 위한 재원 마련에 보탬이 됩니다. 일정과 운영 내용은 해마다 달라질 수 있습니다.</p><a class="button button-outline button-small" href="#contact">행사 문의하기 ${icon.arrow}</a></div><div class="event-visual">${illustration('craft', '학생들이 만든 공예품')}</div></div></div></section>`;
  }

  function newsPage() {
    return `${pageHero('행사와 새소식', '콩네상점의 활동과 학교 장터 소식을 소개합니다.', '새소식')}
      <section class="section"><div class="container"><div class="news-event-grid">${(state.content.events?.length ? state.content.events : SITE_CONFIG.events).map((item) => `<article class="news-event"><span class="eyebrow">${escapeHTML(item.label)}</span><h2>${escapeHTML(item.title)}</h2><p>${escapeHTML(item.description)}</p></article>`).join('')}</div><div class="news-empty"><strong>일정 안내</strong><p>행사 날짜, 참여 방법, 쿠폰이나 판매 목표는 해마다 달라질 수 있습니다. 학교에서 확인한 최신 정보를 이 영역에 등록해 주세요.</p></div></div></section>`;
  }

  function productsPage() {
    const categories = [{ id: 'all', label: '전체 상품' }, ...workshops.map((w) => ({ id: w.id, label: w.name }))];
    return `${pageHero('상품 둘러보기', '세바쿠, 낭만농부, 실소의 상품을 만나보세요.')}
      <section class="page-section"><div class="container">
        ${isAdmin() ? `<div class="catalog-admin-link"><a class="button button-outline button-small" href="#manage?tab=products">상품 관리 ${icon.arrow}</a></div>` : ''}
        <div class="filter-bar"><div class="filter-chips" aria-label="작업장별 상품 필터">${categories.map((c) => `<button class="filter-chip" type="button" data-action="category" data-category="${c.id}" aria-pressed="${state.category === c.id}">${c.label}</button>`).join('')}</div><div class="catalog-controls"><label class="search-field">${icon.search}<span class="visually-hidden">상품 검색</span><input id="product-search" type="search" placeholder="상품 이름 검색" value="${escapeHTML(state.search)}" autocomplete="off"></label><label><span class="visually-hidden">상품 정렬</span><select class="select-field" id="product-sort"><option value="featured" ${state.sort === 'featured' ? 'selected' : ''}>추천순</option><option value="price-asc" ${state.sort === 'price-asc' ? 'selected' : ''}>가격 낮은순</option><option value="price-desc" ${state.sort === 'price-desc' ? 'selected' : ''}>가격 높은순</option></select></label></div></div>
        <p class="results-count" id="results-count"></p><div class="product-grid" id="catalog-grid"></div>
      </div></section>`;
  }

  function renderCatalogGrid() {
    const grid = document.getElementById('catalog-grid');
    const count = document.getElementById('results-count');
    if (!grid || !count) return;
    let list = products;
    if (state.category !== 'all') list = list.filter((p) => p.category === state.category);
    const q = state.search.trim().toLocaleLowerCase('ko-KR');
    if (q) list = list.filter((p) => `${p.name} ${p.short} ${p.categoryLabel}`.toLocaleLowerCase('ko-KR').includes(q));
    if (state.sort === 'price-asc' || state.sort === 'price-desc') {
      const direction = state.sort === 'price-asc' ? 1 : -1;
      list = [...list].sort((a, b) => {
        if (a.price == null) return b.price == null ? 0 : 1;
        if (b.price == null) return -1;
        return (a.price - b.price) * direction;
      });
    }
    count.textContent = `${list.length}개 상품`;
    grid.innerHTML = list.length ? list.map(productCard).join('') : `<div class="empty-state">${icon.search}<h3>상품을 찾지 못했어요</h3><p>검색어나 작업장 분류를 바꿔 다시 살펴보세요.</p><button class="button button-outline button-small" type="button" data-action="clear-filter">전체 상품 보기</button></div>`;
  }

  function productDetail(id) {
    const p = findProduct(id);
    if (!p) return `${pageHero('상품을 찾을 수 없습니다', '판매 중인 상품 목록에서 다시 골라주세요.')}<section class="section"><div class="container"><a class="button button-dark" href="#products">상품 목록으로 돌아가기</a></div></section>`;
    const canAdd = purchaseLimit(p) > 0;
    return `${pageHero('상품 이야기', `${escapeHTML(p.categoryLabel)} 작업장에서 준비한 상품을 살펴보세요.`, '상품 상세')}
      <section class="page-section"><div class="container detail-layout">
        <figure class="detail-visual">
          <div class="detail-art">${shopImage(p.art, `${p.name} 일러스트`, true)}</div>
          ${workshopPhotos.has(p.art) ? `<figcaption>${escapeHTML(p.categoryLabel)} 작업장 대표 사진</figcaption>` : ''}
        </figure>
        <div class="detail-info">
          <span class="eyebrow">${escapeHTML(p.categoryLabel)}</span><h1>${escapeHTML(p.name)}</h1>
          ${p.short ? `<p class="detail-short">${escapeHTML(p.short)}</p>` : ''}
          <div class="detail-price${p.price == null ? ' price-pending' : ''}">${productPrice(p)}</div>
          <div class="detail-facts">
            <div class="detail-fact"><strong>작업장</strong><span>${escapeHTML(p.categoryLabel)}</span></div>
            <div class="detail-fact"><strong>판매 상태</strong><span>${productStatus(p)}</span></div>
            ${p.stock == null ? '' : `<div class="detail-fact"><strong>재고</strong><span>${p.stock}개</span></div>`}
          </div>
          ${p.description ? `<p>${escapeHTML(p.description)}</p>` : ''}
          <div class="detail-actions">
            ${canAdd ? `<div class="quantity-control" aria-label="수량 선택"><button type="button" data-action="detail-qty" data-delta="-1" aria-label="수량 줄이기">${icon.minus}</button><span id="detail-qty">${state.detailQty}</span><button type="button" data-action="detail-qty" data-delta="1" aria-label="수량 늘리기">${icon.plus}</button></div>` : ''}
            <button class="button button-dark" type="button" data-action="add-cart" data-id="${escapeHTML(p.id)}" data-qty="detail" ${canAdd ? '' : 'disabled'}>장바구니 담기 ${icon.basket}</button>
          </div>
          ${p.story ? `<div class="story-note"><strong>작업장에서 배우는 이야기</strong>${escapeHTML(p.story)}</div>` : ''}
        </div>
      </div></section>`;
  }

  function cartPage() {
    if (!cart.length) return `${pageHero('장바구니', '담아둔 상품을 확인해 보세요.')}
      <section class="page-section"><div class="container"><div class="empty-state">${icon.basket}<h3>장바구니가 비어 있어요</h3><p>작업장에서 온 상품을 둘러보세요.</p><a class="button button-dark button-small" href="#products">상품 보러 가기 ${icon.arrow}</a></div></div></section>`;
    const canOrder = cartCanOrder();
    const rows = cart.map((item) => {
      const p = findProduct(item.id);
      if (!p) return `<article class="cart-item">
        <span class="cart-item-art">${illustration('basket')}</span>
        <div><h3>${escapeHTML(item.name || '판매 종료 상품')}</h3><p class="cart-item-note">현재 판매 목록에서 내려간 상품이에요.</p></div>
        <div class="cart-item-actions"><button type="button" class="remove-link" data-action="remove-cart" data-id="${escapeHTML(item.id)}">담기 취소</button></div>
      </article>`;
      const limit = purchaseLimit(p);
      const note = limit === 0 ? productStatus(p) : item.qty > limit ? `${limit}개까지 주문할 수 있습니다.` : '';
      return `<article class="cart-item">
        <a class="cart-item-art" href="#product/${encodeURIComponent(p.id)}" aria-label="${escapeHTML(p.name)} 상세 보기">${shopImage(p.art)}</a>
        <div><h3><a href="#product/${encodeURIComponent(p.id)}">${escapeHTML(p.name)}</a></h3><p>${escapeHTML(p.categoryLabel)}</p>
          <span class="price">${productPrice(p)}</span>${note ? `<p class="cart-item-note">${note}</p>` : ''}</div>
        <div class="cart-item-actions"><div class="quantity-control" aria-label="${escapeHTML(p.name)} 수량"><button type="button" data-action="cart-qty" data-id="${escapeHTML(p.id)}" data-delta="-1" aria-label="수량 줄이기">−</button><span>${item.qty}</span><button type="button" data-action="cart-qty" data-id="${escapeHTML(p.id)}" data-delta="1" aria-label="수량 늘리기" ${item.qty >= limit ? 'disabled' : ''}>+</button></div><button type="button" class="remove-link" data-action="remove-cart" data-id="${escapeHTML(p.id)}">담기 취소</button></div>
      </article>`;
    }).join('');
    return `${pageHero('장바구니', '상품과 수량을 확인하고 주문 요청 화면으로 이동할 수 있습니다.')}
      <section class="page-section"><div class="container cart-layout"><div class="cart-list">${rows}</div>
        <aside class="summary-card">
          <h2>주문 요약</h2><div class="summary-row"><span>담은 수량</span><span>${cartCount()}개</span></div>
          <div class="summary-total"><span>상품 합계</span><span>${canOrder ? money(cartSubtotal()) : '확인 필요'}</span></div>
          ${canOrder ? `<a class="button button-dark" href="#checkout">${state.content.orderEmailEnabled ? '주문서 작성' : '테스트 주문'}</a>` : '<p class="summary-note">주문할 수 없는 상품을 빼거나 수량을 조정해 주세요.</p>'}
        </aside>
      </div></section>`;
  }

  function checkoutPage() {
    if (!cartCanOrder()) return `${pageHero('주문 요청', '주문할 상품과 수량을 확인해 주세요.')}
      <section class="page-section"><div class="container"><div class="empty-state">${icon.basket}<h3>${cart.length ? '주문할 수 없는 상품이 있어요' : '주문할 상품이 없습니다'}</h3>
        ${checkoutError ? `<p role="alert">${escapeHTML(checkoutError)}</p>` : ''}
        <a class="button button-dark button-small" href="${cart.length ? '#cart' : '#products'}">${cart.length ? '장바구니 확인' : '상품 보러 가기'}</a>
      </div></div></section>`;
    const sendEmail = state.content.orderEmailEnabled;
    const lines = cart.map(({ id, qty }) => {
      const product = findProduct(id);
      return `<div class="summary-row"><span>${escapeHTML(product.name)} × ${qty}</span><span>${money(product.price * qty)}</span></div>`;
    }).join('');
    return `${pageHero(sendEmail ? '주문서' : '가상계좌 주문 테스트', '상품과 배송 주소를 확인해 주세요.')}
      <section class="page-section"><div class="container checkout-grid">
        <form class="form-card checkout-form" method="post" data-form="checkout" data-mode="${sendEmail ? 'email' : 'demo'}">
          <h2>배송 주소</h2>
          <p class="form-intro" id="shipping-help">${sendEmail ? '입력한 주소는 주문에 저장되며 콩네상점 운영자에게 주문 내역과 함께 전달됩니다.' : '예시 주소로 주문 화면을 확인할 수 있습니다. 입력한 주소는 저장되거나 전송되지 않습니다.'}</p>
          <div class="form-grid">
            <div class="form-field full"><label for="shipping-address">주소</label><input class="form-control" id="shipping-address" name="address" maxlength="180" autocomplete="${sendEmail ? 'shipping address-line1' : 'off'}" aria-describedby="shipping-help" value="${escapeHTML(checkoutDraft?.address)}" required></div>
            <div class="form-field full"><label for="shipping-detail">상세 주소 (선택)</label><input class="form-control" id="shipping-detail" name="addressDetail" maxlength="100" autocomplete="${sendEmail ? 'shipping address-line2' : 'off'}" value="${escapeHTML(checkoutDraft?.addressDetail)}" placeholder="동·호수 등"></div>
          </div>
          <div class="checkout-notice">${sendEmail ? '이 단계에서는 주문 요청만 접수합니다. 온라인 결제는 진행되지 않습니다.' : '테스트 주문입니다. 가상계좌는 발급되지 않으며 운영자에게 메일을 보내지 않습니다.'}</div>
          ${sendEmail ? '' : `<label class="check-label"><input type="checkbox" name="demoAck" required${checkoutDraft?.demoAck ? ' checked' : ''}><span>테스트 주문임을 확인했습니다.</span></label>`}
          <p class="form-error" tabindex="-1" role="alert">${escapeHTML(checkoutError)}</p>
          <button class="button button-dark" type="submit">${sendEmail ? '주문 요청 보내기' : '테스트 주문 기록'} ${icon.arrow}</button>
        </form>
        <aside class="summary-card"><h2>주문 상품</h2>${lines}<div class="summary-total"><span>상품 합계</span><span>${money(cartSubtotal())}</span></div></aside>
      </div></section>`;
  }

  const orderDate = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Seoul' });
  const orderDay = new Intl.DateTimeFormat('sv-SE', { dateStyle: 'short', timeZone: 'Asia/Seoul' });
  const paymentLabels = new Map([
    ['unpaid', '미결제'], ['paid', '결제 완료'], ['partially-refunded', '부분 환불'],
    ['refunded', '환불 완료'], ['test', '테스트 주문'], ['unverified', '결제 확인 필요'],
  ]);
  const fulfillmentLabels = new Map([
    ['requested', '접수됨'], ['preparing', '상품 준비 중'], ['completed', '처리 완료'],
    ['cancelled', '취소됨'], ['delivered', '배송 완료'], ['unrecorded', '처리 기록 없음'],
  ]);
  function orderStatus(order) { return fulfillmentLabels.get(order.fulfillmentState) || '처리 기록 없음'; }
  function orderLink(id, key) { return `#order/${encodeURIComponent(id)}${key ? `?key=${encodeURIComponent(key)}` : ''}`; }

  function transactionBadges(order) {
    return `<span class="transaction-label" data-state="${escapeHTML(order.paymentState)}">${paymentLabels.get(order.paymentState) || '결제 확인 필요'}</span>
      <span class="transaction-label" data-state="${escapeHTML(order.fulfillmentState)}">${fulfillmentLabels.get(order.fulfillmentState) || '처리 기록 없음'}</span>
      ${order.source === 'accounting-demo' ? '<span class="transaction-demo">데모</span>' : ''}`;
  }

  function transactionTable(orders, { member = false, empty }) {
    if (!orders.length) return `<p class="dashboard-empty">${empty}</p>`;
    const rows = orders.map((order) => {
      const first = order.lines[0]?.name || '상품 기록 없음';
      const summary = order.lines.length > 1 ? `${first} 외 ${order.lines.length - 1}종` : first;
      const timestamp = new Date(order.createdAt);
      const date = Number.isFinite(timestamp.getTime())
        ? `<time datetime="${escapeHTML(order.createdAt)}">${orderDate.format(timestamp)}</time>`
        : '날짜 기록 없음';
      const items = order.lines.map((line) => `<li>${escapeHTML(line.name)} × ${line.qty}</li>`).join('');
      return `<tr>
        <td>${escapeHTML(order.buyerName)}</td><td>${date}</td>
        <td><details class="transaction-detail"><summary>${escapeHTML(summary)}</summary>
          <p>주문 번호 ${escapeHTML(order.id)}</p><ul>${items}</ul>
          ${member ? `<a class="text-link" href="${orderLink(order.id)}">주문 상세 보기</a>` : ''}
        </details></td>
        <td class="transaction-amount">${money(order.total)}</td>
        <td><div class="transaction-status">${transactionBadges(order)}</div></td>
      </tr>`;
    }).join('');
    return `<p class="transaction-scroll-hint">표를 좌우로 이동해 금액과 상태를 확인하세요.</p>
    <div class="table-wrap transaction-table-wrap" tabindex="0" role="region" aria-label="${member ? '내 거래 내역' : '전체 거래 내역'}">
      <table class="data-table transaction-table">
        <thead><tr>${['성함', '날짜', '상품', '금액', '상태'].map((label) => `<th scope="col">${label}</th>`).join('')}</tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }

  function orderPage() {
    return `${pageHero('주문 확인', '주문 상품과 현재 처리 상태를 확인할 수 있어요.')}
      <section class="page-section"><div class="container"><div class="login-card order-result" id="receipt"><p role="status">주문을 확인하는 중입니다.</p></div></div></section>`;
  }

  async function loadReceipt(id, key) {
    const panel = document.getElementById('receipt');
    if (!panel) return;
    try {
      const { order } = await api('/api/orders/lookup', { method: 'POST', body: JSON.stringify({ id, key }) });
      if (!panel.isConnected) return;
      const lines = order.lines.map((line) => `<div class="summary-row"><span>${escapeHTML(line.name)} × ${line.qty}</span><span>${money(line.qty * line.unitPrice)}</span></div>`).join('');
      const message = order.source === 'accounting-demo' ? '회계 화면에서 확인할 수 있는 예시 거래입니다.'
        : order.source === 'demo' ? '테스트 주문이에요. 결제와 메일 발송은 진행되지 않았습니다.'
        : order.status === 'cancelled' ? '운영자가 이 주문 요청을 취소했습니다.'
        : order.source === 'email-order' ? order.emailStatus === 'sent'
          ? '운영자에게 주문 메일을 보냈습니다. 온라인 결제는 진행되지 않았습니다.'
          : '주문 요청은 저장되었습니다. 운영자가 메일 발송 상태를 확인할 수 있습니다.'
          : '';
      const saveLink = key ? `<div class="receipt-share">
        <label for="receipt-link">비회원 주문 조회 링크</label>
        <p class="form-help">나중에 확인하려면 링크를 저장해 주세요. 링크를 받은 사람에게도 주문 상품과 상태가 보입니다.</p>
        <input class="form-control" id="receipt-link" value="${escapeHTML(location.href)}" readonly>
        <button class="button button-outline button-small" type="button" data-action="copy-receipt">조회 링크 복사</button>
      </div>` : '<a class="button button-outline button-small" href="#account">내 거래 내역</a>';
      panel.innerHTML = `<div class="login-brand">${logo()}<h2>${orderStatus(order)}</h2><p>${escapeHTML(order.id)} · ${escapeHTML(orderDate.format(new Date(order.createdAt)))}</p></div>
        <div class="transaction-status">${transactionBadges(order)}</div>
        ${message ? `<p class="checkout-notice">${message}</p>` : ''}${lines}
        <div class="summary-total"><span>상품 합계</span><span>${money(order.total)}</span></div>
        ${saveLink}<a class="button button-dark" href="#products">상품 더 둘러보기</a>`;
    } catch (error) {
      if (!panel.isConnected) return;
      panel.innerHTML = `<h2>주문을 확인할 수 없어요</h2><p role="alert">${escapeHTML(error.message)}</p>
        <a class="button button-outline button-small" href="${state.user ? '#account' : '#login'}">${state.user ? '내 거래 내역' : '회원 로그인'}</a>`;
    }
  }

  function contactPage() {
    return `${pageHero('콩네상점 문의', '문의와 운영 안내를 한곳에 모았습니다. 실제 연락 정보는 학교에서 확인한 뒤 등록해 주세요.')}
      <section class="page-section"><div class="container contact-layout"><div><span class="eyebrow">help & information</span><h2 class="page-title" style="font-size:32px;margin-bottom:19px">자주 묻는 질문</h2><div class="faq-list"><article class="faq-item"><h3>콩네상점 상품은 누가 만드나요?</h3><p>샬롬자유학교 학생들이 작업장 활동을 통해 기획과 제작, 판매 과정에 참여합니다.</p></article><article class="faq-item"><h3>상품을 주문하면 어떻게 받나요?</h3><p>수령·배송 방식은 운영 안내가 확정되면 알려 드립니다.</p></article><article class="faq-item"><h3>가격과 재고는 어디서 확인하나요?</h3><p>상품 목록과 상세 화면에서 확인할 수 있어요. 가격이나 재고가 미정인 상품은 운영자가 정보를 등록한 뒤 담을 수 있습니다.</p></article></div></div><form class="form-card" data-form="contact"><h2>문의 양식 미리보기</h2><p class="form-intro">문의 전송은 아직 연결되지 않았습니다. 작성 내용은 저장되거나 전송되지 않습니다.</p><div class="form-grid"><div class="form-field"><label for="contact-name">이름</label><input class="form-control" id="contact-name" name="name" maxlength="40" placeholder="이름"></div><div class="form-field"><label for="contact-email">회신 받을 이메일</label><input class="form-control" id="contact-email" name="email" type="email" maxlength="100" placeholder="이메일"></div><div class="form-field full"><label for="contact-subject">문의 주제</label><select class="form-control" id="contact-subject" name="subject"><option>상품 문의</option><option>작업장 소개</option><option>행사 문의</option><option>기타</option></select></div><div class="form-field full"><label for="contact-message">문의 내용</label><textarea class="form-control" id="contact-message" name="message" maxlength="500" placeholder="문의 내용을 입력해 주세요"></textarea></div></div><button class="button button-dark" type="submit">전송 기능 안내 보기 ${icon.arrow}</button></form></div></section>`;
  }

  function loginPage() {
    if (state.user) return `${pageHero('로그인 상태', '현재 계정에 로그인되어 있습니다.')}
      <section class="page-section"><div class="container"><div class="login-card"><div class="login-brand">${logo()}<h1>${state.user.role === 'admin' ? '관리자' : '회원'} 계정</h1><p>${escapeHTML(state.user.username)}</p></div>${state.user.role === 'admin' ? '<a class="button button-dark" href="#manage">관리 화면 열기</a>' : '<a class="button button-dark" href="#products">상품 둘러보기</a>'}</div></div></section>`;
    return `${pageHero(state.authMode === 'signup' ? '회원가입' : '로그인', '회원 계정은 주문 확인과 구매 흐름에 사용됩니다.')}
      <section class="page-section"><div class="container"><form class="login-card" data-form="auth"><div class="login-brand">${logo()}<h1>${state.authMode === 'signup' ? '콩네상점 가입' : '어서 오세요'}</h1><p>일반 이용자 계정으로 안전하게 이용하세요.</p></div><div class="form-field"><label for="auth-username">아이디</label><input class="form-control" id="auth-username" name="username" required minlength="4" maxlength="24" pattern="[A-Za-z0-9_]+" autocomplete="username"></div><div class="form-field"><label for="auth-password">비밀번호</label><input class="form-control" id="auth-password" name="password" required ${state.authMode === 'signup' ? 'minlength="12"' : ''} maxlength="128" type="password" autocomplete="${state.authMode === 'signup' ? 'new-password' : 'current-password'}"><small class="form-help">회원가입은 12자 이상, 로그인은 기존 비밀번호를 입력하세요.</small></div><button class="button button-dark" type="submit">${state.authMode === 'signup' ? '회원가입' : '로그인'} ${icon.arrow}</button><p class="form-help" style="text-align:center;margin-top:17px">${state.authMode === 'signup' ? '이미 계정이 있나요? <button type="button" class="text-button" data-action="auth-mode" data-mode="login">로그인</button>' : '처음 방문하셨나요? <button type="button" class="text-button" data-action="auth-mode" data-mode="signup">회원가입</button>'}</p></form></div></section>`;
  }

  function changePasswordPage() {
    return `${pageHero('관리자 비밀번호 변경', '초기 접속 비밀번호를 바꾼 뒤 관리자 기능을 이용할 수 있습니다.')}
      <section class="page-section"><div class="container"><form class="login-card" data-form="change-password"><div class="login-brand">${logo()}<h1>새 비밀번호 설정</h1><p>12자 이상의 새 비밀번호를 사용해 주세요.</p></div><div class="form-field"><label for="current-password">현재 비밀번호</label><input class="form-control" id="current-password" name="currentPassword" type="password" autocomplete="current-password" required></div><div class="form-field"><label for="new-password">새 비밀번호</label><input class="form-control" id="new-password" name="newPassword" type="password" minlength="12" maxlength="128" autocomplete="new-password" required></div><button class="button button-dark" type="submit">비밀번호 변경 ${icon.arrow}</button></form></div></section>`;
  }

  function accountPage() {
    return `${pageHero('마이페이지', `${escapeHTML(state.user.username)} 님의 거래 내역을 확인할 수 있어요.`)}
      <section class="page-section"><div class="container"><div class="dashboard-panel">
        <div class="dashboard-panel-head"><h2>내 거래 내역</h2><a class="button button-outline button-small" href="#products">상품 둘러보기</a></div>
        <div id="order-history"><p role="status">거래 내역을 불러오는 중입니다.</p></div>
      </div></div></section>`;
  }

  async function loadOrderHistory() {
    const panel = document.getElementById('order-history');
    if (!panel) return;
    try {
      const { orders } = await api('/api/orders/mine');
      if (!panel.isConnected) return;
      panel.innerHTML = transactionTable(orders, { member: true, empty: '이 계정의 거래 내역이 없습니다.' });
    } catch (error) {
      if (panel.isConnected) panel.innerHTML = `<p role="alert">${escapeHTML(error.message)}</p>`;
    }
  }

  function productManagerPanel() {
    const listed = state.adminProducts.filter((product) => !product.archivedAt);
    const archived = state.adminProducts.filter((product) => product.archivedAt);
    const editing = listed.find((product) => product.id === state.editingId);
    const rows = listed.map((p) => `<tr>
      <td>${escapeHTML(p.name)}</td><td>${escapeHTML(p.categoryLabel)}</td>
      <td>${productPrice(p)}<br><span class="form-help">원가 ${p.costPrice == null ? '미입력' : money(p.costPrice)}</span></td>
      <td>${p.stock == null ? '확인 중' : `${p.stock}개`}</td><td>${p.active === false ? '목록 숨김' : productStatus(p)}</td>
      <td><div class="table-actions"><button type="button" data-action="edit-product" data-id="${escapeHTML(p.id)}" aria-label="${escapeHTML(p.name)} 편집">편집</button>
        <button type="button" data-action="archive-product" data-id="${escapeHTML(p.id)}" aria-label="${escapeHTML(p.name)} 제거">제거</button></div></td>
    </tr>`).join('');
    return `<section class="dashboard-panel">
      <div class="dashboard-panel-head"><h2>상품과 재고</h2><button class="button button-outline button-small" type="button" data-action="new-product">${icon.plus} 상품 추가</button></div>
      ${rows ? `<div class="table-wrap"><table class="data-table"><thead><tr><th scope="col">상품</th><th scope="col">작업장</th><th scope="col">판매가</th><th scope="col">재고</th><th scope="col">상태</th><th scope="col">관리</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="dashboard-empty">등록된 상품이 없습니다.</p>'}
      ${archived.length ? `<details class="archived-products"><summary>제거한 상품 ${archived.length}개</summary>
        ${archived.map((p) => `<div class="archived-product"><span>${escapeHTML(p.name)}</span><button class="button button-outline button-small" type="button" data-action="restore-product" data-id="${escapeHTML(p.id)}" aria-label="${escapeHTML(p.name)} 복구">복구</button></div>`).join('')}
      </details>` : ''}
      ${productEditor(editing)}
    </section>`;
  }

  function productEditor(product) {
    return `<form class="admin-form" id="product-editor" data-form="product">
      <h3 class="form-field full product-editor-heading">${product ? '상품 편집' : '새 상품 등록'}</h3>
      <input type="hidden" name="id" value="${escapeHTML(product?.id)}">
      ${product ? `<input type="hidden" name="previousStock" value="${product.stock ?? ''}">` : ''}
      <div class="form-field"><label for="admin-name">상품명</label><input class="form-control" id="admin-name" name="name" required maxlength="60" value="${escapeHTML(product?.name)}"></div>
      <div class="form-field"><label for="admin-category">작업장</label><select class="form-control" id="admin-category" name="category">${workshops.map((w) => `<option value="${w.id}" ${product?.category === w.id ? 'selected' : ''}>${w.name}</option>`).join('')}</select></div>
      <div class="form-field"><label for="admin-price">판매가 (원)</label><input class="form-control" id="admin-price" name="price" type="number" min="0" step="1" value="${product?.price ?? ''}" placeholder="미정이면 비워 두세요"></div>
      <div class="form-field"><label for="admin-stock">판매 가능 재고 (개)</label><input class="form-control" id="admin-stock" name="stock" type="number" min="0" step="1" value="${product?.stock ?? ''}" placeholder="확인 전이면 비워 두세요" aria-describedby="admin-stock-help"><small class="form-help" id="admin-stock-help">접수된 주문 수량을 뺀 재고를 입력하세요.</small></div>
      <div class="form-field"><label for="admin-cost">상품 원가 (원, 선택)</label><input class="form-control" id="admin-cost" name="costPrice" type="number" min="0" step="1" value="${product?.costPrice ?? ''}"></div>
      <div class="form-field full"><label for="admin-short">구성 또는 짧은 설명</label><input class="form-control" id="admin-short" name="short" maxlength="100" value="${escapeHTML(product?.short)}"></div>
      <div class="form-field full"><label for="admin-description">상품 설명</label><textarea class="form-control" id="admin-description" name="description" maxlength="500">${escapeHTML(product?.description)}</textarea></div>
      <div class="form-field full"><label for="admin-story">작업장 이야기</label><textarea class="form-control" id="admin-story" name="story" maxlength="300">${escapeHTML(product?.story)}</textarea></div>
      <label class="check-label form-field full product-visibility"><input type="checkbox" name="active" ${product?.active === false ? '' : 'checked'}>상품 목록에 표시</label>
      <div class="product-editor-actions form-field full">
        <button class="button button-dark button-small" type="submit">${product ? '수정 내용 저장' : '상품 등록'} ${icon.check}</button>
        ${product ? '<button class="button button-outline button-small" type="button" data-action="cancel-edit">편집 취소</button>' : ''}
      </div>
    </form>`;
  }

  function orderManagerPanel() {
    const filteredOrders = [...state.orders].filter((order) => {
      const day = orderDay.format(new Date(order.createdAt));
      return (!state.orderFrom || day >= state.orderFrom) && (!state.orderTo || day <= state.orderTo);
    }).reverse();
    const rows = filteredOrders.map((order) => {
      const hasMail = order.source === 'email-order';
      const mailStatus = order.emailStatus === 'sent' ? '메일 발송 완료' : order.emailStatus === 'failed' ? '메일 발송 실패' : '메일 발송 미확인';
      const canCancel = hasMail && ['requested', 'preparing'].includes(order.status);
      const button = (status, label) => `<button class="button button-outline button-small" type="button" data-action="order-status" data-id="${escapeHTML(order.id)}" data-status="${status}">${label}</button>`;
      const address = [order.shipping?.address, order.shipping?.detail].filter(Boolean).join(' ');
      return `<article class="order-row">
        <div><strong>${escapeHTML(order.id)}</strong><p>${escapeHTML(orderDate.format(new Date(order.createdAt)))} · ${order.lines.map((line) => `${escapeHTML(line.name)} × ${line.qty}`).join(', ')}</p>
          <p>상품 합계 ${money(order.total)}${hasMail ? ` · ${mailStatus} · 온라인 결제 없음` : ''}</p>
          ${address ? `<p>배송 주소 · ${escapeHTML(address)}</p>` : ''}
        </div>
        <div class="order-row-actions"><span class="order-status">${orderStatus(order)}</span>
          ${hasMail && order.status !== 'cancelled' && order.emailStatus !== 'sent' && state.content.orderEmailEnabled ? `<button class="button button-outline button-small" type="button" data-action="retry-order-email" data-id="${escapeHTML(order.id)}">메일 다시 보내기</button>` : ''}
          ${order.status === 'requested' && hasMail ? button('preparing', '상품 준비 시작') : ''}
          ${order.status === 'preparing' && hasMail ? button('completed', '처리 완료') : ''}
          ${canCancel ? button('cancelled', '주문 취소') : ''}
        </div>
      </article>`;
    }).join('');
    return `<section class="dashboard-panel"><div class="dashboard-panel-head"><h2>주문 기록</h2></div><div class="catalog-controls order-date-filter"><label>시작일<input class="form-control" type="date" id="order-from" value="${escapeHTML(state.orderFrom)}"></label><label>종료일<input class="form-control" type="date" id="order-to" value="${escapeHTML(state.orderTo)}"></label><button class="button button-outline button-small" type="button" data-action="apply-order-dates">기간 적용</button></div>${rows || '<div class="dashboard-empty">선택한 기간에 저장된 주문이 없습니다.</div>'}</section>`;
  }

  const accountingUrl = '#manage?tab=sales';
  const revenuePeriods = new Map([
    ['daily', { label: '일별', total: '오늘 합계', range: '최근 30일' }],
    ['monthly', { label: '월별', total: '이번 달 합계', range: '최근 12개월' }],
    ['yearly', { label: '연별', total: '올해 합계', range: '연도별 매출' }],
    ['cumulative', { label: '누적', total: '전체 합계', range: '월별 누적 매출' }],
  ]);
  function revenuePeriod(params) {
    const period = params.get('period');
    return revenuePeriods.has(period) ? period : 'daily';
  }

  function accountingPanel(params) {
    const showRevenue = params.get('view') === 'revenue';
    const period = revenuePeriod(params);
    const revenueUrl = `${accountingUrl}&amp;view=revenue`;
    const selectedStatus = params.get('status') || '';
    const options = (prefix, labels) => Array.from(labels, ([key, label]) => {
      const value = `${prefix}:${key}`;
      return `<option value="${value}"${selectedStatus === value ? ' selected' : ''}>${label}</option>`;
    }).join('');
    return `<section class="dashboard-panel accounting-panel">
      <nav class="accounting-switch" aria-label="회계 메뉴">
        <a href="${accountingUrl}"${!showRevenue ? ' aria-current="page"' : ''}>전체 거래 내역</a>
        <a href="${revenueUrl}"${showRevenue ? ' aria-current="page"' : ''}>수익 현황</a>
      </nav>
      ${showRevenue ? `<nav class="dashboard-tabs accounting-periods" aria-label="매출 집계 기간">
        ${Array.from(revenuePeriods, ([key, entry]) => `<a class="dashboard-tab" href="${revenueUrl}&amp;period=${key}"${period === key ? ' aria-current="page"' : ''}>${entry.label}</a>`).join('')}
      </nav>` : `<form class="transaction-filters" data-form="transaction-filter">
        <label>시작일<input class="form-control" name="from" type="date" value="${escapeHTML(params.get('from'))}"></label>
        <label>종료일<input class="form-control" name="to" type="date" value="${escapeHTML(params.get('to'))}"></label>
        <label>상태<select class="form-control" name="status"><option value="">전체 상태</option>
          <optgroup label="결제 상태">${options('payment', paymentLabels)}</optgroup>
          <optgroup label="처리 상태">${options('order', fulfillmentLabels)}</optgroup>
        </select></label>
        <div class="transaction-filter-actions"><button class="button button-dark button-small" type="submit">필터 적용</button>
          ${params.has('from') || params.has('to') || params.has('status') ? `<a class="text-link" href="${accountingUrl}">초기화</a>` : ''}
        </div>
      </form>`}
      <div id="accounting-results"><p role="status">${showRevenue ? '매출' : '거래 내역'}을 불러오는 중입니다.</p></div>
    </section>`;
  }

  function revenueChart(points, period) {
    const amounts = points.map((point) => point.amount);
    const minimum = Math.min(0, ...amounts);
    const maximum = Math.max(0, ...amounts);
    const top = maximum || (minimum === 0 ? 1 : 0);
    const position = (value) => (top - value) / (top - minimum) * 100;
    const markers = [...new Set([maximum, minimum, 0])];
    const bars = points.map(({ key, amount }, index) => {
      const start = position(Math.max(0, amount));
      const end = position(Math.min(0, amount));
      const label = period === 'daily' ? key.slice(5).replace('-', '/') : key;
      return `<button type="button" class="sales-bar" data-action="select-sales-bar" data-key="${key}" data-amount="${money(amount)}"
        aria-pressed="${index === points.length - 1}" aria-label="${key} ${money(amount)}">
          <span class="sales-figure${amount < 0 ? ' sales-negative' : ''}" style="--bar-start:${start}%;--bar-height:${end - start}%" aria-hidden="true"></span>
          <span class="sales-x-label" aria-hidden="true">${label}</span>
      </button>`;
    }).join('');
    const last = points.at(-1);
    return `<div class="sales-chart" role="group" aria-label="${revenuePeriods.get(period).label} 매출 막대그래프">
      <div class="sales-axis" aria-hidden="true">${markers.map((value) => `<span style="--tick:${position(value)}%">${money(value)}</span>`).join('')}</div>
      <div class="sales-scroll" tabindex="0" role="region" aria-label="기간별 막대그래프">
        <div class="sales-bars" style="--bar-count:${points.length};--bar-width:${period === 'daily' ? '34px' : '68px'}">
          <div class="sales-guides" aria-hidden="true">${markers.map((value) => `<span class="${value === 0 ? 'sales-baseline' : ''}" style="--tick:${position(value)}%"></span>`).join('')}</div>
          ${bars}
        </div>
      </div>
    </div>
    <output class="sales-selection" aria-live="polite">${last.key} · ${money(last.amount)}</output>`;
  }

  function revenueSummary(report, period) {
    const info = revenuePeriods.get(period);
    const { total, points } = report.periods[period];
    return `<div class="sales-summary">
      <div><p>${info.total}</p><strong>${money(total)}</strong></div>
      <div><h2>매출(환불 반영)</h2><p>${info.range} · 한국 시간 · 원화</p></div>
    </div>
    ${report.paidOrderCount ? revenueChart(points, period) : '<p class="dashboard-empty sales-empty">확정된 매출이 없습니다.</p>'}
    <dl class="sales-profit">
      <div><dt>총이익 · 전체</dt><dd>${report.grossProfit == null ? '계산 불가' : money(report.grossProfit)}</dd></div>
      <div><dt>순이익 · 전체</dt><dd>${report.netProfit == null ? '계산 불가' : money(report.netProfit)}</dd></div>
    </dl>`;
  }

  function revealSelectedSalesBar() {
    const chart = document.querySelector('.sales-scroll');
    const selected = chart?.querySelector('.sales-bar[aria-pressed="true"]');
    if (!selected) return;
    const viewport = chart.getBoundingClientRect();
    const bar = selected.getBoundingClientRect();
    if (bar.right > viewport.right) chart.scrollLeft += Math.ceil(bar.right - viewport.right);
    else if (bar.left < viewport.left) chart.scrollLeft -= Math.ceil(viewport.left - bar.left);
  }

  async function loadAccounting(params) {
    const panel = document.getElementById('accounting-results');
    if (!panel) return;
    try {
      if (params.get('view') === 'revenue') {
        const report = await api('/api/admin/sales');
        if (!panel.isConnected) return;
        panel.innerHTML = revenueSummary(report, revenuePeriod(params));
        revealSelectedSalesBar();
      } else {
        const query = new URLSearchParams();
        for (const key of ['from', 'to', 'status']) {
          if (params.has(key)) query.set(key, params.get(key));
        }
        const { orders } = await api(`/api/admin/transactions?${query}`);
        if (panel.isConnected) panel.innerHTML = transactionTable(orders, { empty: '조건에 해당하는 거래 내역이 없습니다.' });
      }
    } catch (error) {
      if (panel.isConnected) panel.innerHTML = `<p class="form-error" role="alert">${escapeHTML(error.message)}</p>`;
    }
  }

  function contentManagerPanel() {
    const banners = state.content.banners || [];
    return `<section class="dashboard-panel"><div class="dashboard-panel-head"><h2>소개글과 배너 관리</h2><span class="sample-pill">변경 이력 저장</span></div><form class="admin-form content-editor" data-form="content"><div class="form-field full"><label for="about-intro">콩네상점 소개글</label><textarea class="form-control" id="about-intro" name="aboutIntro" maxlength="2000" required>${escapeHTML(state.content.aboutIntro || '')}</textarea></div>${banners.map((banner, index) => `<fieldset class="banner-edit"><legend>배너 ${index + 1}</legend><label>분류<input class="form-control" name="banner-label-${index}" maxlength="80" required value="${escapeHTML(banner.label)}"></label><label>제목<input class="form-control" name="banner-title-${index}" maxlength="160" required value="${escapeHTML(banner.title)}"></label><label>설명<textarea class="form-control" name="banner-copy-${index}" maxlength="300" required>${escapeHTML(banner.copy)}</textarea></label><label>버튼 문구<input class="form-control" name="banner-cta-${index}" maxlength="40" required value="${escapeHTML(banner.cta)}"></label><label>내부 경로<input class="form-control" name="banner-href-${index}" maxlength="300" value="${escapeHTML(banner.href || '')}" placeholder="#about 또는 비움"></label><label>외부 링크<select class="form-control" name="banner-external-${index}"><option value="" ${!banner.external ? 'selected' : ''}>사용 안 함</option><option value="school" ${banner.external === 'school' ? 'selected' : ''}>학교 홈페이지</option><option value="instagram" ${banner.external === 'instagram' ? 'selected' : ''}>인스타그램</option></select></label><label>표시 순서<input class="form-control" name="banner-order-${index}" type="number" min="0" max="4" value="${Number(banner.order ?? index)}"></label><label><span>배너 표시</span><input name="banner-active-${index}" type="checkbox" ${banner.active === false ? '' : 'checked'}></label></fieldset>`).join('')}<fieldset class="banner-edit"><legend>외부 주소</legend><label>학교 홈페이지 HTTPS URL<input class="form-control" name="schoolUrl" type="url" value="${escapeHTML(state.content.links?.school || '')}" placeholder="설정하지 않으면 비활성"></label><label>인스타그램 HTTPS URL<input class="form-control" name="instagramUrl" type="url" value="${escapeHTML(state.content.links?.instagram || '')}" placeholder="설정하지 않으면 비활성"></label></fieldset><button class="button button-dark button-small" type="submit">소개와 배너 저장 ${icon.check}</button></form></section>`;
  }

  function managePage(params) {
    if (!state.user || state.user.role !== 'admin') return `${pageHero('관리자 전용', '로그인한 관리자만 판매와 콘텐츠 관리 기능을 이용할 수 있습니다.')}
      <section class="page-section"><div class="container"><div class="login-card"><p>관리자 로그인이 필요합니다.</p><a class="button button-dark" href="#login">로그인</a></div></div></section>`;
    if (state.user.mustChangePassword) return changePasswordPage();
    const tabs = ['products', 'orders', 'sales', 'content'];
    const tab = params.get('tab');
    const active = tabs.includes(tab) ? tab : 'products';
    const labels = { products: '상품 관리', orders: '주문 내역', sales: '회계', content: '소개·배너 관리' };
    const panel = active === 'products' ? productManagerPanel() : active === 'orders' ? orderManagerPanel() : active === 'content' ? contentManagerPanel() : accountingPanel(params);
    return `${pageHero('콩네상점 관리자', '상품과 콘텐츠를 관리하고 주문·판매 상태를 확인합니다.')}
      <section class="page-section"><div class="container"><nav class="dashboard-tabs" aria-label="관리자 메뉴">${tabs.map((key) => `<a class="dashboard-tab" href="#manage?tab=${key}"${active === key ? ' aria-current="page"' : ''}>${labels[key]}</a>`).join('')}</nav>${panel}</div></section>`;
  }

  function render() {
    if (state.loading) return;
    if (!location.hash) history.replaceState(null, '', '#home');
    const r = route();
    state.menuOpen = false;
    state.openMenu = '';
    let page = '';
    let active = r.page;
    if (r.page === 'home') page = home();
    else if (r.page === 'about') page = about();
    else if (r.page === 'products') {
      active = 'products';
      const requestedCategory = r.params.get('category');
      state.category = workshops.some((w) => w.id === requestedCategory) ? requestedCategory : 'all';
      state.search = r.params.get('q') || '';
      page = productsPage();
    }
    else if (r.page === 'product') { active = 'products'; state.detailQty = 1; page = productDetail(r.id); }
    else if (r.page === 'cart') page = cartPage();
    else if (r.page === 'checkout') page = checkoutPage();
    else if (r.page === 'order' || r.page === 'order-complete') page = orderPage();
    else if (r.page === 'contact') page = contactPage();
    else if (r.page === 'news') { active = 'contact'; page = newsPage(); }
    else if (r.page === 'login') page = loginPage();
    else if (r.page === 'account') page = state.user ? accountPage() : loginPage();
    else if (r.page === 'manage') {
      if (r.params.get('tab') === 'sales') active = 'accounting';
      page = managePage(r.params);
    }
    else { location.hash = '#home'; return; }
    const demoBanner = state.accountingDemo ? '<div class="demo-bar"><strong>회계 데모</strong><span>예시 거래가 표시됩니다.</span></div>' : '';
    app.innerHTML = `${header(active)}<main class="site-main" id="main-content" tabindex="-1">${demoBanner}${page}</main>${footer()}<div class="toast" id="toast" role="status" aria-live="polite"></div>`;
    if (r.page === 'products') renderCatalogGrid();
    if (r.page === 'order' || r.page === 'order-complete') loadReceipt(r.id, r.params.get('key'));
    if (r.page === 'account' && state.user) loadOrderHistory();
    if (active === 'accounting' && isAdmin()) loadAccounting(r.params);
    scheduleCarousel();
    window.scrollTo(0, 0);
    if (r.page === 'about' && r.params.has('workshop')) {
      requestAnimationFrame(() => document.getElementById(`workshop-${r.params.get('workshop')}`)?.scrollIntoView({ block: 'center' }));
    }
  }

  function setOpenMenu(key) {
    state.openMenu = key;
    document.querySelectorAll('[data-action="toggle-subnav"]').forEach((button) => {
      const expanded = key === button.dataset.menu;
      button.setAttribute('aria-expanded', String(expanded));
      document.getElementById(button.getAttribute('aria-controls')).hidden = !expanded;
    });
  }

  function setMobileMenu(open) {
    state.menuOpen = open;
    document.getElementById('header-primary-nav')?.classList.toggle('is-open', open);
    const toggle = document.querySelector('.menu-toggle');
    if (!toggle) return;
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? '메뉴 닫기' : '메뉴 열기');
    toggle.innerHTML = open ? icon.close : icon.menu;
  }

  function dismissMenusOutside(target) {
    if (!(target instanceof Element)) return;
    if (state.openMenu && target.closest('[data-nav-group]')?.dataset.navGroup !== state.openMenu) setOpenMenu('');
    if (state.menuOpen && !target.closest('.main-nav, .menu-toggle')) setMobileMenu(false);
  }

  function toast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message; el.classList.add('is-visible');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => el.classList.remove('is-visible'), 2600);
  }

  function scheduleCarousel() {
    window.clearTimeout(carouselTimer);
    if (carouselPaused || document.hidden || route().page !== 'home' || activeBanners().length < 2
        || document.querySelector('.hero-copy:focus-within')) return;
    const delay = carouselResumeAt ? Math.max(0, carouselResumeAt - Date.now()) : CAROUSEL_INTERVAL;
    carouselTimer = window.setTimeout(() => {
      carouselResumeAt = 0;
      moveSlide(state.slide + 1);
    }, delay);
  }

  function moveSlide(index, manual = false) {
    const slides = activeBanners();
    const hero = document.querySelector('.hero-wrap');
    const oldCopy = hero?.querySelector('.hero-copy');
    if (!oldCopy || slides.length < 2) return;
    const next = (index + slides.length) % slides.length;
    if (next !== state.slide) {
      const restoreFocus = oldCopy.contains(document.activeElement);
      oldCopy.insertAdjacentHTML('afterend', slideCopy(slides[next], index < state.slide));
      oldCopy.remove();
      state.slide = next;
      hero.querySelectorAll('.hero-dot').forEach((dot) => dot.setAttribute('aria-current', String(Number(dot.dataset.index) === next)));
      if (restoreFocus) {
        const focusTarget = hero.querySelector('.hero-copy a') || hero.querySelector('.hero-arrow-next');
        focusTarget?.focus({ preventScroll: true });
      }
    }
    if (manual) {
      carouselResumeAt = Date.now() + CAROUSEL_MANUAL_RESUME;
      hero.querySelector('.hero-announcement').textContent = `${next + 1}번 배너. ${slides[next].label}`;
    }
    scheduleCarousel();
  }

  document.addEventListener('focusin', (event) => {
    dismissMenusOutside(event.target);
    if (event.target.closest('.hero-copy')) scheduleCarousel();
  });
  document.addEventListener('focusout', (event) => {
    if (event.target.closest('.hero-copy')) window.setTimeout(scheduleCarousel, 0);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (state.openMenu) {
        const trigger = document.querySelector('[data-action="toggle-subnav"][aria-expanded="true"]');
        trigger?.focus({ preventScroll: true });
        setOpenMenu('');
        event.preventDefault();
      } else if (state.menuOpen) {
        document.querySelector('.menu-toggle')?.focus({ preventScroll: true });
        setMobileMenu(false);
        event.preventDefault();
      }
    }
    if (route().page === 'home' && event.target.closest('.hero-wrap') && ['ArrowLeft', 'ArrowRight'].includes(event.key)) {
      event.preventDefault();
      moveSlide(state.slide + (event.key === 'ArrowRight' ? 1 : -1), true);
    }
  });

  function addToCart(id, quantity = 1) {
    const p = findProduct(id);
    if (!p) { toast('현재 판매 목록에 없는 상품입니다.'); return; }
    const limit = purchaseLimit(p);
    if (!limit) { toast(productStatus(p)); return; }
    const current = cart.find((item) => item.id === id);
    const nextQty = (current?.qty || 0) + quantity;
    if (nextQty > limit) { toast(`${limit}개까지 담을 수 있어요.`); return; }
    if (current) current.qty = nextQty; else cart.push({ id, name: p.name, qty: quantity });
    saveJSON(CART_KEY, cart);
    const basket = document.querySelector('.header-actions [href="#cart"]');
    const count = cartCount();
    basket?.setAttribute('aria-label', `장바구니, ${count}개 상품`);
    const badge = basket?.querySelector('.cart-count');
    if (badge) { badge.textContent = count; badge.hidden = count === 0; }
    toast('장바구니에 담았어요.');
  }

  function updateCartQty(id, delta) {
    const item = cart.find((row) => row.id === id);
    const p = findProduct(id);
    if (!item || !p) return;
    const limit = purchaseLimit(p);
    const next = item.qty + delta;
    if (next < 1) cart = cart.filter((row) => row.id !== id);
    else if (delta < 0 || next <= limit) item.qty = next;
    else { toast(limit ? `${limit}개까지 담을 수 있어요.` : productStatus(p)); return; }
    saveJSON(CART_KEY, cart); render();
  }

  function focusProductEditor(id = null) {
    state.editingId = id;
    render();
    document.getElementById('admin-name')?.focus({ preventScroll: true });
    document.getElementById('product-editor')?.scrollIntoView({ block: 'start' });
  }

  async function withBusyButton(button, action) {
    if (!button || button.disabled) return;
    button.disabled = true;
    try {
      await action();
    } catch (error) {
      toast(error.message);
    } finally {
      button.disabled = false;
    }
  }

  document.addEventListener('click', async (event) => {
    dismissMenusOutside(event.target);
    if (event.target.closest('.skip-link')) {
      event.preventDefault();
      document.getElementById('main-content')?.focus();
      return;
    }
    if (event.target.closest('.main-nav a, .contact-menu a')) {
      setOpenMenu('');
      setMobileMenu(false);
    }
    const control = event.target.closest('[data-action]');
    if (!control) return;
    const action = control.dataset.action;
    if (action === 'toggle-subnav') {
      const key = control.dataset.menu;
      setOpenMenu(state.openMenu === key ? '' : key);
      return;
    }
    if (action === 'select-sales-bar') {
      const chart = control.closest('.sales-chart');
      chart.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
      control.setAttribute('aria-pressed', 'true');
      chart.nextElementSibling.textContent = `${control.dataset.key} · ${control.dataset.amount}`;
      return;
    }
    if (action === 'copy-receipt') {
      const link = document.getElementById('receipt-link');
      try {
        await navigator.clipboard.writeText(link.value);
        toast('조회 링크를 복사했어요.');
      } catch {
        link.focus();
        link.select();
        toast('선택된 링크를 복사해 주세요.');
      }
      return;
    }
    if (action === 'logout') {
      api('/api/auth/logout', { method: 'POST' }).then(async () => {
        orderSubmission = null;
        state.user = null; state.csrfToken = ''; await refreshServerState(); location.hash = '#home'; render(); toast('로그아웃했습니다.');
      }).catch((error) => toast(error.message));
      return;
    }
    if (action === 'auth-mode') { state.authMode = control.dataset.mode === 'signup' ? 'signup' : 'login'; render(); return; }
    if (action === 'toggle-menu') {
      setOpenMenu('');
      setMobileMenu(!state.menuOpen);
      if (state.menuOpen && event.detail === 0) document.querySelector('.main-nav > a')?.focus();
    } else if (action === 'slide-toggle') {
      carouselPaused = !carouselPaused;
      carouselResumeAt = 0;
      control.textContent = carouselPaused ? '배너 재생' : '배너 정지';
      scheduleCarousel();
    } else if (action === 'slide-next' || action === 'slide-prev' || action === 'slide-to') {
      const index = action === 'slide-to' ? Number(control.dataset.index) : state.slide + (action === 'slide-next' ? 1 : -1);
      moveSlide(index, true);
    } else if (action === 'add-cart') {
      const qty = control.dataset.qty === 'detail' ? state.detailQty : 1;
      addToCart(control.dataset.id, qty);
    } else if (action === 'category') {
      state.category = control.dataset.category; renderCatalogGrid();
      document.querySelectorAll('.filter-chip').forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.category === state.category)));
    } else if (action === 'clear-filter') {
      state.category = 'all'; state.search = '';
      const input = document.getElementById('product-search'); if (input) input.value = '';
      renderCatalogGrid(); document.querySelectorAll('.filter-chip').forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.category === 'all')));
    } else if (action === 'cart-qty') updateCartQty(control.dataset.id, Number(control.dataset.delta));
    else if (action === 'remove-cart') { cart = cart.filter((item) => item.id !== control.dataset.id); saveJSON(CART_KEY, cart); render(); toast('상품을 장바구니에서 뺐어요.'); }
    else if (action === 'detail-qty') {
      const limit = purchaseLimit(findProduct(route().id));
      if (!limit) return;
      state.detailQty = Math.max(1, Math.min(limit, state.detailQty + Number(control.dataset.delta)));
      const value = document.getElementById('detail-qty'); if (value) value.textContent = state.detailQty;
    } else if (action === 'top') window.scrollTo({ top: 0, behavior: 'smooth' });
    else if (action === 'apply-order-dates') {
      state.orderFrom = document.getElementById('order-from')?.value || '';
      state.orderTo = document.getElementById('order-to')?.value || '';
      render();
    }
    else if (action === 'new-product' || action === 'cancel-edit') { focusProductEditor(); }
    else if (action === 'edit-product') { focusProductEditor(control.dataset.id); }
    else if (action === 'archive-product' || action === 'restore-product') {
      const restore = action === 'restore-product';
      const path = `/api/admin/products/${encodeURIComponent(control.dataset.id)}${restore ? '/restore' : ''}`;
      await withBusyButton(control, async () => {
        await api(path, { method: restore ? 'POST' : 'DELETE' });
        if (state.editingId === control.dataset.id) state.editingId = null;
        await refreshServerState();
        render();
        toast(restore ? '상품을 복구했습니다.' : '상품을 목록에서 제거했습니다.');
      });
    } else if (action === 'retry-order-email') {
      await withBusyButton(control, async () => {
        const result = await api(`/api/admin/orders/${encodeURIComponent(control.dataset.id)}/email`, { method: 'POST' });
        await refreshServerState();
        render();
        toast(result.emailStatus === 'sent' ? '주문 메일을 보냈습니다.' : '메일을 보내지 못했습니다. 발신 설정을 확인해 주세요.');
      });
    } else if (action === 'order-status') {
      const { id, status } = control.dataset;
      if (status === 'cancelled' && !window.confirm(`${id} 주문을 취소하시겠습니까?`)) return;
      await withBusyButton(control, async () => {
        await api(`/api/admin/orders/${encodeURIComponent(id)}/status`, { method: 'PATCH', body: JSON.stringify({ status }) });
        await refreshServerState();
        render();
        toast('주문 상태를 저장했습니다.');
      });
    }
  });

  document.addEventListener('input', (event) => {
    if (event.target.id === 'product-search') { state.search = event.target.value; renderCatalogGrid(); }
  });
  document.addEventListener('change', (event) => {
    if (event.target.id === 'product-sort') { state.sort = event.target.value; renderCatalogGrid(); }
  });

  document.addEventListener('submit', async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    if (form.dataset.form === 'transaction-filter') {
      event.preventDefault();
      const query = new URLSearchParams({ tab: 'sales' });
      for (const [key, value] of new FormData(form)) {
        if (value) query.set(key, value);
      }
      const hash = `#manage?${query}`;
      if (location.hash === hash) loadAccounting(query);
      else location.hash = hash;
    } else if (form.dataset.form === 'contact') {
      event.preventDefault(); form.reset(); toast('문의는 실제 전송되지 않았어요. 운영 연결 전 데모입니다.');
    } else if (form.dataset.form === 'auth') {
      event.preventDefault(); if (!form.reportValidity()) return;
      const formData = new FormData(form);
      const endpoint = state.authMode === 'signup' ? '/api/auth/signup' : '/api/auth/login';
      try {
        const result = await api(endpoint, { method: 'POST', body: JSON.stringify({ username: formData.get('username'), password: formData.get('password') }) });
        state.user = result.user; state.csrfToken = result.csrfToken;
        await refreshServerState();
        if (state.user.role === 'admin' && state.user.mustChangePassword) location.hash = '#manage';
        else location.hash = state.user.role === 'admin' ? '#manage' : '#account';
        render(); toast(state.authMode === 'signup' ? '회원가입이 완료되었습니다.' : '로그인했습니다.');
      } catch (error) { toast(error.message); }
    } else if (form.dataset.form === 'change-password') {
      event.preventDefault(); if (!form.reportValidity()) return;
      const formData = new FormData(form);
      try {
        const result = await api('/api/auth/change-password', { method: 'POST', body: JSON.stringify({ currentPassword: formData.get('currentPassword'), newPassword: formData.get('newPassword') }) });
        state.user = result.user; await refreshServerState(); render(); toast('관리자 비밀번호를 변경했습니다.');
      } catch (error) { toast(error.message); }
    } else if (form.dataset.form === 'checkout') {
      event.preventDefault();
      if (checkoutPending || !form.reportValidity() || !cartCanOrder()) return;
      const data = new FormData(form);
      const body = { mode: form.dataset.mode, items: cart.map(({ id, qty }) => ({ id, qty, unitPrice: findProduct(id).price })) };
      const memberOrder = Boolean(state.user);
      const inlineError = form.querySelector('.form-error');
      inlineError.textContent = '';
      if (body.mode === 'email') {
        body.address = String(data.get('address') || '').trim();
        body.addressDetail = String(data.get('addressDetail') || '').trim();
        if (!body.address) {
          document.getElementById('shipping-address')?.focus();
          inlineError.textContent = '배송 주소를 입력해 주세요.';
          return;
        }
      }
      const payload = JSON.stringify(body);
      if (orderSubmission?.payload !== payload) {
        const bytes = crypto.getRandomValues(new Uint8Array(16));
        orderSubmission = { payload, id: Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('') };
      }
      body.requestId = orderSubmission.id;
      const submit = form.querySelector('button[type="submit"]');
      checkoutPending = true;
      submit.disabled = true;
      try {
        const { order } = await api('/api/orders', { method: 'POST', body: JSON.stringify(body) });
        orderSubmission = null;
        checkoutDraft = null;
        checkoutError = '';
        const purchased = new Map(body.items.map(({ id, qty }) => [id, qty]));
        cart = cart.map((item) => ({ ...item, qty: item.qty - (purchased.get(item.id) || 0) })).filter((item) => item.qty > 0);
        saveJSON(CART_KEY, cart);
        location.hash = orderLink(order.id, memberOrder ? '' : body.requestId);
      } catch (error) {
        if (error.status === 409 && form.isConnected) {
          try {
            await refreshCatalog();
            if (form.isConnected) {
              const current = new FormData(form);
              checkoutDraft = { address: current.get('address'), addressDetail: current.get('addressDetail'), demoAck: current.has('demoAck') };
              checkoutError = error.message;
              render();
              document.querySelector('.form-error')?.focus();
            }
          } catch { inlineError.textContent = error.message; }
        } else if (form.isConnected) {
          inlineError.textContent = error.message;
        }
      } finally {
        checkoutPending = false;
        submit.disabled = false;
      }
    } else if (form.dataset.form === 'product') {
      event.preventDefault(); if (!form.reportValidity()) return;
      const formData = new FormData(form);
      const product = { ...Object.fromEntries(formData), active: formData.has('active') };
      await withBusyButton(form.querySelector('button[type="submit"]'), async () => {
        try {
          await api('/api/admin/products', { method: 'POST', body: JSON.stringify(product) });
        } catch (error) {
          if (error.code === 'STOCK_UPDATED') await refreshServerState();
          throw error;
        }
        state.editingId = null;
        await refreshServerState();
        render();
        toast(product.id ? '상품 정보를 저장했습니다.' : '상품을 등록했습니다.');
      });
    } else if (form.dataset.form === 'content') {
      event.preventDefault(); if (!form.reportValidity()) return;
      const data = new FormData(form);
      const banners = (state.content.banners || []).map((banner, index) => ({
        ...banner,
        label: data.get(`banner-label-${index}`), title: data.get(`banner-title-${index}`), copy: data.get(`banner-copy-${index}`),
          cta: data.get(`banner-cta-${index}`), href: data.get(`banner-href-${index}`), external: data.get(`banner-external-${index}`),
          active: data.has(`banner-active-${index}`), order: Number(data.get(`banner-order-${index}`) || index),
      }));
      try {
        await api('/api/admin/content', { method: 'PUT', body: JSON.stringify({ aboutIntro: data.get('aboutIntro'), banners, events: state.content.events, links: { school: data.get('schoolUrl'), instagram: data.get('instagramUrl') } }) });
        await refreshServerState(); render(); toast('소개글과 배너 설정을 저장했습니다.');
      } catch (error) { toast(error.message); }
    }
  });

  window.addEventListener('hashchange', async () => {
    const targetHash = location.hash;
    const target = route();
    if (target.page !== 'checkout') {
      checkoutDraft = null;
      checkoutError = '';
      if (!checkoutPending) orderSubmission = null;
    }
    if (!state.loading && ['products', 'product', 'cart', 'checkout'].includes(route().page)) {
      try { await refreshCatalog(); } catch (_) { /* Keep the current catalog if the connection drops. */ }
    }
    if (location.hash !== targetHash) return;
    render();
    document.getElementById('main-content')?.focus({ preventScroll: true });
  });
  (async () => {
    try {
      await refreshServerState();
      state.loading = false;
      const target = route();
      if (state.user?.mustChangePassword && target.page !== 'manage') location.hash = '#manage';
      else render();
    } catch (error) {
      state.loading = false;
      app.innerHTML = `<main class="page-section"><div class="container"><div class="login-card"><h1>콩네상점 서버에 연결할 수 없습니다</h1><p>${escapeHTML(error.message)}</p><p>프로젝트 폴더에서 <code>npm start</code>를 실행해 주세요.</p></div></div></main>`;
    }
  })();
  document.addEventListener('visibilitychange', scheduleCarousel);
  window.matchMedia('(max-width: 760px)').addEventListener('change', () => {
    if (state.openMenu) setOpenMenu('');
    if (state.menuOpen) setMobileMenu(false);
  });
  window.addEventListener('resize', revealSelectedSalesBar);
})();
