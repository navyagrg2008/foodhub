const CART_KEY = "foodhub_cart";
const ORDERS_KEY = "foodhub_orders";

const dishPhotos = {
  1: ["Paneer_tikka"],
  2: ["Samosa"],
  3: ["Pav_bhaji"],
  4: ["Paneer_butter_masala", "Paneer_makhani", "Shahi_paneer"],
  5: ["Dal_makhani"],
  6: ["Chole_bhature"],
  7: ["Vegetable_biryani", "Biryani"],
  8: ["Masala_dosa"],
  9: ["Gulab_jamun"],
  10: ["Rasmalai"],
  11: ["Lassi"],
  12: ["Masala_chai"],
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

let cart = loadStorage(CART_KEY, []);
let orders = loadStorage(ORDERS_KEY, []);
let currentCategory = "all";
let currentSearch = "";

// Grab DOM references once up front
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
  localStorage.setItem(CART_KEY, JSON.stringify(cart));
  localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
}

function formatINR(amount) {
  return "₹" + Number(amount || 0).toLocaleString("en-IN");
}

function escapeText(str) {
  const el = document.createElement("span");
  el.textContent = str;
  return el.innerHTML;
}

// Fetch thumbnails from Wikipedia so we don't have to host every photo locally
async function fetchWikiPhoto(titles) {
  for (const title of titles) {
    try {
      const response = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
      );
      if (!response.ok) continue;

      const info = await response.json();
      const thumb = info.thumbnail;
      if (thumb && thumb.source && thumb.width >= 200) {
        return thumb.source;
      }
    } catch {
      // Network hiccup or missing page—move on to next candidate title
    }
  }
  return null;
}

function swapToEmojiFallback(card, imgEl) {
  if (!imgEl || !imgEl.parentNode) return;
  const placeholder = document.createElement("div");
  placeholder.className = "img-fallback";
  placeholder.textContent = fallbackIcons[card.dataset.id] || "🍽️";
  imgEl.replaceWith(placeholder);
}

dishCards.forEach(async (card) => {
  const img = card.querySelector(".card__img img");
  if (!img) return;

  const photoUrl = await fetchWikiPhoto(dishPhotos[card.dataset.id] || []);
  if (!photoUrl) {
    swapToEmojiFallback(card, img);
    return;
  }

  img.addEventListener("error", () => swapToEmojiFallback(card, img), { once: true });
  img.src = photoUrl;
});

// Switch between Menu and My Orders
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
    const title = (card.dataset.name || "").toLowerCase();
    const desc = (card.querySelector(".card__desc")?.textContent || "").toLowerCase();
    const category = card.dataset.