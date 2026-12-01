const DRAWER_OPEN_CLASS = "open";
const OVERLAY_OPEN_CLASS = "show";

const CART_KEY = "foodhub_cart";
const ORDERS_KEY = "foodhub_orders";
const PHOTO_CACHE_KEY = "foodhub_photo_cache";

const wikiTitles = {
  1: ["Paneer_tikka"],
  2: ["Samosa"],
  3: ["Pav_bhaji"],
  4: ["Paneer_butter_masala", "Paneer_makhani", "Shahi_paneer"],
  5: ["Dal_makhani", "Dal"],
  6: ["Chole_bhature"],
  7: ["Vegetable_biryani", "Biryani"],
  8: ["Masala_dosa", "Dosa"],
  9: ["Gulab_jamun"],
  10: ["Rasmalai", "Ras_malai"],
  11: ["Lassi"],
  12: ["Masala_chai", "Chai"],
};

const localImages = {
  1: "images/paneer-tikka.jpg",
  2: "images/samosa.jpg",
  3: "images/pav-bhaji.jpg",
  4: "images/paneer-butter-masala.jpg",
  5: "images/dal-makhani.jpg",
  6: "images/chole-bhature.jpg",
  7: "images/veg-biryani.jpg",
  8: "images/masala-dosa.jpg",
  9: "images/gulab-jamun.jpg",
  10: "images/rasmalai.jpg",
  11: "images/mango-lassi.jpg",
  12: "images/masala-chai.jpg",
};

const fallbackIcons = {
  1: "🧀",
  2: "🥟",
  3: "🥬",
  4: "🍛",
  5: "🍲",
  6: "🫓",
  7: "🍚",
  8: "🥞",
  9: "🍡",
  10: "🍮",
  11: "🥭",
  12: "🍵",
};

const searchInput = document.getElementById("searchInput");
const tabButtons = document.querySelectorAll(".tabs__btn");
const menuView = document.getElementById("menuView");
const ordersView = document.getElementById("ordersView");
const ordersCount = document.getElementById("ordersCount");
const ordersList = document.getElementById("ordersList");

const filterButtons = document.querySelectorAll(".filters__btn");
const foodGrid = document.getElementById("foodGrid");
const dishCards = document.querySelectorAll(".card");
const emptyState = document.getElementById("emptyState");

const cartBtn = document.getElementById("cartBtn");
const cartCount = document.getElementById("cartCount");
const cartDrawer = document.getElementById("cartDrawer");
const cartItems = document.getElementById("cartItems");
const cartTotal = document.getElementById("cartTotal");
const closeCart = document.getElementById("closeCart");
const overlay = document.getElementById("overlay");
const placeOrderBtn = document.getElementById("placeOrder");

function loadStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function saveState() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
  } catch {
  }
}

function formatINR(amount) {
  return "₹" + Number(amount || 0).toLocaleString("en-IN");
}

function escapeText(str) {
  const el = document.createElement("span");
  el.textContent = str;
  return el.innerHTML;
}

let cart = loadStorage(CART_KEY, []);
let orders = loadStorage(ORDERS_KEY, []);
let currentCategory = "all";
let currentSearch = "";

async function fetchWikiPhotos() {
  const cached = loadStorage(PHOTO_CACHE_KEY, null);
  if (cached && Object.keys(cached).length) return cached;

  const allTitles = [...new Set(Object.values(wikiTitles).flat())];
  const url =
    "https://en.wikipedia.org/w/api.php?action=query&format=json" +
    "&prop=pageimages&piprop=thumbnail&pithumbsize=500&redirects=1&origin=*" +
    "&titles=" + encodeURIComponent(allTitles.join("|"));

  const photos = {};
  try {
    const response = await fetch(url);
    if (!response.ok) return photos;
    const data = await response.json();
    const query = data.query || {};

    const normalized = {};
    (query.normalized || []).forEach((n) => (normalized[n.from] = n.to));
    const redirected = {};
    (query.redirects || []).forEach((r) => (redirected[r.from] = r.to));

    const thumbByTitle = {};
    Object.values(query.pages || {}).forEach((page) => {
      if (page.thumbnail) thumbByTitle[page.title] = page.thumbnail.source;
    });

    for (const [id, titles] of Object.entries(wikiTitles)) {
      for (const title of titles) {
        const step1 = normalized[title] || title;
        const finalTitle = redirected[step1] || step1;
        if (thumbByTitle[finalTitle]) {
          photos[id] = thumbByTitle[finalTitle];
          break;
        }
      }
    }

    try {
      localStorage.setItem(PHOTO_CACHE_KEY, JSON.stringify(photos));
    } catch {
    }
  } catch {
  }
  return photos;
}

function swapToEmojiFallback(card, imgEl) {
  if (!imgEl || !imgEl.parentNode) return;
  const placeholder = document.createElement("div");
  placeholder.className = "img-fallback";
  placeholder.textContent = fallbackIcons[card.dataset.id] || "🍽️";
  imgEl.replaceWith(placeholder);
}

function loadImageWithFallbacks(card, imgEl, sources) {
  let index = 0;

  function tryNext() {
    if (index >= sources.length) {
      swapToEmojiFallback(card, imgEl);
      return;
    }
    imgEl.src = sources[index++];
  }

  imgEl.addEventListener("error", tryNext);
  tryNext();
}

async function setupDishPhotos() {
  const targets = [];
  dishCards.forEach((card) => {
    const img = card.querySelector(".card__img img");
    if (!img) return;
    img.removeAttribute("src");
    targets.push({ card, img });
  });

  const wikiPhotos = await fetchWikiPhotos();

  targets.forEach(({ card, img }) => {
    const id = card.dataset.id;
    const sources = [wikiPhotos[id], localImages[id]].filter(Boolean);
    loadImageWithFallbacks(card, img, sources);
  });
}

tabButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    tabButtons.forEach((b) => b.classList.remove("tabs__btn--active"));
    btn.classList.add("tabs__btn--active");

    const showingMenu = btn.dataset.tab === "menu";
    menuView.classList.toggle("view--active", showingMenu);
    ordersView.classList.toggle("view--active", !showingMenu);
  });
});

function applyFilters() {
  let shown = 0;

  dishCards.forEach((card) => {
    const title = (card.dataset.name || card.querySelector(".card__title")?.textContent || "").toLowerCase();
    const desc = (card.querySelector(".card__desc")?.textContent || "").toLowerCase();
    const category = (card.dataset.category || "").toLowerCase();

    const matchesCategory = currentCategory === "all" || category === currentCategory;
    const matchesSearch = !currentSearch || title.includes(currentSearch) || desc.includes(currentSearch);
    const visible = matchesCategory && matchesSearch;

    card.style.display = visible ? "" : "none";
    if (visible) shown++;
  });

  if (emptyState) emptyState.style.display = shown > 0 ? "none" : "block";
}

filterButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    filterButtons.forEach((b) => b.classList.remove("filters__btn--active"));
    btn.classList.add("filters__btn--active");

    currentCategory = (btn.dataset.category || btn.dataset.filter || "all").toLowerCase();
    applyFilters();
  });
});

if (searchInput) {
  searchInput.addEventListener("input", () => {
    currentSearch = searchInput.value.trim().toLowerCase();
    applyFilters();
  });
}

function readDish(card) {
  const name = card.dataset.name || card.querySelector(".card__title")?.textContent.trim() || "Dish";

  let price = Number(card.dataset.price);
  if (!price) {
    const priceText = card.querySelector(".card__price")?.textContent || "";
    price = Number(priceText.replace(/[^\d.]/g, "")) || 0;
  }

  return { id: card.dataset.id, name, price };
}

function addToCart(dish) {
  const existing = cart.find((item) => item.id === dish.id);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({ ...dish, qty: 1 });
  }
  saveState();
  renderCart();
}

function changeQty(id, delta) {
  const item = cart.find((i) => i.id === id);
  if (!item) return;

  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter((i) => i.id !== id);
  }
  saveState();
  renderCart();
}

function renderCart() {
  const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
  const totalPrice = cart.reduce((sum, item) => sum + item.qty * item.price, 0);

  if (cartCount) cartCount.textContent = totalQty;
  if (cartTotal) cartTotal.textContent = formatINR(totalPrice);
  if (placeOrderBtn) placeOrderBtn.disabled = cart.length === 0;

  if (!cartItems) return;

  if (cart.length === 0) {
    cartItems.innerHTML = '<p class="cart__empty">Your cart is empty. Add something tasty!</p>';
    return;
  }

  cartItems.innerHTML = cart
    .map(
      (item) => `
      <div class="cart__item">
        <div class="cart__info">
          <strong>${escapeText(item.name)}</strong>
          <span>${formatINR(item.price)} each</span>
        </div>
        <div class="cart__qty">
          <button type="button" data-action="dec" data-id="${item.id}" aria-label="Remove one">−</button>
          <span>${item.qty}</span>
          <button type="button" data-action="inc" data-id="${item.id}" aria-label="Add one">+</button>
        </div>
        <div class="cart__line">${formatINR(item.qty * item.price)}</div>
      </div>`
    )
    .join("");
}

function openCart() {
  cartDrawer?.classList.add(DRAWER_OPEN_CLASS);
  overlay?.classList.add(OVERLAY_OPEN_CLASS);
}

function closeCartDrawer() {
  cartDrawer?.classList.remove(DRAWER_OPEN_CLASS);
  overlay?.classList.remove(OVERLAY_OPEN_CLASS);
}

if (foodGrid) {
  foodGrid.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    const card = event.target.closest(".card");
    if (!button || !card) return;
    addToCart(readDish(card));
  });
}

if (cartItems) {
  cartItems.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-action]");
    if (!button) return;
    changeQty(button.dataset.id, button.dataset.action === "inc" ? 1 : -1);
  });
}

cartBtn?.addEventListener("click", openCart);
closeCart?.addEventListener("click", closeCartDrawer);
overlay?.addEventListener("click", closeCartDrawer);
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeCartDrawer();
});

function placeOrder() {
  if (cart.length === 0) return;

  const total = cart.reduce((sum, item) => sum + item.qty * item.price, 0);
  orders.unshift({
    id: "FH" + Date.now().toString().slice(-6),
    items: cart.map((item) => ({ ...item })),
    total,
    placedAt: new Date().toISOString(),
  });

  cart = [];
  saveState();
  renderCart();
  renderOrders();
  closeCartDrawer();

  document.querySelector('.tabs__btn[data-tab="orders"]')?.click();
}

function renderOrders() {
  if (ordersCount) ordersCount.textContent = orders.length;
  if (!ordersList) return;

  if (orders.length === 0) {
    ordersList.innerHTML = '<p class="orders__empty">No orders yet. Your orders will show up here.</p>';
    return;
  }

  ordersList.innerHTML = orders
    .map((order) => {
      const when = new Date(order.placedAt).toLocaleString("en-IN", {
        day: "numeric",
        month: "short",
        hour: "numeric",
        minute: "2-digit",
      });
      const lines = order.items
        .map((item) => `<li>${item.qty} × ${escapeText(item.name)}</li>`)
        .join("");

      return `
      <article class="order">
        <header class="order__head">
          <strong>Order #${escapeText(order.id)}</strong>
          <span>${when}</span>
        </header>
        <ul class="order__items">${lines}</ul>
        <footer class="order__total">Total: ${formatINR(order.total)}</footer>
      </article>`;
    })
    .join("");
}

placeOrderBtn?.addEventListener("click", placeOrder);

renderCart();
renderOrders();
applyFilters();
setupDishPhotos();